import { useState, useRef, useEffect } from "react";
import { MarkdownText } from "@/components/markdown-text";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Search,
  Send,
  Lightbulb,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { Link } from "wouter";

const suggestedQuestions = [
  "Why are my property taxes increasing?",
  "What projects are planned near Quincy?",
  "How much is the county spending on roads?",
  "What contracts were approved last month?",
  "What is the county's total annual budget?",
  "How can I attend a county commission meeting?",
];

interface ResearchResult {
  question: string;
  answer: string;
  loading: boolean;
}

export default function Research() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ResearchResult[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);

  const handleSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) return;

    const newResult: ResearchResult = {
      question: searchQuery,
      answer: "",
      loading: true,
    };

    setResults((prev) => [...prev, newResult]);
    setQuery("");

    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery }),
      });

      if (!response.ok) throw new Error("Research failed");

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
              setResults((prev) =>
                prev.map((r, i) =>
                  i === prev.length - 1 ? { ...r, answer: fullText } : r
                )
              );
            }
          } catch {}
        }
      }

      setResults((prev) =>
        prev.map((r, i) =>
          i === prev.length - 1 ? { ...r, loading: false } : r
        )
      );
    } catch {
      setResults((prev) =>
        prev.map((r, i) =>
          i === prev.length - 1
            ? {
                ...r,
                answer:
                  "Sorry, I couldn't process that request right now. Please try again.",
                loading: false,
              }
            : r
        )
      );
    }
  };

  useEffect(() => {
    if (resultsRef.current) {
      resultsRef.current.scrollTop = resultsRef.current.scrollHeight;
    }
  }, [results]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSearch(query);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto pb-24" ref={resultsRef} data-scroll-container>
        <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
          {results.length === 0 && (
            <div className="space-y-6 pt-4">
              <div className="text-center space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                  <Search className="w-8 h-8 text-primary" />
                </div>
                <h1 className="text-2xl font-bold" data-testid="text-research-title">
                  Ask Anything
                </h1>
                <p className="text-base text-muted-foreground max-w-md mx-auto">
                  Ask about Gadsden County government in plain English.
                </p>
              </div>
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground flex items-center gap-2 px-1">
                  <Lightbulb className="w-4 h-4" />
                  Try asking:
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {suggestedQuestions.map((q) => (
                    <button
                      key={q}
                      onClick={() => handleSearch(q)}
                      className="text-left p-4 rounded-xl bg-muted/50 hover:bg-muted transition-colors text-sm min-h-[48px] flex items-center"
                      data-testid={`card-suggestion-${q.slice(0, 20).replace(/\s/g, "-")}`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {results.map((result, index) => (
            <div key={index} className="space-y-3">
              <div className="flex justify-end">
                <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-md px-4 py-3 max-w-[85%]">
                  <p className="text-sm">{result.question}</p>
                </div>
              </div>
              <Card className="p-5 rounded-2xl" data-testid={`card-result-${index}`}>
                {result.loading && !result.answer ? (
                  <div className="space-y-3">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-5/6" />
                  </div>
                ) : (
                  <div>
                    <MarkdownText className="text-sm leading-relaxed">
                      {result.answer}
                    </MarkdownText>
                    {result.loading && (
                      <Loader2 className="w-4 h-4 animate-spin text-muted-foreground mt-3" />
                    )}
                  </div>
                )}
              </Card>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t p-4 pb-24 bg-background safe-area-bottom">
        <div className="max-w-lg mx-auto">
          <div className="flex gap-2">
            <Textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about Gadsden County..."
              className="resize-none min-h-[48px] max-h-32 text-base rounded-xl"
              rows={1}
              data-testid="input-research-query"
            />
            <Button
              onClick={() => handleSearch(query)}
              disabled={!query.trim()}
              className="h-12 w-12 rounded-xl"
              data-testid="button-send-research"
            >
              <Send className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
