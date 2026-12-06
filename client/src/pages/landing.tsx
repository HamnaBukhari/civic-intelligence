import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import {
  Shield,
  Search,
  Bell,
  Building,
  Target,
  PenTool,
  Vote,
  CalendarDays,
  Landmark,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Users,
  Lock,
  Zap,
  GraduationCap,
  Briefcase,
  Award,
  BookOpen,
} from "lucide-react";

const features = [
  { title: "AI Research Engine", description: "Ask anything about county government operations in plain English and get sourced, factual answers instantly.", icon: Search, color: "bg-blue-100 dark:bg-blue-900/30", iconColor: "text-blue-600 dark:text-blue-400", href: "/research" },
  { title: "Smart Alerts & Watchlists", description: "Set topics you care about and get notified when county activity matches your interests.", icon: Bell, color: "bg-amber-100 dark:bg-amber-900/30", iconColor: "text-amber-600 dark:text-amber-400", href: "/alerts" },
  { title: "AI Meeting Summarizer", description: "One-click summaries of county meetings, agendas, and key decisions in plain language.", icon: Landmark, color: "bg-green-100 dark:bg-green-900/30", iconColor: "text-green-600 dark:text-green-400", href: "/decisions" },
  { title: "Property Impact Tracker", description: "See how county decisions affect your property and neighborhood with AI-powered analysis.", icon: Building, color: "bg-purple-100 dark:bg-purple-900/30", iconColor: "text-purple-600 dark:text-purple-400", href: "/property" },
  { title: "Bid Match Pro", description: "AI matches your business profile to county and federal contract opportunities.", icon: Target, color: "bg-red-100 dark:bg-red-900/30", iconColor: "text-red-600 dark:text-red-400", href: "/business" },
  { title: "AI Grant Writer", description: "Generate professional grant application narratives tailored to your project.", icon: PenTool, color: "bg-teal-100 dark:bg-teal-900/30", iconColor: "text-teal-600 dark:text-teal-400", href: "/tools" },
  { title: "AI Job Prep Coach", description: "Practice job interviews with an AI coach, get a personalized readiness plan, and build confidence for your next career move.", icon: Briefcase, color: "bg-amber-100 dark:bg-amber-900/30", iconColor: "text-amber-600 dark:text-amber-400", href: "/job-prep" },
  { title: "Free AI Skills Courses", description: "Learn AI literacy and digital skills through free self-paced courses with quizzes and earn printable certificates.", icon: GraduationCap, color: "bg-emerald-100 dark:bg-emerald-900/30", iconColor: "text-emerald-600 dark:text-emerald-400", href: "/learn" },
  { title: "Voting Record Tracker", description: "See how each commissioner voted on past issues with filtering and analytics.", icon: Vote, color: "bg-indigo-100 dark:bg-indigo-900/30", iconColor: "text-indigo-600 dark:text-indigo-400", href: "/voting" },
  { title: "Civic Calendar", description: "All meetings, deadlines, and public events in one unified, searchable timeline.", icon: CalendarDays, color: "bg-pink-100 dark:bg-pink-900/30", iconColor: "text-pink-600 dark:text-pink-400", href: "/calendar" },
  { title: "County Budget Trends", description: "5-year spending and revenue visualizations to understand where tax dollars go.", icon: TrendingUp, color: "bg-orange-100 dark:bg-orange-900/30", iconColor: "text-orange-600 dark:text-orange-400", href: "/trends" },
  { title: "Email & Comment Writer", description: "Draft professional emails to county officials and public comments for meetings with AI assistance.", icon: PenTool, color: "bg-cyan-100 dark:bg-cyan-900/30", iconColor: "text-cyan-600 dark:text-cyan-400", href: "/tools" },
];

const differentiators = [
  { icon: Lock, title: "Secure by Design", description: "Military-grade security principles applied to every layer of the platform." },
  { icon: Users, title: "People-First", description: "Augmenting citizens, not replacing them. Every tool empowers real people." },
  { icon: Zap, title: "Scalable for Impact", description: "Built to grow with communities and deliver measurable civic value." },
];

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="overflow-y-auto">
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-chart-2/5" />
        <div className="max-w-6xl mx-auto px-4 py-20 md:py-28 relative">
          <div className="max-w-3xl space-y-6">
            <Badge variant="outline" className="text-xs gap-1" data-testid="badge-veteran-led">
              <Shield className="w-3 h-3" />
              Veteran-Led &middot; AI + Security &middot; People-First
            </Badge>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.1]" data-testid="text-landing-hero">
              Everything happening in Gadsden County government —{" "}
              <span className="text-primary">simplified.</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground leading-relaxed max-w-2xl">
              Monitor decisions, identify funding, engage early, and grow your business with clear, AI-powered insights.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              {user ? (
                <Link href="/dashboard">
                  <Button size="lg" className="w-full sm:w-auto h-12 text-base" data-testid="button-hero-dashboard">
                    Go to Dashboard
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/signup">
                    <Button size="lg" className="w-full sm:w-auto h-12 text-base" data-testid="button-hero-signup">
                      Get Started Free
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button variant="outline" size="lg" className="w-full sm:w-auto h-12 text-base" data-testid="button-hero-login">
                      Sign In
                    </Button>
                  </Link>
                </>
              )}
            </div>
            {!user && (
              <p className="text-sm text-muted-foreground">
                100% free for Gadsden County residents. No credit card required.
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="border-t bg-muted/20 py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center space-y-3 mb-12">
            <div className="flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight" data-testid="text-features-heading">
                12 AI-Powered Civic Tools
              </h2>
            </div>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Everything you need to understand, engage with, and benefit from your local government — powered by advanced AI.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f) => (
              <Link key={f.title} href={user ? f.href : "/signup"}>
                <Card className="p-5 flex gap-4 cursor-pointer hover:shadow-md hover:border-primary/30 transition-all" data-testid={`card-feature-${f.title.toLowerCase().replace(/\s/g, "-")}`}>
                  <div className={`w-10 h-10 rounded-lg ${f.color} flex items-center justify-center flex-shrink-0`}>
                    <f.icon className={`w-5 h-5 ${f.iconColor}`} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm">{f.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-1">{f.description}</p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20" id="careers">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-5">
              <Badge variant="outline" className="text-xs gap-1">
                <Briefcase className="w-3 h-3" /> Free Career &amp; Job Tools
              </Badge>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight" data-testid="text-careers-heading">
                Looking for a job in Gadsden County? Get ready — for free.
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                GadsdenOne AI helps job seekers in Quincy, Havana, Chattahoochee, Gretna, Midway, and
                across Gadsden County build the skills employers want. Practice job interviews with an
                AI coach, follow a personalized job readiness plan, and take free AI literacy and
                digital skills courses — earning printable certificates you can show employers.
              </p>
              <ul className="space-y-3">
                {[
                  { icon: Briefcase, text: "AI interview practice with instant feedback and scoring" },
                  { icon: BookOpen, text: "Free self-paced courses: AI basics, prompting, and using AI at work" },
                  { icon: Award, text: "Earn certificates of completion to strengthen your resume" },
                ].map((item) => (
                  <li key={item.text} className="flex items-start gap-3 text-sm">
                    <item.icon className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-1">
                <Link href={user ? "/learn" : "/signup"}>
                  <Button size="lg" className="h-11" data-testid="button-careers-cta">
                    Start Learning Free
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { icon: GraduationCap, title: "AI Basics", desc: "What AI is (and isn't), how to use it safely in daily life." },
                { icon: Sparkles, title: "Practical Prompting", desc: "Write prompts that get useful results for work and job searching." },
                { icon: TrendingUp, title: "AI at Work", desc: "Use AI tools on the job — resumes, emails, planning, and more." },
                { icon: Briefcase, title: "Job Prep Coach", desc: "Mock interviews and a step-by-step readiness plan built for you." },
              ].map((c) => (
                <Card key={c.title} className="p-5 space-y-2" data-testid={`card-career-${c.title.toLowerCase().replace(/\s/g, "-")}`}>
                  <c.icon className="w-6 h-6 text-primary" />
                  <h3 className="font-semibold text-sm">{c.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{c.desc}</p>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <Badge variant="outline" className="text-xs">A Product of OVAI</Badge>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight" data-testid="text-about-ovai-heading">
                Built by OVAI — Led by Vision. Rooted in Service.
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                OVAI delivers advanced AI and automation solutions with military-grade security.
                We help small businesses, nonprofits, and government agencies streamline operations,
                protect sensitive data, and unlock new levels of performance.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                Two decades of mission-driven leadership powering next-gen AI strategy for
                government, nonprofit, and startup teams. Trusted partnerships across defense,
                federal, and impact-focused organizations.
              </p>
              <blockquote className="border-l-2 border-primary pl-4 italic text-muted-foreground">
                "AI-secure. People-first. Built for what's next."
              </blockquote>
            </div>
            <div className="space-y-4">
              {differentiators.map((d) => (
                <Card key={d.title} className="p-5 flex items-start gap-4" data-testid={`card-diff-${d.title.toLowerCase().replace(/\s/g, "-")}`}>
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <d.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm">{d.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed mt-1">{d.description}</p>
                  </div>
                </Card>
              ))}
              <div className="grid grid-cols-3 gap-3 pt-2">
                <Card className="p-4 text-center">
                  <p className="text-2xl font-bold text-primary">20+</p>
                  <p className="text-[10px] text-muted-foreground mt-1">Years Leadership</p>
                </Card>
                <Card className="p-4 text-center">
                  <p className="text-2xl font-bold text-primary">100%</p>
                  <p className="text-[10px] text-muted-foreground mt-1">Veteran-Led</p>
                </Card>
                <Card className="p-4 text-center">
                  <p className="text-2xl font-bold text-primary">24/7</p>
                  <p className="text-[10px] text-muted-foreground mt-1">Security Ready</p>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t bg-primary/5 py-16 md:py-20">
        <div className="max-w-3xl mx-auto px-4 text-center space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">
            Ready to Engage with Your County Government?
          </h2>
          <p className="text-muted-foreground">
            Sign up for free and get full access to all 12 AI-powered civic and career tools — built for Gadsden County.
          </p>
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-2">
            {["AI research", "Smart alerts", "Meeting summaries", "Grant writing", "Bid matching", "Voting records"].map((f) => (
              <div key={f} className="flex items-center gap-1 text-xs text-muted-foreground">
                <CheckCircle2 className="w-3 h-3 text-green-500" />
                {f}
              </div>
            ))}
          </div>
          <div className="pt-2">
            {user ? (
              <Link href="/dashboard">
                <Button size="lg" data-testid="button-cta-dashboard">
                  Go to Dashboard
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            ) : (
              <Link href="/signup">
                <Button size="lg" data-testid="button-cta-signup">
                  Get Started Free
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
