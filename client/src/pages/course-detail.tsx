import { useState, useMemo, useEffect, Fragment } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Award,
  ChevronRight,
  ChevronLeft,
  XCircle,

} from "lucide-react";
import type { Course, CourseCertificate } from "@shared/schema";

interface LessonView {
  id: number;
  orderIndex: number;
  title: string;
  content: string;
  quiz: { question: string; options: string[] }[];
  quizCount: number;
  completed: boolean;
  quizScore: number | null;
  quizTotal: number | null;
}

interface CourseDetail extends Course {
  certificate: CourseCertificate | null;
  lessons: LessonView[];
}

interface QuizResult {
  passed: boolean;
  score: number | null;
  total: number;
  results: { correct: boolean; correctIndex: number; explanation: string }[];
  certificate: CourseCertificate | null;
}

// Lightweight markdown renderer for lesson content: headings, bold, lists,
// blockquotes, tables, and paragraphs. Content is seeded/AI-generated on the
// server, never raw user input.
function LessonMarkdown({ content }: { content: string }) {
  const blocks = useMemo(() => content.split(/\n\n+/), [content]);

  const inline = (text: string, keyBase: string) => {
    const parts: (string | JSX.Element)[] = [];
    let rest = text;
    let k = 0;
    while (rest.length > 0) {
      const m = rest.match(/\*\*(.+?)\*\*|\*(.+?)\*/);
      if (m && m.index !== undefined) {
        if (m.index > 0) parts.push(rest.slice(0, m.index));
        if (m[1] !== undefined) {
          parts.push(<strong key={`${keyBase}-${k++}`} className="font-semibold text-foreground">{m[1]}</strong>);
        } else {
          parts.push(<em key={`${keyBase}-${k++}`}>{m[2]}</em>);
        }
        rest = rest.slice(m.index + m[0].length);
      } else {
        parts.push(rest);
        break;
      }
    }
    return parts;
  };

  return (
    <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l) => l.trim().length > 0);
        if (lines.length === 0) return null;

        if (lines[0].startsWith("## ")) {
          return (
            <Fragment key={bi}>
              <h2 className="text-base font-semibold text-foreground pt-2">{inline(lines[0].slice(3), `h-${bi}`)}</h2>
              {lines.length > 1 && <LessonMarkdown content={lines.slice(1).join("\n")} />}
            </Fragment>
          );
        }
        if (lines[0].startsWith("### ")) {
          return (
            <Fragment key={bi}>
              <h3 className="text-sm font-semibold text-foreground pt-1">{inline(lines[0].slice(4), `h-${bi}`)}</h3>
              {lines.length > 1 && <LessonMarkdown content={lines.slice(1).join("\n")} />}
            </Fragment>
          );
        }
        if (lines.every((l) => l.trim().startsWith("> "))) {
          return (
            <blockquote key={bi} className="border-l-2 border-primary/50 pl-3 italic">
              {lines.map((l, li) => (
                <p key={li}>{inline(l.replace(/^>\s?/, ""), `q-${bi}-${li}`)}</p>
              ))}
            </blockquote>
          );
        }
        if (lines.every((l) => /^[-*]\s/.test(l.trim()) || /^\d+\.\s/.test(l.trim()))) {
          const ordered = /^\d+\.\s/.test(lines[0].trim());
          const items = lines.map((l, li) => (
            <li key={li}>{inline(l.trim().replace(/^([-*]|\d+\.)\s/, ""), `li-${bi}-${li}`)}</li>
          ));
          return ordered ? (
            <ol key={bi} className="list-decimal ml-5 space-y-1">{items}</ol>
          ) : (
            <ul key={bi} className="list-disc ml-5 space-y-1">{items}</ul>
          );
        }
        if (lines[0].includes("|") && lines.length >= 2 && /^\s*\|?[\s:-]+\|/.test(lines[1])) {
          const parseRow = (l: string) => l.split("|").map((c) => c.trim()).filter((c, i, a) => !(c === "" && (i === 0 || i === a.length - 1)));
          const header = parseRow(lines[0]);
          const rows = lines.slice(2).map(parseRow);
          return (
            <div key={bi} className="overflow-x-auto">
              <table className="w-full text-xs border border-border rounded">
                <thead>
                  <tr className="bg-muted">
                    {header.map((h, hi) => (
                      <th key={hi} className="text-left font-medium p-2 border-b border-border">{inline(h, `th-${bi}-${hi}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, ri) => (
                    <tr key={ri} className="border-b border-border last:border-0">
                      {r.map((c, ci) => (
                        <td key={ci} className="p-2 align-top">{inline(c, `td-${bi}-${ri}-${ci}`)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return <p key={bi}>{inline(lines.join(" "), `p-${bi}`)}</p>;
      })}
    </div>
  );
}

function CertificateCard({ certificate, courseTitle }: { certificate: CourseCertificate; courseTitle: string }) {
  return (
    <Card className="p-5 border-2 border-primary/40 bg-primary/5 flex items-center gap-4 flex-wrap" data-testid="card-certificate">
      <Award className="w-8 h-8 text-primary shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">Certificate earned — {courseTitle}</div>
        <div className="text-xs text-muted-foreground">
          Issued {new Date(certificate.issuedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} • Code {certificate.certificateCode}
        </div>
      </div>
      <Button asChild size="sm" data-testid="button-view-certificate">
        <Link href={`/certificates/${certificate.certificateCode}`}>
          View certificate <ChevronRight className="w-4 h-4 ml-1" />
        </Link>
      </Button>
    </Card>
  );
}

export default function CourseDetailPage() {
  const [, params] = useRoute("/learn/:slug");
  const slug = params?.slug ?? "";
  const { toast } = useToast();

  const { data: course, isLoading } = useQuery<CourseDetail>({
    queryKey: [`/api/courses/${slug}`],
    enabled: slug.length > 0,
  });

  const [activeLessonId, setActiveLessonId] = useState<number | null>(null);
  const [showQuiz, setShowQuiz] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);

  const lessons = course?.lessons ?? [];
  const activeLesson = lessons.find((l) => l.id === activeLessonId) ?? null;
  const activeIndex = activeLesson ? lessons.findIndex((l) => l.id === activeLesson.id) : -1;
  const completedCount = lessons.filter((l) => l.completed).length;

  // Reset quiz state when switching lessons.
  useEffect(() => {
    setAnswers({});
    setResult(null);
    setShowQuiz(false);
  }, [activeLessonId]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!activeLesson) throw new Error("No lesson selected");
      const ordered = activeLesson.quiz.map((_, i) => answers[i]);
      const res = await apiRequest("POST", `/api/lessons/${activeLesson.id}/complete`, { answers: ordered });
      return (await res.json()) as QuizResult;
    },
    onSuccess: (r) => {
      setResult(r);
      queryClient.invalidateQueries({ queryKey: [`/api/courses/${slug}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/courses"] });
      if (r.certificate) {
        toast({ title: "Course complete! 🎓", description: "You've earned your certificate." });
      } else if (r.passed) {
        toast({ title: "Lesson complete", description: r.total > 0 ? `You scored ${r.score}/${r.total}.` : undefined });
      }
    },
    onError: (e: any) => toast({ title: "Could not submit", description: e.message, variant: "destructive" }),
  });

  if (isLoading) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 py-10 text-center space-y-3">
          <p className="text-sm text-muted-foreground">Course not found.</p>
          <Button asChild variant="outline" size="sm">
            <Link href="/learn"><ArrowLeft className="w-4 h-4 mr-1" /> Back to journey</Link>
          </Button>
        </div>
      </div>
    );
  }

  const allAnswered = activeLesson ? activeLesson.quiz.every((_, i) => answers[i] !== undefined) : false;

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        <div className="flex items-center gap-2 print:hidden">
          <Button asChild variant="ghost" size="sm" data-testid="button-back-to-journey">
            <Link href="/learn"><ArrowLeft className="w-4 h-4 mr-1" /> Journey</Link>
          </Button>
        </div>

        {!activeLesson ? (
          <>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold" data-testid="text-course-title">{course.title}</h1>
              <p className="text-sm text-muted-foreground">{course.description}</p>
              <div className="space-y-1 pt-1">
                <Progress value={lessons.length ? (completedCount / lessons.length) * 100 : 0} className="h-2" />
                <div className="text-xs text-muted-foreground">{completedCount}/{lessons.length} lessons complete</div>
              </div>
            </div>

            {course.certificate && (
              <CertificateCard certificate={course.certificate} courseTitle={course.title} />
            )}

            <div className="space-y-2">
              {lessons.map((lesson, i) => (
                <Card
                  key={lesson.id}
                  className="p-4 flex items-center gap-3 cursor-pointer hover-elevate"
                  onClick={() => setActiveLessonId(lesson.id)}
                  data-testid={`card-lesson-${lesson.id}`}
                >
                  {lesson.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-muted-foreground shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">Lesson {i + 1}: {lesson.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {lesson.quizCount > 0 ? `${lesson.quizCount}-question knowledge check` : "Reading"}
                      {lesson.completed && lesson.quizScore !== null && lesson.quizTotal ? ` • best score ${lesson.quizScore}/${lesson.quizTotal}` : ""}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </Card>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-5">
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">{course.title} • Lesson {activeIndex + 1} of {lessons.length}</div>
              <h1 className="text-xl font-bold" data-testid="text-lesson-title">{activeLesson.title}</h1>
              {activeLesson.completed && (
                <Badge className="bg-green-600 text-white gap-1"><CheckCircle2 className="w-3 h-3" /> Completed</Badge>
              )}
            </div>

            {!showQuiz && (
              <>
                <Card className="p-5 md:p-6">
                  <LessonMarkdown content={activeLesson.content} />
                </Card>
                <div className="flex justify-center">
                  {activeLesson.quiz.length > 0 ? (
                    <Button size="lg" onClick={() => { setShowQuiz(true); window.scrollTo?.(0, 0); }} data-testid="button-start-quiz">
                      {activeLesson.completed ? "Retake knowledge check" : "Take the knowledge check"}
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  ) : activeIndex < lessons.length - 1 ? (
                    <Button size="lg" onClick={() => setActiveLessonId(lessons[activeIndex + 1].id)}>
                      Next lesson <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  ) : null}
                </div>
              </>
            )}

            {showQuiz && activeLesson.quiz.length > 0 && (
              <Card className="p-5 md:p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold">Knowledge check</h2>
                    <p className="text-xs text-muted-foreground">
                      Answer all {activeLesson.quiz.length} questions. You need {Math.ceil(activeLesson.quiz.length * (2 / 3))} correct to pass — retry as many times as you like.
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setShowQuiz(false)} data-testid="button-back-to-lesson">
                    <ChevronLeft className="w-4 h-4 mr-1" /> Lesson
                  </Button>
                </div>
                {activeLesson.quiz.map((q, qi) => {
                  // Answer keys/explanations only come back on a passing attempt.
                  const r = result && result.results.length > qi ? result.results[qi] : undefined;
                  return (
                    <div key={qi} className="space-y-2">
                      <div className="text-sm font-medium">{qi + 1}. {q.question}</div>
                      <div className="space-y-1.5">
                        {q.options.map((opt, oi) => {
                          const selected = answers[qi] === oi;
                          const showCorrect = r && oi === r.correctIndex;
                          const showWrong = r && selected && !r.correct;
                          return (
                            <button
                              key={oi}
                              type="button"
                              disabled={!!result?.passed}
                              onClick={() => { setAnswers((a) => ({ ...a, [qi]: oi })); if (result) setResult(null); }}
                              className={`w-full text-left text-sm rounded-md border px-3 py-2 transition-colors ${
                                showCorrect
                                  ? "border-green-600 bg-green-600/10"
                                  : showWrong
                                    ? "border-destructive bg-destructive/10"
                                    : selected
                                      ? "border-primary bg-primary/10"
                                      : "border-border hover:bg-muted"
                              }`}
                              data-testid={`option-q${qi}-${oi}`}
                            >
                              <span className="flex items-center gap-2">
                                {showCorrect ? <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" /> : showWrong ? <XCircle className="w-4 h-4 text-destructive shrink-0" /> : null}
                                {opt}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {r && <p className="text-xs text-muted-foreground italic">{r.explanation}</p>}
                    </div>
                  );
                })}

                <Separator />

                {result ? (
                  <div className="space-y-3">
                    <div className={`text-sm font-medium ${result.passed ? "text-green-700 dark:text-green-400" : "text-destructive"}`} data-testid="text-quiz-result">
                      {result.passed
                        ? `Passed — ${result.score}/${result.total} correct. ${result.certificate ? "That was the last lesson — certificate earned! 🎓" : "Lesson complete."}`
                        : `${result.score}/${result.total} correct — review the explanations above and try again.`}
                    </div>
                    {result.certificate && (
                      <CertificateCard certificate={result.certificate} courseTitle={course.title} />
                    )}
                    <div className="flex gap-2 flex-wrap">
                      {!result.passed && (
                        <Button size="sm" onClick={() => { setAnswers({}); setResult(null); }} data-testid="button-retry-quiz">
                          Try again
                        </Button>
                      )}
                      {result.passed && activeIndex < lessons.length - 1 && (
                        <Button size="sm" onClick={() => setActiveLessonId(lessons[activeIndex + 1].id)} data-testid="button-next-lesson">
                          Next lesson <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => setActiveLessonId(null)}>
                        Back to course
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    disabled={!allAnswered || submitMutation.isPending}
                    onClick={() => submitMutation.mutate()}
                    data-testid="button-submit-quiz"
                  >
                    {submitMutation.isPending ? "Checking..." : "Submit answers"}
                  </Button>
                )}
              </Card>
            )}

            <div className="flex items-center justify-between print:hidden">
              <Button
                variant="ghost"
                size="sm"
                disabled={activeIndex <= 0}
                onClick={() => setActiveLessonId(lessons[activeIndex - 1].id)}
              >
                <ChevronLeft className="w-4 h-4 mr-1" /> Previous
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setActiveLessonId(null)}>
                All lessons
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={activeIndex >= lessons.length - 1}
                onClick={() => setActiveLessonId(lessons[activeIndex + 1].id)}
              >
                Next <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
