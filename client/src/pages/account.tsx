import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  User,
  LogOut,
  Shield,
  Moon,
  Sun,
  ChevronRight,
  Bell,
  Landmark,
  Vote,
  TrendingUp,
  Building,
  Target,
  Briefcase,
  DollarSign,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/components/theme-provider";

const moreTools = [
  { label: "Decisions", icon: Landmark, href: "/decisions", color: "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400" },
  { label: "Voting Records", icon: Vote, href: "/voting", color: "bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400" },
  { label: "Smart Alerts", icon: Bell, href: "/alerts", color: "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400" },
  { label: "Property Impact", icon: Building, href: "/property", color: "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400" },
  { label: "County Trends", icon: TrendingUp, href: "/trends", color: "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400" },
  { label: "Bid Match Pro", icon: Target, href: "/resources", color: "bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400" },
  { label: "OVAI Platform", icon: Briefcase, href: "/business", color: "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400" },
  { label: "Resources", icon: DollarSign, href: "/resources", color: "bg-teal-100 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400" },
];

export default function Account() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const isAdmin = user?.role === "admin";

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="w-8 h-8 text-primary" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold truncate" data-testid="text-account-name">
              {user?.username || "User"}
            </h1>
            <p className="text-sm text-muted-foreground truncate" data-testid="text-account-email">
              {user?.email}
            </p>
            {isAdmin && (
              <Badge className="mt-1 bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 text-xs">
                Admin
              </Badge>
            )}
          </div>
        </div>

        <Card className="overflow-hidden" data-testid="card-account-actions">
          <button
            onClick={toggleTheme}
            className="w-full flex items-center gap-4 px-5 py-4 hover:bg-muted/50 transition-colors min-h-[56px]"
            data-testid="button-toggle-theme"
          >
            <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
              {theme === "dark" ? (
                <Sun className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              ) : (
                <Moon className="w-5 h-5 text-amber-600" />
              )}
            </div>
            <div className="flex-1 text-left">
              <p className="text-sm font-semibold">
                {theme === "dark" ? "Light Mode" : "Dark Mode"}
              </p>
              <p className="text-xs text-muted-foreground">Switch appearance</p>
            </div>
          </button>

          {isAdmin && (
            <>
              <div className="border-t" />
              <Link
                href="/admin"
                className="w-full flex items-center gap-4 px-5 py-4 hover:bg-muted/50 transition-colors min-h-[56px]"
                data-testid="link-admin"
              >
                <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                  <Shield className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div className="flex-1 text-left">
                  <p className="text-sm font-semibold">Admin Dashboard</p>
                  <p className="text-sm text-muted-foreground">Manage platform</p>
                </div>
                <ChevronRight className="w-5 h-5 text-muted-foreground" />
              </Link>
            </>
          )}
        </Card>

        <div>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 px-1">
            More Features
          </h2>
          <Card className="overflow-hidden" data-testid="card-more-features">
            {moreTools.map((tool, i) => (
              <div key={tool.label}>
                {i > 0 && <div className="border-t" />}
                <Link
                  href={tool.href}
                  className="w-full flex items-center gap-4 px-5 py-3.5 hover:bg-muted/50 transition-colors min-h-[52px]"
                  data-testid={`link-${tool.label.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${tool.color}`}>
                    <tool.icon className="w-4.5 h-4.5" />
                  </div>
                  <span className="flex-1 text-left text-sm font-medium">{tool.label}</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </Link>
              </div>
            ))}
          </Card>
        </div>

        <Button
          variant="outline"
          className="w-full h-14 text-base gap-3 text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/30 hover:bg-red-50 dark:hover:bg-red-900/20"
          onClick={logout}
          data-testid="button-logout"
        >
          <LogOut className="w-5 h-5" />
          Sign Out
        </Button>

        <p className="text-center text-xs text-muted-foreground pt-2">
          GadsdenOne AI
          <br />
          Nonpartisan civic platform for Gadsden County, FL
        </p>
      </div>
    </div>
  );
}
