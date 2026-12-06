import { useState, useEffect } from "react";
import { MarkdownText } from "@/components/markdown-text";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Bell, Plus, X, Loader2, Zap, Trash2, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const PRESET_TOPICS = [
  "road improvements",
  "property taxes",
  "zoning changes",
  "water infrastructure",
  "school funding",
  "broadband internet",
  "public safety",
  "business permits",
];

const STORAGE_KEY = "civic_watchlist_topics";

const topicColors: Record<number, string> = {
  0: "bg-chart-1/10 text-chart-1 dark:bg-chart-1/15",
  1: "bg-chart-2/10 text-chart-2 dark:bg-chart-2/15",
  2: "bg-chart-3/10 text-chart-3 dark:bg-chart-3/15",
  3: "bg-chart-4/10 text-chart-4 dark:bg-chart-4/15",
  4: "bg-chart-5/10 text-chart-5 dark:bg-chart-5/15",
  5: "bg-chart-1/10 text-chart-1 dark:bg-chart-1/15",
  6: "bg-chart-2/10 text-chart-2 dark:bg-chart-2/15",
  7: "bg-chart-3/10 text-chart-3 dark:bg-chart-3/15",
};

export default function Alerts() {
  const { toast } = useToast();
  const [topics, setTopics] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState("");

  // Load topics from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setTopics(JSON.parse(stored));
      } catch {
        // Ignore invalid JSON
      }
    }
  }, []);

  // Save topics to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(topics));
  }, [topics]);

  const handleAddTopic = () => {
    const trimmedValue = inputValue.trim();
    if (!trimmedValue) return;

    if (topics.some((t) => t.toLowerCase() === trimmedValue.toLowerCase())) {
      toast({ title: "Topic already in your watchlist" });
      return;
    }

    setTopics([...topics, trimmedValue]);
    setInputValue("");
  };

  const handleAddPreset = (preset: string) => {
    if (topics.some((t) => t.toLowerCase() === preset.toLowerCase())) {
      toast({ title: "Topic already in your watchlist" });
      return;
    }
    setTopics([...topics, preset]);
  };

  const handleRemoveTopic = (index: number) => {
    setTopics(topics.filter((_, i) => i !== index));
  };

  const handleCheckAlerts = async () => {
    if (topics.length === 0) {
      toast({ title: "Add at least one topic to check for alerts" });
      return;
    }

    setLoading(true);
    setResult("");

    try {
      const response = await fetch("/api/alerts/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topics }),
      });

      if (!response.ok) throw new Error("Failed to fetch alerts");

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No reader");

      const decoder = new TextDecoder();
      let fullText = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.content) {
              fullText += event.content;
              setResult(fullText);
            }
          } catch {}
        }
      }
    } catch {
      setResult("Sorry, couldn't check for alerts. Please try again.");
      toast({ title: "Error checking alerts", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        {/* Header */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Bell className="w-6 h-6 text-chart-1" />
            <h1 className="text-2xl font-bold" data-testid="text-alerts-title">
              Smart Alerts & Watchlists
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Set topics you care about and get AI-powered alerts when county activity matches your interests.
          </p>
        </div>

        {/* Add Topic Section */}
        <Card className="p-4 space-y-4" data-testid="card-add-topic">
          <div className="space-y-1">
            <h2 className="font-semibold text-sm">Add a Topic to Watch</h2>
            <p className="text-sm text-muted-foreground">
              Enter a topic or select from suggestions below
            </p>
          </div>

          <div className="flex gap-2 flex-wrap">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleAddTopic();
                }
              }}
              placeholder="e.g., 'water rate increases', 'library expansion'"
              data-testid="input-topic"
              className="flex-1 min-w-[200px]"
            />
            <Button
              onClick={handleAddTopic}
              disabled={!inputValue.trim()}
              data-testid="button-add-topic"
            >
              <Plus className="w-4 h-4 mr-1" />
              Add
            </Button>
          </div>

          {/* Preset Suggestions */}
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Popular topics:</p>
            <div className="flex flex-wrap gap-2">
              {PRESET_TOPICS.map((preset) => (
                <button
                  key={preset}
                  onClick={() => handleAddPreset(preset)}
                  className="text-xs px-3 py-1.5 rounded-full bg-muted hover-elevate transition-colors"
                  data-testid={`button-preset-${preset.replace(/\s+/g, "-")}`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </Card>

        {/* Current Watchlist */}
        {topics.length > 0 && (
          <Card className="p-4 space-y-3" data-testid="card-watchlist">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-sm">Your Watchlist ({topics.length})</h2>
              {topics.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setTopics([])}
                  data-testid="button-clear-all"
                >
                  <Trash2 className="w-3 h-3 mr-1" />
                  Clear All
                </Button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {topics.map((topic, index) => (
                <Badge
                  key={index}
                  className={`${topicColors[index % 8]} cursor-default`}
                  data-testid={`badge-topic-${index}`}
                >
                  {topic}
                  <button
                    onClick={() => handleRemoveTopic(index)}
                    className="ml-1 hover:opacity-70"
                    data-testid={`button-remove-topic-${index}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              ))}
            </div>

            <Button
              onClick={handleCheckAlerts}
              disabled={loading || topics.length === 0}
              className="w-full"
              data-testid="button-check-alerts"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Zap className="w-4 h-4 mr-2" />
              )}
              {loading ? "Checking for Alerts..." : "Check for Alerts"}
            </Button>
          </Card>
        )}

        {/* Results Section */}
        {result && (
          <Card className="p-4 space-y-3 hover-elevate" data-testid="card-alerts-result">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-chart-3" />
              <h3 className="font-semibold text-sm">Matching Alerts</h3>
            </div>
            <div className="bg-muted/30 rounded-md p-4">
              <MarkdownText className="text-sm leading-relaxed text-foreground/90">
                {result}
              </MarkdownText>
            </div>
          </Card>
        )}

        {/* Empty State */}
        {topics.length === 0 && !result && (
          <Card className="p-8 text-center" data-testid="card-empty-state">
            <Bell className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-50" />
            <p className="text-sm text-muted-foreground">
              Add topics to your watchlist to get started with smart alerts
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
