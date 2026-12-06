import type { Express, Request, Response, NextFunction } from "express";
import multer from "multer";
import { spawn } from "child_process";
import { unlink, readFile, readdir, rm, mkdtemp, appendFile, stat } from "fs/promises";
import { randomUUID } from "crypto";
import { tmpdir } from "os";
import { join } from "path";
import { z } from "zod";
import { storage } from "./storage";
import {
  openai,
  ensureCompatibleFormat,
  speechToText,
  textToSpeechStream,
} from "./replit_integrations/audio";
import type { MeetingNotes } from "@shared/schema";
import { AI_BUDGETS, consumeAiBudget } from "./ai-usage";

// ~10 minute chunks keep each transcription request well under API limits
const CHUNK_SECONDS = 600;

// Converts any uploaded audio/video file on disk straight into 10-minute
// 16kHz mono WAV chunk files, without ever loading the source into memory.
// Caller must delete the returned directory when done.
async function splitFileIntoWavChunks(inputPath: string): Promise<{ dir: string; files: string[] }> {
  const dir = await mkdtemp(join(tmpdir(), "meeting-chunks-"));
  try {
    await new Promise<void>((resolve, reject) => {
      const ffmpeg = spawn("ffmpeg", [
        "-i", inputPath,
        "-vn",
        "-f", "segment",
        "-segment_time", String(CHUNK_SECONDS),
        "-ar", "16000",
        "-ac", "1",
        "-acodec", "pcm_s16le",
        "-y",
        join(dir, "chunk-%04d.wav"),
      ]);
      ffmpeg.stderr.on("data", () => {});
      ffmpeg.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg segment exited with code ${code}`))));
      ffmpeg.on("error", reject);
    });
    const files = (await readdir(dir)).filter((f) => f.startsWith("chunk-")).sort().map((f) => join(dir, f));
    if (files.length === 0) throw new Error("Could not extract any audio from this file");
    return { dir, files };
  } catch (error) {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
}

const notesSchema = z.object({
  keyTopics: z.array(z.object({ topic: z.string().min(1).max(200), details: z.string().max(1000) })).max(10),
  decisions: z.array(z.string().max(500)).max(15),
  actionItems: z.array(z.string().max(500)).max(15),
  publicImpact: z.string().max(1500),
});

// Transcripts under this length go straight to the notes model; longer ones are
// map-reduced (each segment condensed first) so nothing silently falls off the end.
const DIRECT_SUMMARY_CHAR_LIMIT = 100000;
const MAP_SEGMENT_CHARS = 80000;

async function condenseTranscriptSegment(segment: string, index: number, total: number): Promise<string> {
  const completion = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 2048,
    messages: [
      {
        role: "system",
        content: `You condense one portion of a long Gadsden County, Florida government meeting transcript (part ${index + 1} of ${total}). Write a detailed, strictly factual condensed account (400-700 words) preserving: every decision or vote and its outcome, names and roles of speakers when stated, dollar amounts, dates, action items, and topics discussed. Only include things actually said. Never invent anything. Plain text, no markdown.`,
      },
      { role: "user", content: segment },
    ],
  });
  const text = (completion.choices[0]?.message?.content || "").trim();
  if (!text) throw new Error(`AI returned an empty condensed account for transcript part ${index + 1} of ${total}`);
  return text;
}

async function generateSummaryAndNotes(
  transcript: string,
  onProgress?: (message: string) => Promise<void>,
): Promise<{ summary: string; notes: MeetingNotes }> {
  let sourceText = transcript;
  let sourceNote = "";
  if (transcript.length > DIRECT_SUMMARY_CHAR_LIMIT) {
    const segments: string[] = [];
    for (let i = 0; i < transcript.length; i += MAP_SEGMENT_CHARS) {
      segments.push(transcript.slice(i, i + MAP_SEGMENT_CHARS));
    }
    const condensed: string[] = [];
    for (let i = 0; i < segments.length; i++) {
      await onProgress?.(`Summarizing long meeting — part ${i + 1} of ${segments.length}`);
      condensed.push(await condenseTranscriptSegment(segments[i], i, segments.length));
    }
    sourceText = condensed
      .map((c, i) => `--- Condensed account of meeting part ${i + 1} of ${condensed.length} ---\n${c}`)
      .join("\n\n");
    sourceNote = "This was a long meeting. Instead of the raw transcript, you are given condensed factual accounts of each part of the meeting, in order.\n\n";
  }

  await onProgress?.("Writing plain-English notes");
  const completion = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 3072,
    messages: [
      {
        role: "system",
        content: `You are a nonpartisan civic note taker for Gadsden County, Florida. You are given a transcript of a county government meeting. Produce plain-English notes anyone can understand (about a 5th-grade reading level). Be strictly factual and nonpartisan — only include things actually said in the transcript. Never invent names, votes, amounts, or decisions.

Return ONLY valid JSON with this exact shape:
{"summary":"A 150-250 word plain-English summary of what happened in this meeting.","keyTopics":[{"topic":"short name","details":"1-3 simple sentences about what was discussed"}],"decisions":["Each decision or vote actually made, one sentence each. Empty array if none."],"actionItems":["Follow-ups or next steps mentioned. Empty array if none."],"publicImpact":"2-4 sentences on how this affects everyday residents."}`,
      },
      { role: "user", content: sourceNote + sourceText.slice(0, 110000) },
    ],
  });
  const raw = completion.choices[0]?.message?.content || "";
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("AI did not return structured notes");
  const parsed = JSON.parse(match[0]);
  const summary = String(parsed.summary || "").trim();
  if (summary.length < 40) throw new Error("AI summary was too short");
  const notes = notesSchema.parse({
    keyTopics: parsed.keyTopics ?? [],
    decisions: parsed.decisions ?? [],
    actionItems: parsed.actionItems ?? [],
    publicImpact: String(parsed.publicImpact || ""),
  });
  return { summary, notes };
}

async function processRecording(meetingId: number, filePath: string) {
  const setProgress = async (message: string) => {
    await storage.updateRecordedMeeting(meetingId, { progress: message }).catch(() => {});
  };
  let stage = "Preparing audio";
  let chunkDir: string | null = null;
  try {
    await setProgress("Preparing audio");
    const { dir, files } = await splitFileIntoWavChunks(filePath);
    chunkDir = dir;

    stage = "Transcribing audio";
    const parts: string[] = [];
    for (let i = 0; i < files.length; i++) {
      if (files.length > 1) {
        const pct = Math.round((i / files.length) * 100);
        stage = `Transcribing part ${i + 1} of ${files.length}`;
        await setProgress(`Transcribing audio — part ${i + 1} of ${files.length} (${pct}%)`);
      } else {
        await setProgress("Transcribing audio");
      }
      const chunk = await readFile(files[i]);
      parts.push(await speechToText(chunk, "wav"));
    }
    const transcript = parts.join(" ").trim();

    if (transcript.length < 40) {
      await storage.updateRecordedMeeting(meetingId, {
        status: "failed",
        progress: null,
        errorMessage: "Could not detect enough speech in this recording. Make sure the audio is clear and try again.",
      });
      return;
    }

    // The accurate transcript IS the record. AI summaries (with action items)
    // are generated only on demand via POST /api/recorded-meetings/:id/summary.
    await storage.updateRecordedMeeting(meetingId, {
      status: "ready",
      progress: null,
      transcript,
      errorMessage: null,
    });
  } catch (error: any) {
    console.error(`Failed to process recorded meeting ${meetingId} (stage: ${stage}):`, error);
    await storage
      .updateRecordedMeeting(meetingId, {
        status: "failed",
        progress: null,
        errorMessage: `Processing failed during: ${stage.toLowerCase()}. You can delete this recording and try again.`,
      })
      .catch(() => {});
  } finally {
    if (chunkDir) await rm(chunkDir, { recursive: true, force: true }).catch(() => {});
    await unlink(filePath).catch(() => {});
  }
}

function toListItem(m: Awaited<ReturnType<typeof storage.getRecordedMeeting>> & object) {
  const { transcript, errorMessage, createdBy, ...rest } = m as any;
  return rest;
}

export function registerMeetingRecorderRoutes(
  app: Express,
  requireAuth: (req: Request, res: Response, next: NextFunction) => void,
  requireAdmin: (req: Request, res: Response, next: NextFunction) => void,
  sanitizeForPrompt: (s: string) => string,
) {
  // Large meeting videos (1-2 hours can be ~1GB) stream to disk instead of memory
  const recordingUpload = multer({
    storage: multer.diskStorage({ destination: tmpdir() }),
    limits: { fileSize: 1536 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (file.mimetype.startsWith("audio/") || file.mimetype.startsWith("video/") || file.mimetype === "application/octet-stream") {
        cb(null, true);
      } else {
        cb(new Error("Only audio or video files are accepted"));
      }
    },
  });

  // --- Chunked upload (published deployments reject single requests >~30MB) ---
  // Client slices the file into small chunks; we append them to a temp file
  // and only start processing once every chunk has arrived.
  const chunkUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 12 * 1024 * 1024 },
  });
  const MAX_UPLOAD_BYTES = 1536 * 1024 * 1024;
  type UploadSession = { path: string; nextIndex: number; bytes: number; userId: string; lastActivityAt: number; writing: boolean };
  const uploadSessions = new Map<string, UploadSession>();

  function discardUploadSession(id: string) {
    const s = uploadSessions.get(id);
    if (s) {
      uploadSessions.delete(id);
      void unlink(s.path).catch(() => {});
    }
  }

  // Sessions idle for 30+ minutes are cleaned up
  setInterval(() => {
    const cutoff = Date.now() - 30 * 60 * 1000;
    for (const [id, s] of Array.from(uploadSessions.entries())) {
      if (s.lastActivityAt < cutoff) discardUploadSession(id);
    }
  }, 5 * 60 * 1000).unref();

  app.post("/api/admin/recorded-meetings/upload/start", requireAdmin, async (req, res) => {
    try {
      const uploadId = randomUUID();
      const path = join(tmpdir(), `meeting-upload-${uploadId}`);
      uploadSessions.set(uploadId, { path, nextIndex: 0, bytes: 0, userId: req.session.userId!, lastActivityAt: Date.now(), writing: false });
      res.json({ uploadId });
    } catch (error: any) {
      console.error("Error starting recording upload:", error);
      res.status(500).json({ error: "Could not start upload" });
    }
  });

  app.post("/api/admin/recorded-meetings/upload/:uploadId/chunk", requireAdmin, chunkUpload.single("chunk"), async (req, res) => {
    const session = uploadSessions.get(String(req.params.uploadId));
    if (!session || session.userId !== req.session.userId) {
      return res.status(404).json({ error: "Upload session not found or expired — please retry the upload" });
    }
    try {
      const index = Number(req.body?.index);
      if (!req.file || !Number.isInteger(index)) {
        return res.status(400).json({ error: "Missing chunk data" });
      }
      if (index === session.nextIndex - 1) {
        // Duplicate of the chunk we already stored (client retry after a lost response)
        return res.json({ received: session.nextIndex });
      }
      if (index !== session.nextIndex) {
        return res.status(409).json({ error: `Out-of-order chunk (expected ${session.nextIndex}, got ${index})` });
      }
      if (session.writing) {
        return res.status(409).json({ error: "Another chunk is still being written — retry in a moment" });
      }
      if (session.bytes + req.file.size > MAX_UPLOAD_BYTES) {
        discardUploadSession(String(req.params.uploadId));
        return res.status(413).json({ error: "File is too large (1.5GB max)" });
      }
      session.writing = true;
      try {
        await appendFile(session.path, req.file.buffer);
        session.nextIndex += 1;
        session.bytes += req.file.size;
        session.lastActivityAt = Date.now();
      } finally {
        session.writing = false;
      }
      res.json({ received: session.nextIndex });
    } catch (error: any) {
      console.error("Error receiving upload chunk:", error);
      res.status(500).json({ error: "Failed to save chunk" });
    }
  });

  app.post("/api/admin/recorded-meetings/upload/:uploadId/finish", requireAdmin, async (req, res) => {
    const uploadId = String(req.params.uploadId);
    const session = uploadSessions.get(uploadId);
    if (!session || session.userId !== req.session.userId) {
      return res.status(404).json({ error: "Upload session not found or expired — please retry the upload" });
    }
    try {
      const bodySchema = z.object({
        title: z.string().trim().min(3).max(200),
        meetingDate: z.string().trim().min(3).max(100),
        totalChunks: z.number().int().positive(),
      });
      const parsed = bodySchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "A title (3+ characters) and meeting date are required" });
      }
      if (session.nextIndex !== parsed.data.totalChunks) {
        return res.status(400).json({ error: `Upload incomplete (${session.nextIndex} of ${parsed.data.totalChunks} chunks received) — please retry` });
      }
      const fileSize = (await stat(session.path).catch(() => null))?.size ?? 0;
      if (fileSize < 1000) {
        discardUploadSession(uploadId);
        return res.status(400).json({ error: "No audio file was uploaded, or the recording is too short" });
      }
      const budget = await consumeAiBudget(req.session.userId!, "meeting", AI_BUDGETS.meeting);
      if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });
      const meeting = await storage.createRecordedMeeting({
        title: parsed.data.title,
        meetingDate: parsed.data.meetingDate,
        createdBy: req.session.userId!,
      });
      uploadSessions.delete(uploadId);
      // Process in the background; the admin page polls for status
      void processRecording(meeting.id, session.path);
      res.status(201).json(meeting);
    } catch (error: any) {
      console.error("Error finishing chunked upload:", error);
      discardUploadSession(uploadId);
      res.status(500).json({ error: "Failed to save recording" });
    }
  });

  app.delete("/api/admin/recorded-meetings/upload/:uploadId", requireAdmin, async (req, res) => {
    const session = uploadSessions.get(String(req.params.uploadId));
    if (session && session.userId === req.session.userId) {
      discardUploadSession(String(req.params.uploadId));
    }
    res.json({ success: true });
  });

  app.post("/api/admin/recorded-meetings", requireAdmin, recordingUpload.single("file"), async (req, res) => {
    try {
      if (!req.file || req.file.size < 1000) {
        if (req.file?.path) await unlink(req.file.path).catch(() => {});
        return res.status(400).json({ error: "No audio file was uploaded, or the recording is too short" });
      }
      const bodySchema = z.object({
        title: z.string().trim().min(3).max(200),
        meetingDate: z.string().trim().min(3).max(100),
      });
      const parsed = bodySchema.safeParse(req.body);
      if (!parsed.success) {
        await unlink(req.file.path).catch(() => {});
        return res.status(400).json({ error: "A title (3+ characters) and meeting date are required" });
      }
      const budget = await consumeAiBudget(req.session.userId!, "meeting", AI_BUDGETS.meeting);
      if (!budget.allowed) {
        await unlink(req.file.path).catch(() => {});
        return res.status(budget.status).json({ error: budget.error });
      }
      const meeting = await storage.createRecordedMeeting({
        title: parsed.data.title,
        meetingDate: parsed.data.meetingDate,
        createdBy: req.session.userId!,
      });
      // Process in the background; the admin page polls for status
      void processRecording(meeting.id, req.file.path);
      res.status(201).json(meeting);
    } catch (error: any) {
      console.error("Error creating recorded meeting:", error);
      if (req.file?.path) await unlink(req.file.path).catch(() => {});
      res.status(500).json({ error: "Failed to save recording" });
    }
  });

  app.get("/api/admin/recorded-meetings", requireAdmin, async (_req, res) => {
    try {
      res.json(await storage.getAllRecordedMeetings());
    } catch (error) {
      console.error("Error listing recorded meetings:", error);
      res.status(500).json({ error: "Failed to load recordings" });
    }
  });

  app.patch("/api/admin/recorded-meetings/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(String(req.params.id), 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });
      const patchSchema = z.object({
        title: z.string().trim().min(3).max(200).optional(),
        meetingDate: z.string().trim().min(3).max(100).optional(),
        summary: z.string().trim().min(40).max(5000).optional(),
        published: z.boolean().optional(),
      });
      const parsed = patchSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Invalid update" });
      const existing = await storage.getRecordedMeeting(id);
      if (!existing) return res.status(404).json({ error: "Recording not found" });
      if (parsed.data.published && existing.status !== "ready") {
        return res.status(409).json({ error: "Only fully processed recordings can be published" });
      }
      const updated = await storage.updateRecordedMeeting(id, parsed.data);
      res.json(updated);
    } catch (error) {
      console.error("Error updating recorded meeting:", error);
      res.status(500).json({ error: "Failed to update recording" });
    }
  });

  app.delete("/api/admin/recorded-meetings/:id", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(String(req.params.id), 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });
      const deleted = await storage.deleteRecordedMeeting(id);
      if (!deleted) return res.status(404).json({ error: "Recording not found" });
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting recorded meeting:", error);
      res.status(500).json({ error: "Failed to delete recording" });
    }
  });

  app.get("/api/recorded-meetings", requireAuth, async (req, res) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 200) : "";
      const meetings = q.length >= 2
        ? await storage.searchPublishedRecordedMeetings(q)
        : await storage.getPublishedRecordedMeetings();
      res.json(meetings.map((m) => toListItem(m)));
    } catch (error) {
      console.error("Error listing published meetings:", error);
      res.status(500).json({ error: "Failed to load meeting records" });
    }
  });

  async function getPublishedMeeting(id: number) {
    if (!Number.isInteger(id)) return undefined;
    const meeting = await storage.getRecordedMeeting(id);
    if (!meeting || !meeting.published || meeting.status !== "ready") return undefined;
    return meeting;
  }

  // Full published record, including the transcript (the accurate searchable record)
  app.get("/api/recorded-meetings/:id", requireAuth, async (req, res) => {
    try {
      const meeting = await getPublishedMeeting(parseInt(String(req.params.id), 10));
      if (!meeting) return res.status(404).json({ error: "Meeting record not found" });
      const { errorMessage, createdBy, progress, ...record } = meeting;
      res.json(record);
    } catch (error) {
      console.error("Error loading meeting record:", error);
      res.status(500).json({ error: "Failed to load meeting record" });
    }
  });

  // On-demand AI summary + action items (generated once, then cached on the record)
  const summaryInFlight = new Map<number, Promise<{ summary: string; notes: MeetingNotes }>>();

  async function getOrGenerateSummary(id: number, transcript: string, cached: { summary: string | null; notes: unknown }) {
    if (cached.summary && cached.notes) {
      return { summary: cached.summary, notes: cached.notes as MeetingNotes };
    }
    let pending = summaryInFlight.get(id);
    if (!pending) {
      pending = (async () => {
        const result = await generateSummaryAndNotes(transcript);
        await storage.updateRecordedMeeting(id, { summary: result.summary, notes: result.notes });
        return result;
      })();
      summaryInFlight.set(id, pending);
      pending.finally(() => summaryInFlight.delete(id));
    }
    return pending;
  }

  app.post("/api/recorded-meetings/:id/summary", requireAuth, async (req, res) => {
    try {
      const id = parseInt(String(req.params.id), 10);
      const meeting = await getPublishedMeeting(id);
      if (!meeting || !meeting.transcript) return res.status(404).json({ error: "Meeting record not found" });
      const budget = await consumeAiBudget(req.session.userId!, "meeting", AI_BUDGETS.meeting);
      if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });
      res.json(await getOrGenerateSummary(id, meeting.transcript, meeting));
    } catch (error) {
      console.error("Error generating on-demand summary:", error);
      res.status(500).json({ error: "Could not generate the summary. Please try again." });
    }
  });

  // Admins can generate/preview the summary before publishing
  app.post("/api/admin/recorded-meetings/:id/summary", requireAdmin, async (req, res) => {
    try {
      const id = parseInt(String(req.params.id), 10);
      const meeting = await storage.getRecordedMeeting(id);
      if (!meeting || meeting.status !== "ready" || !meeting.transcript) {
        return res.status(404).json({ error: "Meeting record not found or not ready yet" });
      }
      const budget = await consumeAiBudget(req.session.userId!, "admin", AI_BUDGETS.admin);
      if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });
      res.json(await getOrGenerateSummary(id, meeting.transcript, meeting));
    } catch (error) {
      console.error("Error generating admin summary:", error);
      res.status(500).json({ error: "Could not generate the summary. Please try again." });
    }
  });

  // Streams TTS audio of the meeting notes (pcm16 SSE for useAudioPlayback)
  async function streamMeetingAudio(meeting: NonNullable<Awaited<ReturnType<typeof storage.getRecordedMeeting>>>, req: any, res: any) {
    try {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const source = req.body?.source === "record" ? "record" : meeting.summary ? "summary" : "record";
      let spokenText: string;
      if (source === "summary" && meeting.summary) {
        const notes = meeting.notes as MeetingNotes | null;
        const spokenParts = [
          `Meeting summary for ${meeting.title}, held ${meeting.meetingDate}.`,
          meeting.summary,
        ];
        if (notes?.decisions?.length) {
          spokenParts.push(`Decisions made: ${notes.decisions.join(". ")}`);
        }
        if (notes?.actionItems?.length) {
          spokenParts.push(`Action items: ${notes.actionItems.join(". ")}`);
        }
        if (notes?.publicImpact) {
          spokenParts.push(`What this means for you: ${notes.publicImpact}`);
        }
        spokenText = spokenParts.filter(Boolean).join("\n\n").slice(0, 4000);
      } else {
        // Accessibility reader: read the meeting record itself
        spokenText = [
          `Meeting record for ${meeting.title}, held ${meeting.meetingDate}.`,
          meeting.transcript || "",
        ].join("\n\n").slice(0, 4000);
      }

      const audioStream = await textToSpeechStream(spokenText);
      for await (const audioData of audioStream) {
        res.write(`data: ${JSON.stringify({ type: "audio", data: audioData })}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error streaming meeting audio:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ type: "error", error: "Audio playback failed" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Audio playback failed" });
      }
    }
  }

  app.post("/api/recorded-meetings/:id/listen", requireAuth, async (req, res) => {
    const meeting = await getPublishedMeeting(parseInt(String(req.params.id), 10));
    if (!meeting) return res.status(404).json({ error: "Meeting notes not found" });
    const budget = await consumeAiBudget(req.session.userId!, "meeting", AI_BUDGETS.meeting);
    if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });
    await streamMeetingAudio(meeting, req, res);
  });

  // Admin preview: listen to any ready recording, published or not
  app.post("/api/admin/recorded-meetings/:id/listen", requireAdmin, async (req, res) => {
    const id = parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });
    const meeting = await storage.getRecordedMeeting(id);
    if (!meeting || meeting.status !== "ready") return res.status(404).json({ error: "Recording not found" });
    const budget = await consumeAiBudget(req.session.userId!, "admin", AI_BUDGETS.admin);
    if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });
    await streamMeetingAudio(meeting, req, res);
  });

  // Voice Q&A grounded ONLY in the meeting transcript
  app.post("/api/recorded-meetings/:id/ask", requireAuth, async (req, res) => {
    try {
      const meeting = await getPublishedMeeting(parseInt(String(req.params.id), 10));
      if (!meeting || !meeting.transcript) return res.status(404).json({ error: "Meeting notes not found" });

      const { audio } = req.body;
      if (!audio || typeof audio !== "string" || audio.length < 100) {
        return res.status(400).json({ error: "No audio question received" });
      }
      const audioBuffer = Buffer.from(audio, "base64");
      if (audioBuffer.length > 10 * 1024 * 1024) {
        return res.status(400).json({ error: "Question audio is too long" });
      }
      const budget = await consumeAiBudget(req.session.userId!, "meeting", AI_BUDGETS.meeting);
      if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const { buffer, format } = await ensureCompatibleFormat(audioBuffer);
      const question = (await speechToText(buffer, format)).trim();
      if (question.length < 2) {
        res.write(`data: ${JSON.stringify({ type: "error", error: "Could not understand the question. Please try again." })}\n\n`);
        res.end();
        return;
      }
      res.write(`data: ${JSON.stringify({ type: "user_transcript", data: question })}\n\n`);

      const completion = await openai.chat.completions.create({
        model: "gpt-5.2",
        max_completion_tokens: 512,
        messages: [
          {
            role: "system",
            content: `You answer questions about ONE specific Gadsden County, Florida government meeting, using ONLY the meeting transcript provided. Rules:
- Answer in 1-4 short, simple sentences (plain everyday language, will be read aloud).
- Only use facts from the transcript. Never guess or add outside information.
- If the transcript does not cover the question, say exactly: "That topic wasn't covered in this meeting."
- Be strictly nonpartisan and factual.
- No markdown, bullets, or special characters — plain spoken sentences only.`,
          },
          {
            role: "user",
            content: `Meeting: ${meeting.title} (${meeting.meetingDate})\n\nTRANSCRIPT:\n${meeting.transcript.slice(0, 100000)}\n\nQUESTION: ${sanitizeForPrompt(question)}`,
          },
        ],
      });

      const answer = (completion.choices[0]?.message?.content || "").trim() || "That topic wasn't covered in this meeting.";
      res.write(`data: ${JSON.stringify({ type: "transcript", data: answer })}\n\n`);

      const audioStream = await textToSpeechStream(answer.slice(0, 1500));
      for await (const audioData of audioStream) {
        res.write(`data: ${JSON.stringify({ type: "audio", data: audioData })}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error in meeting voice Q&A:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ type: "error", error: "Question failed. Please try again." })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Question failed" });
      }
    }
  });
}
