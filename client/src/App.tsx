import { Switch, Route, useLocation, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { PublicLayout } from "@/components/public-layout";
import { BottomNav } from "@/components/bottom-nav";
import { DesktopSidebar } from "@/components/desktop-sidebar";
import { useIsDesktop } from "@/hooks/use-mobile";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import About from "@/pages/about";
import Privacy from "@/pages/privacy";
import Terms from "@/pages/terms";
import Transparency from "@/pages/transparency";
import Home from "@/pages/home";
import Research from "@/pages/research";
import Decisions from "@/pages/decisions";
import Resources from "@/pages/resources";
import Business from "@/pages/business";
import Trends from "@/pages/trends";
import Tools from "@/pages/tools";
import Alerts from "@/pages/alerts";
import Voting from "@/pages/voting";
import Polls from "@/pages/polls";
import Feed from "@/pages/feed";
import Calendar from "@/pages/calendar";
import Property from "@/pages/property";
import MeetingNotes from "@/pages/meeting-notes";
import JobPrep from "@/pages/job-prep";
import Learn from "@/pages/learn";
import CourseDetailPage from "@/pages/course-detail";
import CertificatePage from "@/pages/certificate";
import Comment from "@/pages/comment";
import Login from "@/pages/login";
import Signup from "@/pages/signup";
import Welcome from "@/pages/welcome";
import ForgotPassword from "@/pages/forgot-password";
import ResetPassword from "@/pages/reset-password";
import Admin from "@/pages/admin";
import AdminLogin from "@/pages/admin-login";
import Account from "@/pages/account";
import { Loader2, Landmark, Bell, ChevronLeft, ChevronRight, Newspaper } from "lucide-react";
import { Link as WouterLink } from "wouter";
import { useEffect, type ReactNode } from "react";

const PUBLIC_PATHS = ["/", "/about", "/privacy", "/terms", "/transparency", "/login", "/signup", "/forgot-password", "/reset-password"];
let justSignedUp = false;
export function setJustSignedUp(val: boolean) { justSignedUp = val; }
const MAIN_TABS = ["/dashboard", "/feed", "/research", "/calendar", "/tools", "/account"];

const PAGE_NAMES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/research": "Research Engine",
  "/calendar": "Civic Calendar",
  "/tools": "Civic Tools",
  "/account": "Account",
  "/decisions": "Decisions",
  "/voting": "Voting Records",
  "/property": "Property Impact",
  "/business": "Business & Bids",
  "/trends": "Budget Trends",
  "/resources": "Resources",
  "/alerts": "Smart Alerts",
  "/polls": "Community Polls",
  "/feed": "Community Feed",
  "/meeting-notes": "Meeting Notes",
  "/job-prep": "Job Prep Coach",
  "/learn": "Skill Development",
  "/certificates": "Certificate",
  "/admin/feed": "Admin — Feed",
  "/admin": "Admin",
  "/admin/comments": "Admin — Comments",
  "/admin/voting": "Admin — Voting Import",
  "/admin/polls": "Admin — Polls",
  "/admin/users": "Admin — Users",
  "/comment": "Public Comment",
};

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.querySelectorAll("[data-scroll-container]").forEach((el) => {
      el.scrollTop = 0;
    });
  }, [location]);
  return null;
}

const PROTECTED_PATH_PREFIXES = [
  "/dashboard", "/feed", "/research", "/decisions", "/resources", "/business",
  "/trends", "/tools", "/alerts", "/voting", "/polls", "/calendar", "/property",
  "/meeting-notes", "/job-prep", "/learn", "/certificates", "/comment", "/account",
];

const POST_LOGIN_KEY = "postLoginRedirect";
function savePostLoginPath() {
  try {
    sessionStorage.setItem(POST_LOGIN_KEY, window.location.pathname + window.location.search);
  } catch {}
}
function consumePostLoginPath(): string | null {
  try {
    const stored = sessionStorage.getItem(POST_LOGIN_KEY);
    if (stored) sessionStorage.removeItem(POST_LOGIN_KEY);
    if (!stored) return null;
    // Same-origin validation: reject anything that parses to another origin
    // (protects against "//host", "/\\host", absolute URLs, etc.).
    const url = new URL(stored, window.location.origin);
    if (url.origin !== window.location.origin || !stored.startsWith("/") || stored.startsWith("//") || stored.includes("\\")) {
      return null;
    }
    return url.pathname + url.search;
  } catch {
    return null;
  }
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    savePostLoginPath();
    return <Redirect to="/login" />;
  }

  // Right after login, return the user to the page they originally opened
  // (e.g. a shared /learn or /certificates link).
  const stored = consumePostLoginPath();
  if (stored && stored !== location) {
    return <Redirect to={stored} />;
  }

  return <>{children}</>;
}

function TopBar() {
  const [location] = useLocation();
  const isDesktop = useIsDesktop();
  const path = location.split("?")[0];
  const isSubPage = !MAIN_TABS.includes(path);

  const today = new Date();
  const dateString = today.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const pageName = PAGE_NAMES[path] || path.replace("/", "").replace(/-/g, " ");

  if (isDesktop) {
    return (
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="flex items-center justify-between h-14 px-6">
          <div className="flex items-center gap-4">
            {isSubPage && (
              <button
                onClick={() => window.history.back()}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
                data-testid="button-back"
                aria-label="Go back"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <nav className="flex items-center gap-2 text-sm" aria-label="Breadcrumb" data-testid="breadcrumb-nav">
              <WouterLink href="/dashboard">
                <span className="text-muted-foreground hover:text-foreground cursor-pointer transition-colors">Home</span>
              </WouterLink>
              {path !== "/dashboard" && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50" />
                  <span className="font-medium text-foreground capitalize" data-testid="text-breadcrumb-current">{pageName}</span>
                </>
              )}
            </nav>
            <span className="text-xs text-muted-foreground/60 hidden xl:inline">|</span>
            <div className="hidden xl:flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-muted-foreground/60" />
              <span className="text-xs text-muted-foreground/60" data-testid="text-desktop-date">
                {dateString}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground px-3 py-1.5 rounded-full bg-muted/60" data-testid="text-civic-status">
              Gadsden County, FL
            </span>
            <WouterLink href="/alerts" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-muted transition-colors" data-testid="button-notifications" aria-label="View notifications">
              <Bell className="w-5 h-5 text-muted-foreground" />
            </WouterLink>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="flex items-center justify-between h-14 px-4 max-w-lg mx-auto">
        <div className="flex items-center gap-2.5">
          {isSubPage ? (
            <button
              onClick={() => window.history.back()}
              className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center hover:bg-muted transition-colors"
              data-testid="button-back"
              aria-label="Go back"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          ) : (
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Landmark className="w-4 h-4 text-primary-foreground" />
            </div>
          )}
          <span className="font-bold text-base tracking-tight" data-testid="text-app-title">
            GadsdenOne AI
          </span>
        </div>
        <WouterLink href="/alerts" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-muted transition-colors" data-testid="button-notifications" aria-label="View notifications">
          <Bell className="w-5 h-5 text-muted-foreground" />
        </WouterLink>
      </div>
    </header>
  );
}

function AuthenticatedLayout() {
  const isDesktop = useIsDesktop();
  const [location] = useLocation();

  const path = location.split("?")[0];
  if (path === "/admin" || path.startsWith("/admin/")) {
    return (
      <div className="h-screen w-full">
        <Switch>
          <Route path="/admin/:page?">{() => <ProtectedRoute><Admin /></ProtectedRoute>}</Route>
          <Route component={NotFound} />
        </Switch>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full">
      {isDesktop && <DesktopSidebar />}
      <div className="flex flex-col flex-1 min-w-0">
        <TopBar />
        <main className="flex-1 overflow-hidden">
          <Switch>
            <Route path="/dashboard">{() => <ProtectedRoute><Home /></ProtectedRoute>}</Route>
            <Route path="/feed">{() => <ProtectedRoute><Feed /></ProtectedRoute>}</Route>
            <Route path="/research">{() => <ProtectedRoute><Research /></ProtectedRoute>}</Route>
            <Route path="/decisions">{() => <ProtectedRoute><Decisions /></ProtectedRoute>}</Route>
            <Route path="/resources">{() => <ProtectedRoute><Resources /></ProtectedRoute>}</Route>
            <Route path="/business">{() => <ProtectedRoute><Business /></ProtectedRoute>}</Route>
            <Route path="/trends">{() => <ProtectedRoute><Trends /></ProtectedRoute>}</Route>
            <Route path="/tools">{() => <ProtectedRoute><Tools /></ProtectedRoute>}</Route>
            <Route path="/alerts">{() => <ProtectedRoute><Alerts /></ProtectedRoute>}</Route>
            <Route path="/voting">{() => <ProtectedRoute><Voting /></ProtectedRoute>}</Route>
            <Route path="/polls">{() => <ProtectedRoute><Polls /></ProtectedRoute>}</Route>
            <Route path="/calendar">{() => <ProtectedRoute><Calendar /></ProtectedRoute>}</Route>
            <Route path="/property">{() => <ProtectedRoute><Property /></ProtectedRoute>}</Route>
            <Route path="/meeting-notes">{() => <ProtectedRoute><MeetingNotes /></ProtectedRoute>}</Route>
            <Route path="/job-prep">{() => <ProtectedRoute><JobPrep /></ProtectedRoute>}</Route>
            <Route path="/learn">{() => <ProtectedRoute><Learn /></ProtectedRoute>}</Route>
            <Route path="/learn/:slug">{() => <ProtectedRoute><CourseDetailPage /></ProtectedRoute>}</Route>
            <Route path="/certificates/:code">{() => <ProtectedRoute><CertificatePage /></ProtectedRoute>}</Route>
            <Route path="/comment">{() => <ProtectedRoute><Comment /></ProtectedRoute>}</Route>
            <Route path="/account">{() => <ProtectedRoute><Account /></ProtectedRoute>}</Route>
            <Route path="/admin/:page?">{() => <ProtectedRoute><Admin /></ProtectedRoute>}</Route>
            <Route component={NotFound} />
          </Switch>
        </main>
        {!isDesktop && <BottomNav />}
      </div>
    </div>
  );
}

function AppRouter() {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();
  const path = location.split("?")[0];

  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = `https://gadsdenone.ai${path === "/" ? "/" : path}`;
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = link.href;
  }, [path]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center animate-pulse">
          <Landmark className="w-8 h-8 text-primary-foreground" />
        </div>
        <div className="text-center space-y-1">
          <h1 className="text-xl font-bold tracking-tight" data-testid="text-loading-title">GadsdenOne AI</h1>
          <p className="text-sm text-muted-foreground">Civic Intelligence for Gadsden County</p>
        </div>
        <Loader2 className="w-5 h-5 animate-spin text-primary mt-2" />
      </div>
    );
  }

  if (path === "/welcome") {
    if (!user) {
      return <Redirect to="/signup" />;
    }
    return <Welcome />;
  }

  if (path === "/forgot-password" || path === "/reset-password") {
    if (user) {
      return <Redirect to="/dashboard" />;
    }
    return (
      <Switch>
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/reset-password" component={ResetPassword} />
      </Switch>
    );
  }

  if (path === "/admin/login") {
    if (user) {
      return <Redirect to={user.role === "admin" ? "/admin" : "/dashboard"} />;
    }
    return <AdminLogin />;
  }

  if (path === "/login" || path === "/signup") {
    if (user) {
      if (path === "/signup" && justSignedUp) {
        justSignedUp = false;
        return <Redirect to="/welcome" />;
      }
      return <Redirect to={consumePostLoginPath() ?? "/feed"} />;
    }
    return (
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/signup" component={Signup} />
      </Switch>
    );
  }

  if (PUBLIC_PATHS.includes(path)) {
    return (
      <PublicLayout>
        <Switch>
          <Route path="/" component={Landing} />
          <Route path="/about" component={About} />
          <Route path="/privacy" component={Privacy} />
          <Route path="/terms" component={Terms} />
          <Route path="/transparency" component={Transparency} />
        </Switch>
      </PublicLayout>
    );
  }

  if (!user) {
    // Logged-out visitor opened a protected deep link (e.g. a shared /learn or
    // /certificates URL): remember it and send them to login so they land back
    // on the same page after signing in.
    const isProtectedPath = PROTECTED_PATH_PREFIXES.some(
      (p) => path === p || path.startsWith(p + "/"),
    );
    if (isProtectedPath) {
      savePostLoginPath();
      return <Redirect to="/login" />;
    }
    return (
      <PublicLayout>
        <NotFound />
      </PublicLayout>
    );
  }

  return <AuthenticatedLayout />;
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AuthProvider>
            <ScrollToTop />
            <AppRouter />
          </AuthProvider>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
