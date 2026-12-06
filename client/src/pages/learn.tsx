import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { GraduationCap, BookOpen, Clock, Award, CheckCircle2, Lock, ArrowRight } from "lucide-react";
import type { Course, CourseCertificate } from "@shared/schema";

export interface CourseWithProgress extends Course {
  lessonCount: number;
  completedLessons: number;
  percentComplete: number;
  certificate: CourseCertificate | null;
}

const LEVEL_STYLES: Record<string, string> = {
  beginner: "bg-green-600/10 text-green-700 dark:text-green-400 border-green-600/30",
  intermediate: "bg-blue-600/10 text-blue-700 dark:text-blue-400 border-blue-600/30",
  advanced: "bg-purple-600/10 text-purple-700 dark:text-purple-400 border-purple-600/30",
};

const LEVEL_LABELS: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export default function Learn() {
  const { data: courses, isLoading } = useQuery<CourseWithProgress[]>({
    queryKey: ["/api/courses"],
  });

  const totalLessons = courses?.reduce((s, c) => s + c.lessonCount, 0) ?? 0;
  const doneLessons = courses?.reduce((s, c) => s + c.completedLessons, 0) ?? 0;
  const certCount = courses?.filter((c) => c.certificate).length ?? 0;
  const journeyPercent = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;

  // The journey is sequential by design, but nothing is hard-locked — we just
  // highlight the next recommended course.
  const nextCourse = courses?.find((c) => c.percentComplete < 100);

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-primary" />
            <h1 className="text-2xl font-bold" data-testid="text-learn-title">Skill Development Journey</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Free AI literacy and digital skills courses — learn at your own pace, pass the knowledge
            checks, and earn certificates.
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 w-full" />
            ))}
          </div>
        ) : !courses || courses.length === 0 ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            Courses are being prepared. Check back soon.
          </Card>
        ) : (
          <>
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="text-sm font-medium">Your journey progress</div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" />
                    {doneLessons}/{totalLessons} lessons
                  </span>
                  <span className="flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" />
                    {certCount} certificate{certCount === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
              <Progress value={journeyPercent} className="h-2" data-testid="progress-journey" />
              <div className="text-xs text-muted-foreground">{journeyPercent}% complete</div>
            </Card>

            <div className="space-y-4">
              {courses.map((course, idx) => {
                const done = course.percentComplete >= 100;
                const isNext = nextCourse?.id === course.id;
                return (
                  <Card
                    key={course.id}
                    className={`p-5 space-y-4 ${isNext ? "border-primary/50" : ""}`}
                    data-testid={`card-course-${course.slug}`}
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="outline" className={LEVEL_STYLES[course.level] ?? ""}>
                            {LEVEL_LABELS[course.level] ?? course.level}
                          </Badge>
                          <span className="text-xs text-muted-foreground">Step {idx + 1} of {courses.length}</span>
                          {done && (
                            <Badge className="bg-green-600 text-white gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Completed
                            </Badge>
                          )}
                          {isNext && !done && course.completedLessons === 0 && (
                            <Badge variant="secondary">Up next</Badge>
                          )}
                        </div>
                        <h2 className="text-lg font-semibold">{course.title}</h2>
                        <p className="text-sm text-muted-foreground">{course.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" /> {course.lessonCount} lessons
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> ~{course.estimatedMinutes} min
                      </span>
                      {course.certificate && (
                        <Link
                          href={`/certificates/${course.certificate.certificateCode}`}
                          className="flex items-center gap-1 text-green-700 dark:text-green-400 hover:underline"
                          data-testid={`link-certificate-${course.slug}`}
                        >
                          <Award className="w-3.5 h-3.5" /> View certificate
                        </Link>
                      )}
                    </div>

                    {course.completedLessons > 0 && !done && (
                      <div className="space-y-1">
                        <Progress value={course.percentComplete} className="h-1.5" />
                        <div className="text-xs text-muted-foreground">
                          {course.completedLessons}/{course.lessonCount} lessons • {course.percentComplete}%
                        </div>
                      </div>
                    )}

                    <div>
                      <Button asChild size="sm" variant={done ? "outline" : "default"} data-testid={`button-open-course-${course.slug}`}>
                        <Link href={`/learn/${course.slug}`}>
                          {done ? "Review course" : course.completedLessons > 0 ? "Continue" : "Start course"}
                          <ArrowRight className="w-4 h-4 ml-1" />
                        </Link>
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
