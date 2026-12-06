import type { Express, Request, Response, NextFunction } from "express";
import OpenAI from "openai";
import { storage } from "./storage";
import {
  createJobPrepSchema,
  type InterviewMessage,
  type ReadinessPlan,
  type InterviewScores,
} from "@shared/schema";
import { z } from "zod";
import { AI_BUDGETS, consumeAiBudget } from "./ai-usage";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const MODEL = "gpt-5.2";
const MAX_QUESTIONS = 6;

const EXPERIENCE_LABELS: Record<string, string> = {
  none: "no prior experience in this field",
  some: "some related experience",
  experienced: "solid experience in this field",
};

function idParam(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function registerJobPrepRoutes(
  app: Express,
  requireAuth: (req: Request, res: Response, next: NextFunction) => void,
  sanitizeForPrompt: (text: string) => string,
) {
  // ---- Profiles & plans ----

  app.get("/api/job-prep/profiles", requireAuth, async (req, res) => {
    try {
      const profiles = await storage.getJobPrepProfilesForUser(req.session.userId!);
      res.json(profiles);
    } catch (error) {
      console.error("Error fetching job prep profiles:", error);
      res.status(500).json({ error: "Failed to fetch profiles" });
    }
  });

  app.post("/api/job-prep/profiles", requireAuth, async (req, res) => {
    try {
      const parsed = createJobPrepSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.errors[0].message });
      const { targetJob, experienceLevel } = parsed.data;

       const budget = await consumeAiBudget(req.session.userId!, "jobPlan", AI_BUDGETS.jobPlan);
       if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });

      const profile = await storage.createJobPrepProfile({
        userId: req.session.userId!,
        targetJob,
        experienceLevel,
      });
      storage.logActivity({ userId: req.session.userId!, action: "job_prep_plan", detail: targetJob });

      const completion = await openai.chat.completions.create({
        model: MODEL,
        messages: [
          {
            role: "system",
            content: `You are a job readiness coach for residents of Gadsden County, Florida (Quincy, Havana, Chattahoochee, Greensboro, Midway — a rural county near Tallahassee). Create a practical, encouraging preparation plan for the candidate's target job. Use plain, everyday language.

Respond ONLY with JSON matching exactly this shape:
{
  "summary": "2-3 sentence overview of what it takes to be ready for this job",
  "skills": [{ "name": "skill", "why": "one sentence why it matters" }],   // 4-6 items
  "certifications": [{ "name": "cert or training", "detail": "where/how to get it, prefer Florida or Big Bend region options like TCC, CareerSource Capital Region" }],  // 2-4 items; if none needed, say so in one item
  "resumeTips": ["tip", ...],   // 3-5 practical tips tailored to this job and experience level
  "interviewQuestions": ["question", ...]   // 5-7 common interview questions for this role
}`,
          },
          {
            role: "user",
            content: `Target job: ${sanitizeForPrompt(targetJob)}\nExperience level: ${EXPERIENCE_LABELS[experienceLevel] ?? experienceLevel}`,
          },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 2048,
      });

      const raw = completion.choices[0]?.message?.content;
      if (!raw) throw new Error("Empty AI response");
      const plan = JSON.parse(raw) as ReadinessPlan;
      if (!plan.summary || !Array.isArray(plan.skills) || !Array.isArray(plan.interviewQuestions)) {
        throw new Error("AI plan missing required fields");
      }

      const updated = await storage.updateJobPrepPlan(profile.id, plan);
      res.json(updated);
    } catch (error) {
      console.error("Error creating readiness plan:", error);
      res.status(500).json({ error: "Failed to generate readiness plan. Please try again." });
    }
  });

  app.delete("/api/job-prep/profiles/:id", requireAuth, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const profile = await storage.getJobPrepProfile(id);
      if (!profile || profile.userId !== req.session.userId) {
        return res.status(404).json({ error: "Profile not found" });
      }
      await storage.deleteJobPrepProfile(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting profile:", error);
      res.status(500).json({ error: "Failed to delete profile" });
    }
  });

  // ---- Interview sessions ----

  app.get("/api/job-prep/sessions", requireAuth, async (req, res) => {
    try {
      const sessions = await storage.getInterviewSessionsForUser(req.session.userId!);
      res.json(sessions);
    } catch (error) {
      console.error("Error fetching interview sessions:", error);
      res.status(500).json({ error: "Failed to fetch sessions" });
    }
  });

  app.post("/api/job-prep/sessions", requireAuth, async (req, res) => {
    try {
      const parsed = z.object({ profileId: z.number().int().positive() }).safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "profileId is required" });
      const profile = await storage.getJobPrepProfile(parsed.data.profileId);
      if (!profile || profile.userId !== req.session.userId) {
        return res.status(404).json({ error: "Profile not found" });
      }

       const budget = await consumeAiBudget(req.session.userId!, "interviewStart", AI_BUDGETS.interviewStart);
       if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });

      const completion = await openai.chat.completions.create({
        model: MODEL,
        messages: [
          {
            role: "system",
            content: interviewerSystemPrompt(profile.targetJob, profile.experienceLevel),
          },
          {
            role: "user",
            content: "The interview is starting. Greet the candidate briefly and ask your first question.",
          },
        ],
        max_completion_tokens: 512,
      });

      const firstQuestion = completion.choices[0]?.message?.content?.trim();
      if (!firstQuestion) throw new Error("Empty AI response");

      const session = await storage.createInterviewSession({
        userId: req.session.userId!,
        profileId: profile.id,
        targetJob: profile.targetJob,
        transcript: [{ role: "interviewer", content: firstQuestion }],
      });
      storage.logActivity({ userId: req.session.userId!, action: "interview_session", detail: profile.targetJob });
      res.json(session);
    } catch (error) {
      console.error("Error starting interview:", error);
      res.status(500).json({ error: "Failed to start interview. Please try again." });
    }
  });

  app.get("/api/job-prep/sessions/:id", requireAuth, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const session = await storage.getInterviewSession(id);
      if (!session || session.userId !== req.session.userId) {
        return res.status(404).json({ error: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      console.error("Error fetching session:", error);
      res.status(500).json({ error: "Failed to fetch session" });
    }
  });

  // Submit an answer; AI replies with the next question (or wraps up).
  app.post("/api/job-prep/sessions/:id/answer", requireAuth, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const parsed = z.object({ answer: z.string().trim().min(1).max(4000) }).safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "Answer is required" });

      const session = await storage.getInterviewSession(id);
      if (!session || session.userId !== req.session.userId) {
        return res.status(404).json({ error: "Session not found" });
      }
      if (session.status !== "active") {
        return res.status(409).json({ error: "This interview is already finished" });
      }

       const budget = await consumeAiBudget(req.session.userId!, "interviewAnswer", AI_BUDGETS.interviewAnswer);
       if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });

      const profile = await storage.getJobPrepProfile(session.profileId);
      const transcript: InterviewMessage[] = [
        ...session.transcript,
        { role: "candidate", content: parsed.data.answer },
      ];

      const questionsAsked = transcript.filter((m) => m.role === "interviewer").length;
      const isLast = questionsAsked >= MAX_QUESTIONS;

      const completion = await openai.chat.completions.create({
        model: MODEL,
        messages: [
          {
            role: "system",
            content:
              interviewerSystemPrompt(session.targetJob, profile?.experienceLevel ?? "some") +
              (isLast
                ? "\n\nYou have asked enough questions. Briefly thank the candidate and close the interview in 1-2 sentences. Do NOT ask another question. Do NOT give scores or feedback yet."
                : `\n\nYou have asked ${questionsAsked} of ${MAX_QUESTIONS} questions. Ask the next question now. You may add one short natural acknowledgment of their last answer first, but do not evaluate or coach.`),
          },
          ...transcript.map((m) => ({
            role: m.role === "interviewer" ? ("assistant" as const) : ("user" as const),
            content: m.content,
          })),
        ],
        max_completion_tokens: 512,
      });

      const reply = completion.choices[0]?.message?.content?.trim();
      if (!reply) throw new Error("Empty AI response");

      transcript.push({ role: "interviewer", content: reply });
      const updated = await storage.updateInterviewSession(id, { transcript });
      res.json({ session: updated, interviewDone: isLast });
    } catch (error) {
      console.error("Error in interview turn:", error);
      res.status(500).json({ error: "Failed to continue interview. Please try again." });
    }
  });

  // Finish & score the interview.
  app.post("/api/job-prep/sessions/:id/finish", requireAuth, async (req, res) => {
    try {
      const id = idParam(String(req.params.id));
      if (!id) return res.status(400).json({ error: "Invalid id" });
      const session = await storage.getInterviewSession(id);
      if (!session || session.userId !== req.session.userId) {
        return res.status(404).json({ error: "Session not found" });
      }
      if (session.status === "completed") return res.json(session);

      const answered = session.transcript.filter((m) => m.role === "candidate").length;
      if (answered === 0) {
        return res.status(400).json({ error: "Answer at least one question before finishing" });
      }

       const budget = await consumeAiBudget(req.session.userId!, "interviewScore", AI_BUDGETS.interviewScore);
       if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });

      const transcriptText = session.transcript
        .map((m) => `${m.role === "interviewer" ? "Interviewer" : "Candidate"}: ${m.content}`)
        .join("\n\n");

      const completion = await openai.chat.completions.create({
        model: MODEL,
        messages: [
          {
            role: "system",
            content: `You are an honest, encouraging hiring coach. Score this mock interview for the role of "${session.targetJob}" based ONLY on what the candidate actually said in the transcript. Do not invent details the candidate never mentioned. Short or vague answers should score lower; specific, structured answers with real examples score higher.

Respond ONLY with JSON exactly in this shape:
{
  "overallRating": <integer 1-100, overall job readiness shown in this interview>,
  "scores": {
    "communication": <integer 1-100, clarity and professionalism>,
    "roleKnowledge": <integer 1-100, understanding of the job and its demands>,
    "examples": <integer 1-100, use of concrete examples / STAR structure>
  },
  "feedback": "<4-8 sentences of concrete, specific feedback: what they did well, what to improve, and 2-3 practical next steps. Reference their actual answers.>"
}`,
          },
          { role: "user", content: `Interview transcript:\n\n${transcriptText}` },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1024,
      });

      const raw = completion.choices[0]?.message?.content;
      if (!raw) throw new Error("Empty AI response");
      const result = JSON.parse(raw) as { overallRating: number; scores: InterviewScores; feedback: string };

      const clamp = (n: unknown) => Math.min(100, Math.max(1, Math.round(Number(n))));
      if (!result.scores || typeof result.feedback !== "string" || !Number.isFinite(Number(result.overallRating))) {
        throw new Error("AI scoring missing required fields");
      }

      const updated = await storage.updateInterviewSession(id, {
        status: "completed",
        overallRating: clamp(result.overallRating),
        scores: {
          communication: clamp(result.scores.communication),
          roleKnowledge: clamp(result.scores.roleKnowledge),
          examples: clamp(result.scores.examples),
        },
        feedback: result.feedback,
        completedAt: new Date(),
      });
      res.json(updated);
    } catch (error) {
      console.error("Error scoring interview:", error);
      res.status(500).json({ error: "Failed to score interview. Please try again." });
    }
  });
}

function interviewerSystemPrompt(targetJob: string, experienceLevel: string): string {
  return `You are a realistic but friendly hiring manager conducting a mock job interview for the position of "${targetJob}". The candidate has ${EXPERIENCE_LABELS[experienceLevel] ?? "some experience"}. This helps a Gadsden County, Florida resident practice for a real interview.

Rules:
- Ask ONE question at a time, in plain conversational language.
- Ask realistic, role-specific questions: background/motivation, situational, behavioral (tell me about a time...), and role knowledge.
- Adapt follow-up questions to what the candidate actually said.
- Stay in character as the interviewer — do not coach, evaluate, or give feedback during the interview.
- Keep each message under 80 words.`;
}
