import { useState } from "react";
import { MarkdownText } from "@/components/markdown-text";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Mail,
  MessageSquare,
  Copy,
  Check,
  Loader2,
  Send,
  PenTool,
  ArrowLeft,
  X,
  Target,
  Building,
  BarChart3,
  CalendarDays,
  Mic,
  Briefcase,
  GraduationCap,
} from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

function useSSEStream() {
  const parseSSE = async (
    url: string,
    body: object,
    onChunk: (text: string) => void,
    onError: (msg: string) => void
  ) => {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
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
              onChunk(fullText);
            }
          } catch {}
        }
      }
    } catch {
      onError("Sorry, generation failed. Please try again.");
    }
  };
  return { parseSSE };
}

const aiTools = [
  {
    id: "email",
    label: "Write Email",
    icon: Mail,
    color: "bg-blue-100 dark:bg-blue-900/30",
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    id: "comment",
    label: "Public Comment",
    icon: MessageSquare,
    color: "bg-green-100 dark:bg-green-900/30",
    iconColor: "text-green-600 dark:text-green-400",
  },
  {
    id: "grant",
    label: "Grant Writer",
    icon: PenTool,
    color: "bg-purple-100 dark:bg-purple-900/30",
    iconColor: "text-purple-600 dark:text-purple-400",
  },
  {
    id: "bidmatch",
    label: "Bid Match",
    icon: Target,
    color: "bg-orange-100 dark:bg-orange-900/30",
    iconColor: "text-orange-600 dark:text-orange-400",
    href: "/resources",
  },
  {
    id: "property",
    label: "Property Impact",
    icon: Building,
    color: "bg-teal-100 dark:bg-teal-900/30",
    iconColor: "text-teal-600 dark:text-teal-400",
    href: "/property",
  },
  {
    id: "polls",
    label: "Community Polls",
    icon: BarChart3,
    color: "bg-indigo-100 dark:bg-indigo-900/30",
    iconColor: "text-indigo-600 dark:text-indigo-400",
    href: "/polls",
  },
  {
    id: "learn",
    label: "Learn AI Skills",
    icon: GraduationCap,
    color: "bg-emerald-100 dark:bg-emerald-900/30",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    href: "/learn",
  },
  {
    id: "job-prep",
    label: "Job Prep Coach",
    icon: Briefcase,
    color: "bg-amber-100 dark:bg-amber-900/30",
    iconColor: "text-amber-600 dark:text-amber-400",
    href: "/job-prep",
  },
  {
    id: "meeting-notes",
    label: "Meeting Notes",
    icon: Mic,
    color: "bg-rose-100 dark:bg-rose-900/30",
    iconColor: "text-rose-600 dark:text-rose-400",
    href: "/meeting-notes",
  },
  {
    id: "calendar",
    label: "Civic Calendar",
    icon: CalendarDays,
    color: "bg-sky-100 dark:bg-sky-900/30",
    iconColor: "text-sky-600 dark:text-sky-400",
    href: "/calendar",
  },
];

function EmailTool({ onBack }: { onBack: () => void }) {
  const { toast } = useToast();
  const { parseSSE } = useSSEStream();
  const [topic, setTopic] = useState("");
  const [recipient, setRecipient] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    setResult("");
    await parseSSE(
      "/api/tools/email-template",
      { topic, recipient: recipient || "County Commissioner" },
      (text) => setResult(text),
      (msg) => setResult(msg)
    );
    setLoading(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      toast({ title: "Copied!" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Failed to copy", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-medium text-muted-foreground min-h-[48px]" data-testid="button-back-tools">
        <ArrowLeft className="w-5 h-5" />
        Back to Tools
      </button>
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
          <Mail className="w-6 h-6 text-blue-600 dark:text-blue-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold" data-testid="text-email-title">Write Email</h2>
          <p className="text-sm text-muted-foreground">Generate a professional email to county representatives</p>
        </div>
      </div>
      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Who is this for?</label>
          <Input
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="e.g., County Commissioner"
            className="h-12 text-base"
            data-testid="input-email-recipient"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">What do you want to say?</label>
          <Textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Describe your concern or topic..."
            rows={4}
            className="text-base"
            data-testid="input-email-topic"
          />
        </div>
        <Button onClick={handleGenerate} disabled={loading || !topic.trim()} className="w-full h-14 text-base" data-testid="button-generate-email">
          {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Send className="w-5 h-5 mr-2" />}
          Generate Email
        </Button>
      </div>
      {result && (
        <Card className="p-5 space-y-3" data-testid="card-email-result">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base">Your Email</h3>
            <Button variant="outline" size="sm" onClick={handleCopy} className="h-11 gap-2" data-testid="button-copy-email">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <div className="bg-muted/30 rounded-xl p-4">
            <MarkdownText className="text-sm leading-relaxed">{result}</MarkdownText>
          </div>
        </Card>
      )}
    </div>
  );
}

function CommentTool({ onBack }: { onBack: () => void }) {
  const { toast } = useToast();
  const { parseSSE } = useSSEStream();
  const [topic, setTopic] = useState("");
  const [position, setPosition] = useState("neutral");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    setLoading(true);
    setResult("");
    await parseSSE(
      "/api/tools/public-comment",
      { topic, position },
      (text) => setResult(text),
      (msg) => setResult(msg)
    );
    setLoading(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      toast({ title: "Copied!" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Failed to copy", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-medium text-muted-foreground min-h-[48px]" data-testid="button-back-tools">
        <ArrowLeft className="w-5 h-5" />
        Back to Tools
      </button>
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <MessageSquare className="w-6 h-6 text-green-600 dark:text-green-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold" data-testid="text-comment-title">Public Comment</h2>
          <p className="text-sm text-muted-foreground">Draft a comment for county meetings</p>
        </div>
      </div>
      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">What issue?</label>
          <Textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Describe the issue you want to comment on..."
            rows={4}
            className="text-base"
            data-testid="input-comment-topic"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Your position</label>
          <Select value={position} onValueChange={setPosition}>
            <SelectTrigger className="h-12 text-base" data-testid="select-comment-position">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="support">In Support</SelectItem>
              <SelectItem value="oppose">In Opposition</SelectItem>
              <SelectItem value="neutral">Neutral / Seeking Info</SelectItem>
              <SelectItem value="concerned">Concerned</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={handleGenerate} disabled={loading || !topic.trim()} className="w-full h-14 text-base" data-testid="button-generate-comment">
          {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <MessageSquare className="w-5 h-5 mr-2" />}
          Generate Comment
        </Button>
      </div>
      {result && (
        <Card className="p-5 space-y-3" data-testid="card-comment-result">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base">Your Comment</h3>
            <Button variant="outline" size="sm" onClick={handleCopy} className="h-11 gap-2" data-testid="button-copy-comment">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <div className="bg-muted/30 rounded-xl p-4">
            <MarkdownText className="text-sm leading-relaxed">{result}</MarkdownText>
          </div>
        </Card>
      )}
    </div>
  );
}

function GrantTool({ onBack }: { onBack: () => void }) {
  const { toast } = useToast();
  const { parseSSE } = useSSEStream();
  const [grantName, setGrantName] = useState("");
  const [businessDesc, setBusinessDesc] = useState("");
  const [projectDesc, setProjectDesc] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!businessDesc.trim() || !projectDesc.trim()) return;
    setLoading(true);
    setResult("");
    await parseSSE(
      "/api/tools/grant-writer",
      { grantName: grantName || "General grant", businessDescription: businessDesc, projectDescription: projectDesc },
      (text) => setResult(text),
      (msg) => setResult(msg)
    );
    setLoading(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      toast({ title: "Copied!" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Failed to copy", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="flex items-center gap-2 text-sm font-medium text-muted-foreground min-h-[48px]" data-testid="button-back-tools">
        <ArrowLeft className="w-5 h-5" />
        Back to Tools
      </button>
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
          <PenTool className="w-6 h-6 text-purple-600 dark:text-purple-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold" data-testid="text-grant-title">Grant Writer</h2>
          <p className="text-sm text-muted-foreground">Generate a grant application narrative</p>
        </div>
      </div>
      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Grant Name (optional)</label>
          <Input
            value={grantName}
            onChange={(e) => setGrantName(e.target.value)}
            placeholder="e.g., USDA Rural Business Development Grant"
            className="h-12 text-base"
            data-testid="input-grant-name"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Your Business</label>
          <Textarea
            value={businessDesc}
            onChange={(e) => setBusinessDesc(e.target.value)}
            placeholder="Describe your business..."
            rows={3}
            className="text-base"
            data-testid="input-business-desc"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Project Description</label>
          <Textarea
            value={projectDesc}
            onChange={(e) => setProjectDesc(e.target.value)}
            placeholder="What will the grant fund?"
            rows={3}
            className="text-base"
            data-testid="input-project-desc"
          />
        </div>
        <Button onClick={handleGenerate} disabled={loading || !businessDesc.trim() || !projectDesc.trim()} className="w-full h-14 text-base" data-testid="button-generate-grant">
          {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <PenTool className="w-5 h-5 mr-2" />}
          Generate Grant Narrative
        </Button>
      </div>
      {result && (
        <Card className="p-5 space-y-3" data-testid="card-grant-result">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base">Grant Narrative</h3>
            <Button variant="outline" size="sm" onClick={handleCopy} className="h-11 gap-2" data-testid="button-copy-grant">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <div className="bg-muted/30 rounded-xl p-4">
            <MarkdownText className="text-sm leading-relaxed">{result}</MarkdownText>
          </div>
        </Card>
      )}
    </div>
  );
}

export default function Tools() {
  const [activeTool, setActiveTool] = useState<string | null>(null);

  if (activeTool === "email") return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5">
        <EmailTool onBack={() => setActiveTool(null)} />
      </div>
    </div>
  );

  if (activeTool === "comment") return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5">
        <CommentTool onBack={() => setActiveTool(null)} />
      </div>
    </div>
  );

  if (activeTool === "grant") return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5">
        <GrantTool onBack={() => setActiveTool(null)} />
      </div>
    </div>
  );

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        <div className="space-y-1 px-1">
          <h1 className="text-2xl font-bold" data-testid="text-tools-title">Civic Tools</h1>
          <p className="text-sm text-muted-foreground">AI-powered tools to help you engage with county government</p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {aiTools.map((tool) => {
            const inner = (
              <div
                className="flex flex-col items-center gap-3 p-5 rounded-2xl bg-card border hover:shadow-md transition-all min-h-[120px] justify-center w-full"
                data-testid={`tool-${tool.id}`}
              >
                <div className={`w-14 h-14 rounded-2xl ${tool.color} flex items-center justify-center`}>
                  <tool.icon className={`w-7 h-7 ${tool.iconColor}`} />
                </div>
                <span className="text-sm font-semibold text-center leading-tight">{tool.label}</span>
              </div>
            );

            if ("href" in tool && tool.href) {
              return (
                <Link key={tool.id} href={tool.href}>
                  {inner}
                </Link>
              );
            }

            return (
              <button key={tool.id} onClick={() => setActiveTool(tool.id)}>
                {inner}
              </button>
            );
          })}
        </div>

        <p className="text-center text-sm text-muted-foreground pt-2">
          All content is neutral. We help you communicate, not tell you what to say.
        </p>
      </div>
    </div>
  );
}
