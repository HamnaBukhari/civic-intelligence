import { useState } from "react";
import { MarkdownText } from "@/components/markdown-text";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MapPin, Home, Search, Loader2, Building, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Property() {
  const { toast } = useToast();
  const [address, setAddress] = useState("");
  const [concerns, setConcerns] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  const exampleAddresses = [
    "123 Main St, Quincy, FL",
    "Highway 90 near Midway",
    "Havana area",
  ];

  const handleAnalyzeImpact = async () => {
    if (!address.trim()) {
      toast({ title: "Please enter an address", variant: "destructive" });
      return;
    }

    setLoading(true);
    setResult("");

    try {
      const response = await fetch("/api/property-impact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: address.trim(),
          concerns: concerns.trim() || undefined,
        }),
      });

      if (!response.ok) throw new Error("Failed");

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
      setResult("Sorry, couldn't analyze the property impact. Please try again.");
      toast({
        title: "Error",
        description: "Failed to analyze property impact",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleExampleClick = (example: string) => {
    setAddress(example);
  };

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold" data-testid="text-property-title">
            Property Impact Tracker
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter your address to see how county decisions, zoning changes, and infrastructure projects may affect your property.
          </p>
        </div>

        <Card className="p-6 space-y-4 hover-elevate" data-testid="card-property-input">
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-medium flex items-center gap-2">
                <Home className="w-4 h-4" />
                Address
              </label>
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter your property address"
                data-testid="input-address"
                disabled={loading}
              />
              <p className="text-xs text-muted-foreground">
                Example addresses: {exampleAddresses.map((addr, idx) => (
                  <span key={addr}>
                    <button
                      onClick={() => handleExampleClick(addr)}
                      className="text-primary hover:underline cursor-pointer"
                      data-testid={`button-example-${idx}`}
                      disabled={loading}
                    >
                      {addr}
                    </button>
                    {idx < exampleAddresses.length - 1 && ", "}
                  </span>
                ))}
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                Specific Concerns (Optional)
              </label>
              <Textarea
                value={concerns}
                onChange={(e) => setConcerns(e.target.value)}
                placeholder="e.g., Impact on property value, zoning changes, traffic patterns, water management..."
                rows={3}
                data-testid="textarea-concerns"
                disabled={loading}
              />
            </div>

            <Button
              onClick={handleAnalyzeImpact}
              disabled={loading || !address.trim()}
              className="w-full"
              data-testid="button-analyze-impact"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Search className="w-4 h-4 mr-2" />
              )}
              {loading ? "Analyzing Impact..." : "Analyze Impact"}
            </Button>
          </div>
        </Card>

        {result && (
          <Card className="p-6 space-y-3 hover-elevate" data-testid="card-property-result">
            <div className="flex items-center gap-2">
              <Building className="w-5 h-5 text-primary" />
              <h3 className="font-semibold">Property Impact Analysis</h3>
            </div>
            <div className="bg-muted/30 rounded-md p-4">
              <MarkdownText className="text-sm leading-relaxed">
                {result}
              </MarkdownText>
            </div>
          </Card>
        )}

        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="text-center space-y-2">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
              <p className="text-sm text-muted-foreground">
                Analyzing property impact...
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
