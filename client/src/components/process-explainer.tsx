import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";

const stages = [
  {
    id: "proposal",
    label: "Proposal",
    description: "A commissioner, department head, or citizen petition introduces a new item for consideration.",
  },
  {
    id: "committee",
    label: "Committee Review",
    description: "Relevant board or committee reviews the item, gathers data, and makes recommendations.",
  },
  {
    id: "public_hearing",
    label: "Public Hearing",
    description: "Citizens can attend and speak for or against the item. Written comments are also accepted.",
  },
  {
    id: "vote",
    label: "Commission Vote",
    description: "The Board of County Commissioners votes. Majority (3 of 5) required to pass most items.",
  },
  {
    id: "implementation",
    label: "Implementation",
    description: "Approved items are enacted. Ordinances take effect after publication. Contracts are executed.",
  },
];

export function ProcessTimeline({ currentStage }: { currentStage: string }) {
  const currentIndex = stages.findIndex((s) => s.id === currentStage);

  return (
    <div className="flex items-center gap-0.5 overflow-x-auto py-1" data-testid="process-timeline">
      {stages.map((stage, index) => {
        const isPast = index < currentIndex;
        const isCurrent = index === currentIndex;

        return (
          <div key={stage.id} className="flex items-center flex-shrink-0">
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  isPast
                    ? "bg-chart-2 text-white"
                    : isCurrent
                      ? "bg-chart-1 text-white ring-2 ring-chart-1/30"
                      : "bg-muted text-muted-foreground"
                }`}
              >
                {isPast ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Circle className="w-3 h-3" />
                )}
              </div>
              <span
                className={`text-[9px] text-center leading-tight max-w-[60px] ${
                  isCurrent ? "font-bold text-chart-1" : isPast ? "text-chart-2" : "text-muted-foreground"
                }`}
              >
                {stage.label}
              </span>
            </div>
            {index < stages.length - 1 && (
              <div
                className={`w-4 h-px mx-0.5 mt-[-12px] ${
                  isPast ? "bg-chart-2" : "bg-muted"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ProcessExplainerFull() {
  return (
    <Card className="p-5 space-y-4" data-testid="card-process-explainer">
      <div className="space-y-1">
        <h2 className="font-semibold text-sm">How Decisions Move Through Government</h2>
        <p className="text-xs text-muted-foreground">
          Every county decision follows a transparent process. Here's how it works in Gadsden County.
        </p>
      </div>
      <div className="space-y-3">
        {stages.map((stage, index) => (
          <div key={stage.id} className="flex gap-3" data-testid={`process-stage-${stage.id}`}>
            <div className="flex flex-col items-center">
              <div className="w-7 h-7 rounded-full bg-chart-1/10 dark:bg-chart-1/15 flex items-center justify-center text-chart-1 text-xs font-bold flex-shrink-0">
                {index + 1}
              </div>
              {index < stages.length - 1 && (
                <div className="w-px h-full bg-border min-h-[20px]" />
              )}
            </div>
            <div className="pb-3">
              <p className="text-sm font-medium">{stage.label}</p>
              <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                {stage.description}
              </p>
            </div>
          </div>
        ))}
      </div>
      <div className="bg-muted/50 rounded-md p-3">
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          Your voice matters most during the <span className="font-semibold text-chart-1">Public Hearing</span> stage.
          Submit written comments before the deadline, or attend in person to speak directly to commissioners.
          All meetings are open to the public per Florida's Sunshine Law.
        </p>
      </div>
    </Card>
  );
}
