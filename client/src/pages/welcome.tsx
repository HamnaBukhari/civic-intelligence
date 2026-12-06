import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Landmark, ArrowRight, Search, Bell, FileText, CalendarDays, Shield } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

export default function Welcome() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const displayName = user?.firstName || "there";

  const features = [
    { icon: Search, label: "AI Research Engine" },
    { icon: Bell, label: "Smart Civic Alerts" },
    { icon: FileText, label: "Civic Tools & Templates" },
    { icon: CalendarDays, label: "Meeting Calendar" },
    { icon: Shield, label: "Property Impact Tracker" },
  ];

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardContent className="pt-8 pb-8 text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-primary flex items-center justify-center">
            <Landmark className="w-8 h-8 text-primary-foreground" />
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight" data-testid="text-welcome-heading">
              Welcome, {displayName}!
            </h1>
            <p className="text-muted-foreground text-sm max-w-sm mx-auto">
              Your GadsdenOne AI account is ready. Here's what you can do:
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 text-left">
            {features.map((f) => (
              <div
                key={f.label}
                className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
                data-testid={`feature-${f.label.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <f.icon className="w-4 h-4 text-primary" />
                </div>
                <span className="text-sm font-medium">{f.label}</span>
              </div>
            ))}
          </div>

          <Button
            size="lg"
            className="w-full"
            onClick={() => setLocation("/feed")}
            data-testid="button-go-to-feed"
          >
            Go to Community Feed
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
