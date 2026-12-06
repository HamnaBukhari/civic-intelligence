import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { Menu, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import logoPath from "@assets/gadsdenone-logo.png";

function PublicHeader() {
  const { user } = useAuth();
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: "Home", href: "/" },
    { label: "Transparency", href: "/transparency" },
    { label: "About", href: "/about" },
    { label: "Privacy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="max-w-6xl mx-auto flex h-14 items-center justify-between px-4">
        <Link href="/" data-testid="link-public-home">
          <div className="flex items-center cursor-pointer bg-white dark:bg-white rounded-md px-2 py-1">
            <img src={logoPath} alt="GadsdenOne AI" className="h-12 w-auto" data-testid="img-logo-header" />
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href}>
              <span
                className={`text-sm cursor-pointer transition-colors hover:text-primary ${
                  location === link.href ? "text-primary font-medium" : "text-muted-foreground"
                }`}
                data-testid={`nav-public-${link.label.toLowerCase()}`}
              >
                {link.label}
              </span>
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          {user ? (
            <Link href="/dashboard">
              <Button size="sm" data-testid="button-go-dashboard">Go to Dashboard</Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm" data-testid="button-public-login">Sign In</Button>
              </Link>
              <Link href="/signup">
                <Button size="sm" data-testid="button-public-signup">Get Started</Button>
              </Link>
            </>
          )}
        </div>

        <button
          className="md:hidden p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg active:bg-muted"
          onClick={() => setMobileOpen(!mobileOpen)}
          data-testid="button-mobile-menu"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t bg-background px-4 py-3 space-y-1">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href}>
              <div
                className={`block text-base px-3 py-3 rounded-lg cursor-pointer min-h-[48px] flex items-center ${
                  location === link.href ? "text-primary font-medium bg-primary/5" : "text-muted-foreground active:bg-muted"
                }`}
                onClick={() => setMobileOpen(false)}
              >
                {link.label}
              </div>
            </Link>
          ))}
          <div className="pt-3 flex flex-col gap-2">
            {user ? (
              <Link href="/dashboard">
                <Button className="w-full h-12 text-base" onClick={() => setMobileOpen(false)}>Go to Dashboard</Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" className="w-full h-12 text-base" onClick={() => setMobileOpen(false)}>Sign In</Button>
                </Link>
                <Link href="/signup">
                  <Button className="w-full h-12 text-base" onClick={() => setMobileOpen(false)}>Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="border-t bg-muted/30">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="inline-flex items-center bg-white dark:bg-white rounded-md px-2 py-1">
              <img src={logoPath} alt="GadsdenOne AI" className="h-20 w-auto" data-testid="img-logo-footer" />
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-footer-tagline">
              OVAI Consulting is a veteran-led technology firm that builds AI-powered tools to help everyday people understand and engage with their local government. We believe civic participation should be simple, accessible, and informed.
            </p>
            <p className="text-xs text-muted-foreground font-medium">
              info@ovaiconsulting.com
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold">Company</h4>
            <div className="space-y-2">
              <Link href="/about"><span className="block text-xs text-muted-foreground hover:text-primary cursor-pointer" data-testid="link-footer-about">About OVAI</span></Link>
              <Link href="/privacy"><span className="block text-xs text-muted-foreground hover:text-primary cursor-pointer" data-testid="link-footer-privacy">Privacy Policy</span></Link>
              <Link href="/terms"><span className="block text-xs text-muted-foreground hover:text-primary cursor-pointer" data-testid="link-footer-terms">Terms of Service</span></Link>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold">What You Get</h4>
            <div className="space-y-2">
              <span className="block text-xs text-muted-foreground" data-testid="text-footer-feature-research">AI Research Engine — Ask questions about county government in plain English</span>
              <span className="block text-xs text-muted-foreground" data-testid="text-footer-feature-alerts">Smart Alerts — Get notified when the county acts on topics you care about</span>
              <span className="block text-xs text-muted-foreground" data-testid="text-footer-feature-bidmatch">Bid Match Pro — Find government contracts that fit your business</span>
              <span className="block text-xs text-muted-foreground" data-testid="text-footer-feature-grants">Grant Writer — Generate grant application drafts in minutes</span>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-semibold">Who It's For</h4>
            <div className="space-y-2">
              <span className="block text-xs text-muted-foreground" data-testid="text-footer-audience-residents">Residents who want to stay informed about county decisions</span>
              <span className="block text-xs text-muted-foreground" data-testid="text-footer-audience-business">Small business owners looking for county contracts and grants</span>
              <span className="block text-xs text-muted-foreground" data-testid="text-footer-audience-advocates">Community advocates preparing public comments or attending meetings</span>
              <span className="block text-xs text-muted-foreground" data-testid="text-footer-audience-newcomers">Anyone new to Gadsden County who wants to understand how things work</span>
            </div>
          </div>
        </div>

        <div className="border-t mt-8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground" data-testid="text-footer-copyright">
            &copy; {new Date().getFullYear()} OVAI Consulting. All rights reserved. Proudly serving Gadsden County, Florida.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/privacy"><span className="text-xs text-muted-foreground hover:text-primary cursor-pointer">Privacy</span></Link>
            <span className="text-muted-foreground">|</span>
            <Link href="/terms"><span className="text-xs text-muted-foreground hover:text-primary cursor-pointer">Terms</span></Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
