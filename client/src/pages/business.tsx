import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ExternalLink,
  Brain,
  Zap,
  TrendingUp,
  Shield,
  BarChart3,
  Bot,
  Rocket,
  ArrowRight,
  Building2,
  Globe,
  Sparkles,
} from "lucide-react";

const features = [
  {
    icon: Brain,
    title: "Intelligent Automation",
    description:
      "Streamline operations with AI-driven workflows that learn and adapt to your business processes.",
  },
  {
    icon: BarChart3,
    title: "Data-Driven Insights",
    description:
      "Transform raw data into actionable intelligence with advanced analytics and predictive modeling.",
  },
  {
    icon: Bot,
    title: "Custom AI Agents",
    description:
      "Deploy purpose-built AI agents that handle complex tasks, from customer service to strategic planning.",
  },
  {
    icon: Shield,
    title: "Enterprise Security",
    description:
      "Built with enterprise-grade security and compliance standards to protect your sensitive data.",
  },
  {
    icon: TrendingUp,
    title: "Scalable Growth",
    description:
      "Solutions that grow with your business, from startup to enterprise, without missing a beat.",
  },
  {
    icon: Zap,
    title: "Rapid Deployment",
    description:
      "Get up and running fast with pre-built integrations and intuitive configuration tools.",
  },
];

const useCases = [
  "Small Business Operations & Workflow Automation",
  "Government & Public Sector Efficiency",
  "Healthcare Data Management & Compliance",
  "Financial Services & Risk Analysis",
  "Retail & E-Commerce Optimization",
  "Construction & Project Management",
];

export default function Business() {
  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-primary/5 via-chart-4/5 to-chart-2/5 dark:from-primary/10 dark:via-chart-4/10 dark:to-chart-2/10 p-6 md:p-8" data-testid="card-ovai-hero">
          <div className="relative z-10 space-y-4">
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="bg-chart-4/10 text-chart-4 border-chart-4/20" data-testid="badge-ai-powered">
                <Sparkles className="w-3 h-3 mr-1" />
                AI-Powered
              </Badge>
              <Badge variant="secondary" className="bg-chart-2/10 text-chart-2 border-chart-2/20" data-testid="badge-partner">
                Recommended Partner
              </Badge>
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight" data-testid="text-ovai-title">
                OVAI Platform
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground font-medium">
                AI-Powered Business Solutions for Modern Enterprises
              </p>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
              OVAI Consulting delivers cutting-edge artificial intelligence solutions that empower
              businesses to automate operations, unlock data insights, and accelerate growth.
              Whether you're a Gadsden County startup or an established enterprise, OVAI provides
              the AI tools you need to compete and thrive.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                size="lg"
                className="gap-2"
                data-testid="button-visit-ovai"
                onClick={() => window.open("https://www.ovaiconsulting.com/", "_blank")}
              >
                <Globe className="w-4 h-4" />
                Visit OVAI Platform
                <ExternalLink className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="gap-2"
                data-testid="button-learn-more"
                onClick={() => window.open("https://www.ovaiconsulting.com/", "_blank")}
              >
                Learn More
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </Card>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold flex items-center gap-2" data-testid="text-features-heading">
            <Rocket className="w-5 h-5 text-chart-4" />
            Platform Capabilities
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {features.map((feature, i) => (
              <Card key={i} className="p-4 hover:shadow-md transition-shadow" data-testid={`card-feature-${i}`}>
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-lg bg-chart-4/10 dark:bg-chart-4/15 flex items-center justify-center">
                    <feature.icon className="w-4 h-4 text-chart-4" />
                  </div>
                  <h3 className="font-semibold text-sm">{feature.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <Card className="p-5 space-y-3" data-testid="card-use-cases">
          <h2 className="text-lg font-semibold flex items-center gap-2" data-testid="text-use-cases-heading">
            <Building2 className="w-5 h-5 text-chart-2" />
            Industries & Use Cases
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {useCases.map((useCase, i) => (
              <div key={i} className="flex items-center gap-2 p-2 rounded-md bg-muted/50" data-testid={`text-use-case-${i}`}>
                <div className="w-1.5 h-1.5 rounded-full bg-chart-4 flex-shrink-0" />
                <span className="text-sm text-muted-foreground">{useCase}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 bg-primary/5 dark:bg-primary/10 border-primary/20" data-testid="card-cta">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-semibold text-sm">Ready to transform your business with AI?</h3>
              <p className="text-xs text-muted-foreground">
                Visit OVAI Consulting to explore solutions tailored to your needs.
              </p>
            </div>
            <Button
              className="gap-2 flex-shrink-0"
              data-testid="button-get-started"
              onClick={() => window.open("https://www.ovaiconsulting.com/", "_blank")}
            >
              Get Started
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
