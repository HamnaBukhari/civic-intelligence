import { useLocation, Link } from "wouter";
import { useState } from "react";
import logoPath from "@assets/gadsdenone-logo.png";
import {
  Home,
  Search,
  CalendarDays,
  Wrench,
  User,
  Gavel,
  TrendingUp,
  Building,
  Vote,
  MapPin,
  Bell,
  BarChart3,
  Landmark,
  ChevronLeft,
  ChevronRight,
  Send,
  Users,
  Newspaper,
  Mic,
  Briefcase,
  GraduationCap,
} from "lucide-react";

const mainNav = [
  { label: "Community Feed", icon: Newspaper, href: "/feed" },
  { label: "Community Polls", icon: BarChart3, href: "/polls" },
  { label: "Dashboard", icon: Home, href: "/dashboard" },
  { label: "Research", icon: Search, href: "/research" },
  { label: "Calendar", icon: CalendarDays, href: "/calendar" },
  { label: "Alerts", icon: Bell, href: "/alerts" },
];

const toolsNav = [
  { label: "Learn AI", icon: GraduationCap, href: "/learn" },
  { label: "Job Prep", icon: Briefcase, href: "/job-prep" },
  { label: "Meeting Notes", icon: Mic, href: "/meeting-notes" },
  { label: "Decisions", icon: Gavel, href: "/decisions" },
  { label: "Voting Records", icon: Vote, href: "/voting" },
  { label: "Property", icon: MapPin, href: "/property" },
  { label: "Business & Bids", icon: Building, href: "/business" },
  { label: "Budget Trends", icon: TrendingUp, href: "/trends" },
  { label: "Resources", icon: Wrench, href: "/resources" },
];

const accountNav = [
  { label: "Account", icon: User, href: "/account" },
];

const commissioners = [
  { name: "Eric Hinson", district: "District 1" },
  { name: "Alonzetta Simpkins", district: "District 2" },
  { name: "Shawn Wood", district: "District 3" },
  { name: "Brenda Holt", district: "District 4" },
  { name: "Ronterious Green", district: "District 5" },
];

export function DesktopSidebar() {
  const [location, setLocation] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState("");

  const isActive = (href: string) => location === href;

  const handleSidebarSearch = () => {
    if (!sidebarSearch.trim()) return;
    setLocation(`/research?q=${encodeURIComponent(sidebarSearch)}`);
  };

  if (collapsed) {
    return (
      <aside
        className="hidden lg:flex flex-col w-16 border-r bg-sidebar text-sidebar-foreground flex-shrink-0 h-full"
        data-testid="desktop-sidebar"
      >
        <div className="p-3 border-b border-sidebar-border flex justify-center">
          <Link href="/dashboard" aria-label="GadsdenOne AI Dashboard">
            <div className="w-11 h-11 rounded-lg bg-white flex items-center justify-center cursor-pointer p-1">
              <img src={logoPath} alt="GadsdenOne AI" className="w-full h-auto" />
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
          {mainNav.map((item) => (
            <Link key={item.href} href={item.href} aria-label={item.label}>
              <div
                className={`flex items-center justify-center w-full h-10 rounded-lg cursor-pointer transition-colors ${
                  isActive(item.href)
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                }`}
                data-testid={`sidebar-${item.label.toLowerCase()}`}
              >
                <item.icon className="w-5 h-5" />
              </div>
            </Link>
          ))}
          <div className="border-t border-sidebar-border my-2" />
          {toolsNav.map((item) => (
            <Link key={item.href} href={item.href} aria-label={item.label}>
              <div
                className={`flex items-center justify-center w-full h-9 rounded-lg cursor-pointer transition-colors ${
                  isActive(item.href)
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                }`}
                data-testid={`sidebar-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <item.icon className="w-4 h-4" />
              </div>
            </Link>
          ))}
        </nav>

        <div className="p-2 border-t border-sidebar-border">
          <button
            onClick={() => setCollapsed(false)}
            className="w-full h-9 rounded-lg flex items-center justify-center text-sidebar-foreground/50 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors"
            aria-label="Expand sidebar"
            data-testid="button-expand-sidebar"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      className="hidden lg:flex flex-col w-72 border-r bg-sidebar text-sidebar-foreground flex-shrink-0 h-full"
      data-testid="desktop-sidebar"
    >
      <div className="p-5 border-b border-sidebar-border">
        <div className="flex items-center justify-between">
          <Link href="/dashboard">
            <div className="flex items-center gap-2.5 cursor-pointer">
              <div className="w-12 h-12 rounded-lg bg-white flex items-center justify-center p-1">
                <img src={logoPath} alt="GadsdenOne AI" className="w-full h-auto" />
              </div>
              <div>
                <span className="font-bold text-base tracking-tight block whitespace-nowrap" data-testid="text-sidebar-title">
                  GadsdenOne AI
                </span>
                <span className="text-xs text-sidebar-foreground/60">Civic Intelligence</span>
              </div>
            </div>
          </Link>
          <button
            onClick={() => setCollapsed(true)}
            className="w-7 h-7 rounded-md flex items-center justify-center text-sidebar-foreground/50 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors"
            aria-label="Collapse sidebar"
            data-testid="button-collapse-sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-3 pt-3 pb-1">
        <div className="flex items-center gap-2 bg-sidebar-accent/60 rounded-lg px-3 h-9">
          <Search className="w-4 h-4 text-sidebar-foreground/50 flex-shrink-0" />
          <input
            type="text"
            value={sidebarSearch}
            onChange={(e) => setSidebarSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSidebarSearch(); }}
            placeholder="Quick search..."
            className="flex-1 bg-transparent text-xs outline-none text-sidebar-foreground placeholder:text-sidebar-foreground/40"
            data-testid="input-sidebar-search"
            aria-label="Quick search"
          />
          <button
            onClick={handleSidebarSearch}
            className="text-sidebar-foreground/50 hover:text-sidebar-foreground transition-colors"
            aria-label="Submit sidebar search"
            data-testid="button-sidebar-search"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-5">
        <div className="space-y-1">
          {mainNav.map((item) => (
            <Link key={item.href} href={item.href}>
              <div
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                  isActive(item.href)
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                }`}
                data-testid={`sidebar-${item.label.toLowerCase()}`}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {item.label}
              </div>
            </Link>
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-wider mb-2">
            Civic Tools
          </p>
          {toolsNav.map((item) => (
            <Link key={item.href} href={item.href}>
              <div
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${
                  isActive(item.href)
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                }`}
                data-testid={`sidebar-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </div>
            </Link>
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-wider mb-2">
            Account
          </p>
          {accountNav.map((item) => (
            <Link key={item.href} href={item.href}>
              <div
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${
                  isActive(item.href)
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                }`}
                data-testid={`sidebar-${item.label.toLowerCase()}`}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </div>
            </Link>
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-3 text-xs font-semibold text-sidebar-foreground/40 uppercase tracking-wider mb-2">
            <Users className="w-3.5 h-3.5 inline mr-1" />
            Commissioners
          </p>
          {commissioners.map((c) => (
            <div
              key={c.name}
              className="px-3 py-1.5 text-xs text-sidebar-foreground/60"
              data-testid={`sidebar-commissioner-${c.name.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <span className="font-medium text-sidebar-foreground/80">{c.name}</span>
              <span className="ml-1 text-sidebar-foreground/40">{c.district}</span>
            </div>
          ))}
        </div>
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <p className="text-xs text-sidebar-foreground/40 text-center">
          Nonpartisan civic platform
        </p>
      </div>
    </aside>
  );
}
