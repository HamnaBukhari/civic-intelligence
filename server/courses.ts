// Skill Development Journey routes: courses, lessons, quiz completion,
// certificates, and admin AI course generation.
import type { Express, Request, Response, NextFunction } from "express";
import crypto from "crypto";
import OpenAI from "openai";
import { storage } from "./storage";
import { z } from "zod";
import type { QuizQuestion } from "@shared/schema";
import { AI_BUDGETS, consumeAiBudget } from "./ai-usage";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const MODEL = "gpt-5.2";
const PASS_RATIO = 2 / 3; // must answer at least 2/3 of quiz questions correctly

function idParam(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

type Middleware = (req: Request, res: Response, next: NextFunction) => void;

export function registerCourseRoutes(app: Express, requireAuth: Middleware, requireAdmin: Middleware) {
  // Journey overview: all published courses with the user's progress.
  app.get("/api/courses", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const [allCourses, progress, certificates] = await Promise.all([
        storage.getPublishedCourses(),
        storage.getLessonProgressForUser(userId),
        storage.getCertificatesForUser(userId),
      ]);
      const lessonCounts = await storage.getLessonCountsByCourse();
      const completedByCourse = new Map<number, number>();
      for (const p of progress) {
        completedByCourse.set(p.courseId, (completedByCourse.get(p.courseId) ?? 0) + 1);
      }
      const certByCourse = new Map(certificates.map((c) => [c.courseId, c]));
      res.json(
        allCourses.map((c) => {
          const total = lessonCounts.get(c.id) ?? 0;
          const completed = Math.min(completedByCourse.get(c.id) ?? 0, total);
          return {
            ...c,
            lessonCount: total,
            completedLessons: completed,
            percentComplete: total > 0 ? Math.round((completed / total) * 100) : 0,
            certificate: certByCourse.get(c.id) ?? null,
          };
        }),
      );
    } catch (error) {
      console.error("Error fetching courses:", error);
      res.status(500).json({ error: "Failed to load courses" });
    }
  });

  // Course detail: lessons (quiz answers stripped) + per-lesson progress.
  app.get("/api/courses/:slug", requireAuth, async (req, res) => {
    try {
      const course = await storage.getCourseBySlug(String(req.params.slug));
      if (!course || !course.published) return res.status(404).json({ error: "Course not found" });
      const userId = req.session.userId!;
      const [lessons, progress, certificates] = await Promise.all([
        storage.getCourseLessons(course.id),
        storage.getLessonProgressForUser(userId),
        storage.getCertificatesForUser(userId),
      ]);
      const progressByLesson = new Map(progress.filter((p) => p.courseId === course.id).map((p) => [p.lessonId, p]));
      res.json({
        ...course,
        certificate: certificates.find((c) => c.courseId === course.id) ?? null,
        lessons: lessons.map((l) => {
          const p = progressByLesson.get(l.id);
          return {
            id: l.id,
            orderIndex: l.orderIndex,
            title: l.title,
            content: l.content,
            // Never send correct answers to the client before submission.
            quiz: (l.quiz ?? []).map((q) => ({ question: q.question, options: q.options })),
            quizCount: (l.quiz ?? []).length,
            completed: Boolean(p),
            quizScore: p?.quizScore ?? null,
            quizTotal: p?.quizTotal ?? null,
          };
        }),
      });
    } catch (error) {
      console.error("Error fetching course:", error);
      res.status(500).json({ error: "Failed to load course" });
    }
  });

  const submitQuizSchema = z.object({ answers: z.array(z.number().int().min(0).max(10)).max(20) });

  // Submit quiz answers for a lesson. Grades server-side; marks the lesson
  // complete when passed (or when the lesson has no quiz). Issues a
  // certificate when every lesson in the course is complete.
  app.post("/api/lessons/:id/complete", requireAuth, async (req, res) => {
    try {
      const lessonId = idParam(String(req.params.id));
      if (!lessonId) return res.status(400).json({ error: "Invalid lesson id" });
      const lesson = await storage.getLesson(lessonId);
      if (!lesson) return res.status(404).json({ error: "Lesson not found" });
      const userId = req.session.userId!;

      const quiz: QuizQuestion[] = lesson.quiz ?? [];
      let score: number | null = null;
      let results: { correct: boolean; correctIndex: number; explanation: string }[] = [];
      let passed = true;

      if (quiz.length > 0) {
        const parsed = submitQuizSchema.safeParse(req.body);
        if (!parsed.success || parsed.data.answers.length !== quiz.length) {
          return res.status(400).json({ error: "Submit one answer per question" });
        }
        results = quiz.map((q, i) => ({
          correct: parsed.data.answers[i] === q.correctIndex,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        }));
        score = results.filter((r) => r.correct).length;
        passed = score >= Math.ceil(quiz.length * PASS_RATIO);
      }

      if (!passed) {
        // Never disclose answer keys (or per-question correctness) on a failed
        // attempt — otherwise one deliberate fail reveals every answer.
        return res.json({ passed: false, score, total: quiz.length, results: [], certificate: null });
      }

      const certificate = await storage.completeLessonAndMaybeCertify({
        userId,
        lessonId,
        courseId: lesson.courseId,
        quizScore: score,
        quizTotal: quiz.length > 0 ? quiz.length : null,
        certificateCode: crypto.randomBytes(8).toString("hex").toUpperCase(),
      });

      storage.logActivity({
        userId,
        action: "lesson_complete",
        detail: `${lesson.title}${certificate ? " (certificate earned)" : ""}`,
      });
      res.json({ passed: true, score, total: quiz.length, results, certificate });
    } catch (error) {
      console.error("Error completing lesson:", error);
      res.status(500).json({ error: "Failed to submit" });
    }
  });

  // The user's earned certificates.
  app.get("/api/certificates", requireAuth, async (req, res) => {
    try {
      const userId = req.session.userId!;
      const [certs, allCourses, user] = await Promise.all([
        storage.getCertificatesForUser(userId),
        storage.getPublishedCourses(),
        storage.getUser(userId),
      ]);
      const courseById = new Map(allCourses.map((c) => [c.id, c]));
      res.json(
        certs.map((c) => ({
          ...c,
          courseTitle: courseById.get(c.courseId)?.title ?? "Course",
          courseLevel: courseById.get(c.courseId)?.level ?? "",
          recipientName: [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.username || "GadsdenOne AI Learner",
        })),
      );
    } catch (error) {
      console.error("Error fetching certificates:", error);
      res.status(500).json({ error: "Failed to load certificates" });
    }
  });

  // Look up a certificate by its verification code (any signed-in user can
  // view/verify a shared certificate link).
  app.get("/api/certificates/:code", requireAuth, async (req, res) => {
    try {
      const code = String(req.params.code).trim().toUpperCase();
      const cert = await storage.getCertificateByCode(code);
      if (!cert) return res.status(404).json({ error: "Certificate not found" });
      const [course, owner] = await Promise.all([
        storage.getCourseById(cert.courseId),
        storage.getUser(cert.userId),
      ]);
      res.json({
        ...cert,
        courseTitle: course?.title ?? "Course",
        courseLevel: course?.level ?? "",
        recipientName:
          [owner?.firstName, owner?.lastName].filter(Boolean).join(" ") || owner?.username || "GadsdenOne AI Learner",
      });
    } catch (error) {
      console.error("Error fetching certificate:", error);
      res.status(500).json({ error: "Failed to load certificate" });
    }
  });

  const generateCourseSchema = z.object({
    topic: z.string().trim().min(3).max(200),
    level: z.enum(["beginner", "intermediate", "advanced"]),
  });

  // Admin: generate a brand-new course with AI and store it in the database.
  app.post("/api/admin/courses/generate", requireAdmin, async (req, res) => {
    try {
      const parsed = generateCourseSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: "topic (3-200 chars) and level are required" });
      const budget = await consumeAiBudget(req.session.userId!, "admin", AI_BUDGETS.admin);
      if (!budget.allowed) return res.status(budget.status).json({ error: budget.error });
      const { topic, level } = parsed.data;

      const completion = await openai.chat.completions.create({
        model: MODEL,
        max_completion_tokens: 16000,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You create practical, plain-language adult education courses for residents of Gadsden County, Florida — many are first-time technology users. " +
              "Return STRICT JSON: {\"title\": string, \"description\": string (1-2 sentences), \"estimatedMinutes\": number, \"lessons\": [{\"title\": string, \"content\": string (markdown, 350-600 words, practical, warm tone, concrete examples and copy-paste prompts where relevant), \"quiz\": [{\"question\": string, \"options\": [string x4], \"correctIndex\": number, \"explanation\": string}] (exactly 3 questions)}] (exactly 4 lessons)}.",
          },
          { role: "user", content: `Create a ${level}-level course about: ${topic}` },
        ],
      });
      const raw = completion.choices[0]?.message?.content ?? "{}";
      const data = JSON.parse(raw);
      const lessonSchema = z.object({
        title: z.string().min(3),
        content: z.string().min(100),
        quiz: z
          .array(
            z.object({
              question: z.string().min(5),
              options: z.array(z.string().min(1)).min(3).max(5),
              correctIndex: z.number().int().min(0),
              explanation: z.string().min(5),
            }),
          )
          .min(2)
          .max(5),
      });
      const courseSchema = z.object({
        title: z.string().min(3).max(200),
        description: z.string().min(10).max(600),
        estimatedMinutes: z.number().int().min(10).max(240).catch(40),
        lessons: z.array(lessonSchema).min(3).max(6),
      });
      const validated = courseSchema.parse(data);
      for (const l of validated.lessons) {
        for (const q of l.quiz) {
          if (q.correctIndex >= q.options.length) throw new Error("AI returned an invalid quiz answer index");
        }
      }

      const baseSlug = validated.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "course";
      let slug = baseSlug;
      for (let i = 2; await storage.getCourseBySlug(slug); i++) slug = `${baseSlug}-${i}`;

      const existing = await storage.getPublishedCourses();
      const course = await storage.createCourseWithLessons(
        {
          slug,
          title: validated.title,
          description: validated.description,
          level,
          orderIndex: (existing.at(-1)?.orderIndex ?? 0) + 1,
          estimatedMinutes: validated.estimatedMinutes,
        },
        validated.lessons.map((l, i) => ({ orderIndex: i + 1, title: l.title, content: l.content, quiz: l.quiz })),
      );
      res.json(course);
    } catch (error: any) {
      console.error("Error generating course:", error);
      res.status(500).json({ error: "Course generation failed — please try again" });
    }
  });
}
