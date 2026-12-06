import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Shield,
  Lock,
  Users,
  Zap,
} from "lucide-react";

const securityFeatures = [
  "End-to-end encryption",
  "Zero-trust access",
  "Compliance: GDPR, HIPAA, SOC2",
  "Continuous monitoring and testing",
  "AI governance and ethics board",
  "Security roadmaps for regulated environments",
];

export default function About() {
  return (
    <div className="overflow-y-auto">
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-chart-2/5" />
        <div className="max-w-4xl mx-auto px-4 py-16 md:py-24 relative text-center space-y-4">
          <Badge variant="outline" className="text-xs gap-1">
            <Shield className="w-3 h-3" />
            Veteran-Led &middot; AI + Security &middot; People-First
          </Badge>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight" data-testid="text-about-title">
            Helping Gadsden County Work For You
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Discover the story behind the vision — where experience meets innovation to turn
            possibilities into progress.
          </p>
        </div>
      </section>

      <section className="py-12 md:py-16 border-t">
        <div className="max-w-4xl mx-auto px-4 space-y-8">
          <div className="text-center space-y-3">
            <h2 className="text-2xl font-bold tracking-tight" data-testid="text-meet-ovai">Meet OVAI — Built for What's Next</h2>
            <p className="text-sm text-muted-foreground">Led by Vision. Rooted in Service. Powered by AI.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-6 text-center">
              <p className="text-3xl font-bold text-primary">20+</p>
              <p className="text-sm font-medium mt-1">Years of Leadership</p>
              <p className="text-xs text-muted-foreground mt-1">Defense &middot; Federal &middot; Tech</p>
            </Card>
            <Card className="p-6 text-center">
              <p className="text-3xl font-bold text-primary">100%</p>
              <p className="text-sm font-medium mt-1">Veteran-Led</p>
              <p className="text-xs text-muted-foreground mt-1">Service-grounded leadership</p>
            </Card>
            <Card className="p-6 text-center">
              <p className="text-3xl font-bold text-primary">24/7</p>
              <p className="text-sm font-medium mt-1">Security Readiness</p>
              <p className="text-xs text-muted-foreground mt-1">Proactive protection and support</p>
            </Card>
          </div>

          <div className="space-y-4">
            <h3 className="text-lg font-semibold">What We Do</h3>
            <p className="text-muted-foreground leading-relaxed">
              OVAI delivers advanced AI and automation solutions with military-grade security. We help small businesses,
              nonprofits, and government agencies streamline operations, protect sensitive data, and unlock new
              levels of performance.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { icon: Lock, title: "Secure by Design", desc: "Secure architecture and deployment roadmaps" },
                { icon: Users, title: "Human-Centered", desc: "Responsible AI strategy and governance" },
                { icon: Zap, title: "Scalable for Impact", desc: "Human-centered change enablement" },
              ].map((d) => (
                <Card key={d.title} className="p-4 flex gap-3 items-start">
                  <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <d.icon className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{d.title}</p>
                    <p className="text-xs text-muted-foreground">{d.desc}</p>
                  </div>
                </Card>
              ))}
            </div>
            <blockquote className="border-l-2 border-primary pl-4 italic text-muted-foreground text-sm">
              "Every solution we craft is measured by the value it creates for real teams — augmenting people, not replacing them."
            </blockquote>
          </div>

        </div>
      </section>

      <section className="py-12 md:py-16 border-t">
        <div className="max-w-4xl mx-auto px-4 space-y-6">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-primary" />
            <h2 className="text-2xl font-bold tracking-tight">Security Enhancements</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {securityFeatures.map((f) => (
              <div key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                <Shield className="w-4 h-4 text-primary flex-shrink-0" />
                {f}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground italic">
            Security roadmaps tailored for regulated environments.
          </p>
        </div>
      </section>
    </div>
  );
}
