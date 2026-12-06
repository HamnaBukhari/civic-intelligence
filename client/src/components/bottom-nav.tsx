import { useLocation, Link } from "wouter";
import {
  Home,
  Newspaper,
  BarChart3,
  Search,
  Wrench,
  User,
} from "lucide-react";

const TOOLS_ROUTES = ["/tools", "/alerts", "/property", "/business", "/trends", "/voting", "/decisions", "/resources", "/calendar", "/meeting-notes", "/job-prep", "/learn"];

const tabs = [
  { label: "Feed", icon: Newspaper, href: "/feed" },
  { label: "Polls", icon: BarChart3, href: "/polls" },
  { label: "Home", icon: Home, href: "/dashboard" },
  { label: "Search", icon: Search, href: "/research" },
  { label: "Tools", icon: Wrench, href: "/tools", groupRoutes: TOOLS_ROUTES },
  { label: "Account", icon: User, href: "/account" },
];

export function BottomNav() {
  const [location] = useLocation();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 safe-area-bottom"
      data-testid="bottom-nav"
    >
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto px-2">
        {tabs.map((tab) => {
          const isActive =
            location === tab.href ||
            (tab.groupRoutes ? tab.groupRoutes.includes(location) : false);

          return (
            <Link
              key={tab.label}
              href={tab.href}
              className={`flex flex-col items-center justify-center gap-1 min-w-[56px] min-h-[48px] rounded-xl transition-colors ${
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              data-testid={`tab-${tab.label.toLowerCase()}`}
            >
              <tab.icon className={`w-6 h-6 ${isActive ? "stroke-[2.5]" : ""}`} />
              <span className="text-xs font-medium leading-none">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
