import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MarkdownText } from "@/components/markdown-text";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DollarSign,
  Search,
  ExternalLink,
  Calendar,
  Users,
  Filter,
  ChevronDown,
  ChevronUp,
  HandHelping,
  FileCheck,
  Wifi,
  Clock,
  Globe,
  Target,
  TrendingUp,
  Loader2,
  Sparkles,
  Building,
} from "lucide-react";
import type { Resource } from "@shared/schema";

interface SamOpportunity {
  title: string;
  solicitationNumber: string;
  department: string;
  subTier: string;
  type: string;
  postedDate: string;
  responseDeadline: string;
  naicsCode: string;
  description: string;
  link: string;
  setAside: string;
  placeOfPerformance: string;
}

interface LiveContractsResult {
  opportunities: SamOpportunity[];
  lastUpdated: number;
  source: "sam_gov" | "fallback";
}

interface ScrapedBid {
  rfpNumber: string;
  title: string;
  startDate: string;
  closeDate: string;
  status: string;
  detailUrl: string;
  source: "county_website" | "sam_gov";
}

interface BidsResult {
  bids: ScrapedBid[];
  lastUpdated: number;
  scraperBlocked: boolean;
}

const categoryFilters = [
  { value: "all", label: "All Categories" },
  { value: "grant", label: "Grants" },
  { value: "program", label: "Programs" },
  { value: "vendor", label: "Vendor Opportunities" },
  { value: "contract", label: "Contracts & RFPs" },
  { value: "live_federal", label: "Live Federal Opportunities" },
  { value: "workforce", label: "Workforce" },
  { value: "housing", label: "Housing" },
  { value: "business", label: "Business Support" },
];

function timeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function ResourceCard({ resource }: { resource: Resource }) {
  const [showActions, setShowActions] = useState(false);
  const actions = (resource.actionSteps as string[] | null) || [];
  const isContract = resource.category === "contract";

  return (
    <Card className="p-4 hover-elevate" data-testid={`card-resource-${resource.id}`}>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="space-y-1">
            <h3 className="font-semibold text-sm">{resource.title}</h3>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary" className="text-xs">
                {resource.type}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {resource.category}
              </Badge>
              {isContract && resource.type === "Awarded Contract" && (
                <Badge className="text-xs bg-chart-2/10 text-chart-2 hover:bg-chart-2/15 border-0">
                  <FileCheck className="w-2.5 h-2.5 mr-0.5" />
                  Awarded
                </Badge>
              )}
            </div>
          </div>
          {resource.amount && (
            <div className="text-right flex-shrink-0">
              <p className="text-sm font-bold text-chart-2">{resource.amount}</p>
            </div>
          )}
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {resource.description}
        </p>
        {resource.eligibility && (
          <div className="flex items-start gap-2">
            <Users className="w-3 h-3 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-sm text-muted-foreground">
              <span className="font-medium">Eligibility:</span> {resource.eligibility}
            </p>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          {resource.deadline && (
            <span className="flex items-center gap-1 text-sm text-chart-3">
              <Calendar className="w-3 h-3" />
              {isContract ? resource.deadline : `Deadline: ${resource.deadline}`}
            </span>
          )}
          {resource.tags && resource.tags.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap">
              {resource.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="text-xs bg-muted/50 text-muted-foreground px-1.5 py-0.5 rounded-md"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          {resource.url && (
            <a
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-chart-1 min-h-[48px]"
              data-testid={`link-resource-${resource.id}`}
            >
              <ExternalLink className="w-3 h-3" />
              Learn More
            </a>
          )}

          {actions.length > 0 && (
            <button
              onClick={() => setShowActions(!showActions)}
              className="flex items-center gap-1 text-sm font-medium text-chart-1 hover:underline min-h-[48px]"
              data-testid={`button-actions-resource-${resource.id}`}
            >
              <HandHelping className="w-3 h-3" />
              What You Can Do
              {showActions ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
        </div>

        {showActions && actions.length > 0 && (
          <div className="bg-chart-1/5 dark:bg-chart-1/10 rounded-md p-3 space-y-1.5">
            {actions.map((action, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="text-xs font-bold text-chart-1 mt-0.5 flex-shrink-0">
                  {i + 1}.
                </span>
                <p className="text-sm text-foreground/80 leading-relaxed">
                  {action}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function ScrapedBidCard({ bid }: { bid: ScrapedBid }) {
  return (
    <Card className="p-4 hover-elevate border-chart-2/20" data-testid={`card-bid-${bid.rfpNumber}`}>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="space-y-1 min-w-0 flex-1">
            <h3 className="font-semibold text-sm leading-snug">{bid.title}</h3>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary" className="text-xs">
                {bid.rfpNumber}
              </Badge>
              <Badge variant="outline" className="text-xs border-green-300 text-green-700 dark:text-green-400 gap-1">
                <Wifi className="w-2.5 h-2.5" />
                County Website
              </Badge>
              <Badge className={`text-xs border-0 ${bid.status.toLowerCase() === "open" ? "bg-chart-2/10 text-chart-2" : "bg-muted text-muted-foreground"}`}>
                {bid.status}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4 flex-wrap text-sm text-muted-foreground">
          {bid.startDate && <span>Start: {bid.startDate}</span>}
          {bid.closeDate && (
            <span className="text-chart-3 font-medium flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              Closes: {bid.closeDate}
            </span>
          )}
        </div>
        {bid.detailUrl && (
          <a
            href={bid.detailUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-chart-1 min-h-[48px]"
            data-testid={`link-bid-${bid.rfpNumber}`}
          >
            <ExternalLink className="w-3 h-3" />
            View Details
          </a>
        )}
      </div>
    </Card>
  );
}

function LiveOpportunityCard({ opportunity }: { opportunity: SamOpportunity }) {
  return (
    <Card className="p-4 hover-elevate border-chart-1/20" data-testid={`card-sam-${opportunity.solicitationNumber}`}>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="space-y-1 min-w-0 flex-1">
            <h3 className="font-semibold text-sm leading-snug">{opportunity.title}</h3>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary" className="text-xs">
                {opportunity.type}
              </Badge>
              <Badge className="text-xs bg-chart-2/10 text-chart-2 hover:bg-chart-2/15 border-0">
                <Wifi className="w-2.5 h-2.5 mr-0.5" />
                Live from SAM.gov
              </Badge>
              {opportunity.setAside && (
                <Badge variant="outline" className="text-xs">
                  {opportunity.setAside}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {opportunity.description && (
          <p className="text-xs text-muted-foreground leading-relaxed">
            {opportunity.description}
          </p>
        )}

        <div className="flex items-center gap-4 flex-wrap text-sm text-muted-foreground">
          {opportunity.department && (
            <span className="flex items-center gap-1">
              <Globe className="w-3 h-3" />
              {opportunity.department}
            </span>
          )}
          {opportunity.solicitationNumber && (
            <span>Sol# {opportunity.solicitationNumber}</span>
          )}
          {opportunity.naicsCode && (
            <span>NAICS: {opportunity.naicsCode}</span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-3 text-sm">
            {opportunity.postedDate && (
              <span className="text-muted-foreground">
                Posted: {opportunity.postedDate}
              </span>
            )}
            {opportunity.responseDeadline && (
              <span className="text-chart-3 font-medium flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Due: {opportunity.responseDeadline}
              </span>
            )}
          </div>
          {opportunity.link && (
            <a
              href={opportunity.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-chart-1 min-h-[48px]"
              data-testid={`link-sam-${opportunity.solicitationNumber}`}
            >
              <ExternalLink className="w-3 h-3" />
              View on SAM.gov
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}

interface ContractAward {
  id: number;
  title: string;
  vendor: string;
  amount: string;
  awardDate: string;
  department: string;
  category: string;
  description: string;
  term: string | null;
}

function BidMatchSection() {
  const [businessType, setBusinessType] = useState("");
  const [capabilities, setCapabilities] = useState("");
  const [pastWork, setPastWork] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);

  const handleMatch = async () => {
    if (!businessType.trim()) return;
    setLoading(true);
    setResult("");
    try {
      const response = await fetch("/api/bid-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessType, capabilities, pastWork }),
      });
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
            if (event.content) { fullText += event.content; setResult(fullText); }
          } catch {}
        }
      }
    } catch { setResult("Unable to match bids. Please try again."); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-4" data-testid="card-bid-match">
        <div className="space-y-1">
          <h2 className="font-semibold text-sm flex items-center gap-2">
            <Target className="w-4 h-4 text-chart-2" />
            Bid Match Pro
          </h2>
          <p className="text-xs text-muted-foreground">
            Describe your business and the AI will match you with the best county and federal contract opportunities.
          </p>
        </div>
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Business Type</label>
            <Input value={businessType} onChange={(e) => setBusinessType(e.target.value)} placeholder="e.g., IT services, construction, landscaping, janitorial" data-testid="input-bid-business-type" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Capabilities (optional)</label>
            <Textarea value={capabilities} onChange={(e) => setCapabilities(e.target.value)} placeholder="What services or products do you offer?" rows={2} data-testid="input-bid-capabilities" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Past Government Work (optional)</label>
            <Input value={pastWork} onChange={(e) => setPastWork(e.target.value)} placeholder="e.g., Previous county or state contracts" data-testid="input-bid-past-work" />
          </div>
          <Button onClick={handleMatch} disabled={loading || !businessType.trim()} data-testid="button-bid-match">
            {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Target className="w-4 h-4 mr-2" />}
            Find Matching Bids
          </Button>
        </div>
      </Card>
      {result && (
        <Card className="p-4 space-y-2" data-testid="card-bid-match-result">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Sparkles className="w-4 h-4 text-chart-2" />
            AI Bid Analysis
          </div>
          <div className="bg-muted/30 rounded-md p-3">
            <MarkdownText className="text-xs leading-relaxed">{result}</MarkdownText>
          </div>
        </Card>
      )}
    </div>
  );
}

function CompetitorIntelligence() {
  const { data: awards, isLoading } = useQuery<ContractAward[]>({
    queryKey: ["/api/contract-awards"],
  });

  const totalValue = awards?.reduce((sum, a) => {
    const num = parseFloat(a.amount.replace(/[$,]/g, ""));
    return sum + (isNaN(num) ? 0 : num);
  }, 0) || 0;

  const departmentBreakdown: Record<string, number> = {};
  awards?.forEach(a => {
    const num = parseFloat(a.amount.replace(/[$,]/g, ""));
    departmentBreakdown[a.department] = (departmentBreakdown[a.department] || 0) + (isNaN(num) ? 0 : num);
  });

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="font-semibold text-sm flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-chart-4" />
          Competitor Intelligence
        </h2>
        <p className="text-xs text-muted-foreground">
          See who's winning county contracts, contract values, and which departments are spending.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Card key={i} className="p-4"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-full mt-2" /></Card>)}
        </div>
      ) : awards && awards.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Card className="p-3 text-center" data-testid="stat-total-contracts">
              <p className="text-lg font-bold text-chart-2">${(totalValue / 1000000).toFixed(1)}M</p>
              <p className="text-xs text-muted-foreground">Total Contract Value</p>
            </Card>
            <Card className="p-3 text-center" data-testid="stat-active-vendors">
              <p className="text-lg font-bold text-chart-1">{new Set(awards.map(a => a.vendor)).size}</p>
              <p className="text-xs text-muted-foreground">Active Vendors</p>
            </Card>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Recent Awards</h3>
            {awards.map((award) => (
              <Card key={award.id} className="p-3 hover-elevate" data-testid={`card-award-${award.id}`}>
                <div className="flex justify-between items-start gap-2">
                  <div className="space-y-1 min-w-0">
                    <h4 className="font-medium text-sm">{award.title}</h4>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="text-xs">
                        <Building className="w-2.5 h-2.5 mr-0.5" />
                        {award.vendor}
                      </Badge>
                      <Badge variant="outline" className="text-xs">{award.department}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{award.description}</p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{award.awardDate}</span>
                      {award.term && <span>Term: {award.term}</span>}
                    </div>
                  </div>
                  <p className="text-sm font-bold text-chart-2 flex-shrink-0">{award.amount}</p>
                </div>
              </Card>
            ))}
          </div>
        </>
      ) : (
        <Card className="p-8 text-center">
          <p className="text-sm text-muted-foreground">No contract award data available.</p>
        </Card>
      )}
    </div>
  );
}

export default function Resources() {
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const { data: resources, isLoading } = useQuery<Resource[]>({
    queryKey: ["/api/resources"],
  });

  const { data: liveContracts } = useQuery<LiveContractsResult>({
    queryKey: ["/api/live-contracts"],
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  const { data: scrapedBids } = useQuery<BidsResult>({
    queryKey: ["/api/scraped-bids"],
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  const hasLiveData = liveContracts?.source === "sam_gov" && liveContracts.opportunities.length > 0;
  const hasScrapedBids = scrapedBids && scrapedBids.bids.length > 0;

  const filteredResources = resources?.filter((r) => {
    const matchesSearch =
      !searchTerm ||
      r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory =
      categoryFilter === "all" ||
      categoryFilter === "live_federal" ||
      r.category === categoryFilter;
    return matchesSearch && matchesCategory;
  }) || [];

  const filteredLiveOpps = hasLiveData
    ? liveContracts!.opportunities.filter((o) => {
        if (categoryFilter !== "all" && categoryFilter !== "live_federal") return false;
        if (!searchTerm) return true;
        const term = searchTerm.toLowerCase();
        return (
          o.title.toLowerCase().includes(term) ||
          o.description.toLowerCase().includes(term) ||
          o.department.toLowerCase().includes(term)
        );
      })
    : [];

  const showResources = categoryFilter !== "live_federal";
  const showLive = categoryFilter === "all" || categoryFilter === "live_federal";

  const showBids = categoryFilter === "all" || categoryFilter === "contract";
  const bidCount = showBids && hasScrapedBids ? scrapedBids!.bids.length : 0;
  const liveContractCount = (hasScrapedBids ? scrapedBids!.bids.length : 0) + (hasLiveData ? liveContracts!.opportunities.length : 0);
  const totalCount = (showResources ? filteredResources.length : 0) + (showLive ? filteredLiveOpps.length : 0) + bidCount;

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold" data-testid="text-resources-title">
            Resource & Procurement Engine
          </h1>
          <p className="text-sm text-muted-foreground">
            Discover grants, programs, vendor opportunities, and active contracts in Gadsden County.
            {hasLiveData && " Includes live federal opportunities from SAM.gov."}
          </p>
        </div>

        <Tabs defaultValue="browse">
          <TabsList className="h-auto flex-wrap" data-testid="tabs-resources">
            <TabsTrigger value="browse" className="min-h-[48px]" data-testid="tab-browse">
              <Search className="w-4 h-4 mr-1" />
              Browse
            </TabsTrigger>
            <TabsTrigger value="bid-match" className="min-h-[48px]" data-testid="tab-bid-match">
              <Target className="w-4 h-4 mr-1" />
              Bid Match
            </TabsTrigger>
            <TabsTrigger value="competitor" className="min-h-[48px]" data-testid="tab-competitor">
              <TrendingUp className="w-4 h-4 mr-1" />
              Awards
            </TabsTrigger>
          </TabsList>

          <TabsContent value="bid-match" className="mt-4">
            <BidMatchSection />
          </TabsContent>

          <TabsContent value="competitor" className="mt-4">
            <CompetitorIntelligence />
          </TabsContent>

          <TabsContent value="browse" className="mt-4 space-y-6">

        <div className="flex gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search resources, contracts, grants..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
              data-testid="input-search-resources"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[220px] min-h-[48px]" data-testid="select-category-filter">
              <Filter className="w-4 h-4 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categoryFilters.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                  {f.value === "live_federal" && hasLiveData && ` (${liveContracts!.opportunities.length})`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {hasLiveData && categoryFilter === "all" && (
          <Card className="p-3 border-chart-1/20 bg-chart-1/5 dark:bg-chart-1/10" data-testid="card-live-contracts-banner">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Wifi className="w-3.5 h-3.5 text-chart-2" />
                <Badge variant="secondary" className="text-xs bg-chart-2/10 text-chart-2 border-0">
                  LIVE DATA
                </Badge>
              </div>
              <p className="text-xs text-foreground/70">
                {liveContracts!.opportunities.length} federal opportunities from SAM.gov
              </p>
              <span className="text-xs text-muted-foreground flex items-center gap-0.5 ml-auto">
                <Clock className="w-2.5 h-2.5" />
                Updated {timeAgo(liveContracts!.lastUpdated)}
              </span>
            </div>
          </Card>
        )}

        {liveContractCount > 0 && categoryFilter === "all" && !hasLiveData && (
          <Card className="p-3 border-chart-2/20 bg-chart-2/5 dark:bg-chart-2/10" data-testid="card-procurement-banner">
            <div className="flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-chart-2 flex-shrink-0" />
              <p className="text-xs text-foreground/80">
                <span className="font-semibold">{liveContractCount} contracts & RFPs available.</span>{" "}
                Filter by "Contracts & RFPs" to see live county bids.
              </p>
            </div>
          </Card>
        )}

        <div className="space-y-3">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="p-4">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              </Card>
            ))
          ) : (
            <>
              {showLive && filteredLiveOpps.length > 0 && (
                <>
                  {categoryFilter === "all" && (
                    <div className="flex items-center gap-2 pt-2">
                      <Wifi className="w-3.5 h-3.5 text-chart-2" />
                      <h2 className="text-sm font-semibold">Live Federal Opportunities</h2>
                      <Badge variant="outline" className="text-xs">
                        SAM.gov
                      </Badge>
                    </div>
                  )}
                  {filteredLiveOpps.map((opp) => (
                    <LiveOpportunityCard key={opp.solicitationNumber} opportunity={opp} />
                  ))}
                </>
              )}

              {hasScrapedBids && showBids && (
                <>
                  <div className="flex items-center gap-2 pt-2 flex-wrap">
                    <FileCheck className="w-3.5 h-3.5 text-chart-2" />
                    <h2 className="text-sm font-semibold">County Bids & RFPs</h2>
                    <Badge variant="outline" className="text-xs border-green-300 text-green-700 dark:text-green-400 gap-1">
                      <Wifi className="w-2.5 h-2.5" />
                      Live · County Website
                    </Badge>
                    <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                      <Clock className="w-2.5 h-2.5" />
                      Updated {timeAgo(scrapedBids!.lastUpdated)}
                    </span>
                  </div>
                  {scrapedBids!.bids.map((bid) => (
                    <ScrapedBidCard key={bid.rfpNumber} bid={bid} />
                  ))}
                </>
              )}

              {!hasScrapedBids && categoryFilter === "contract" && (
                <Card className="p-4 border-dashed" data-testid="card-bids-unavailable">
                  <div className="flex items-start gap-2">
                    <FileCheck className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-muted-foreground">
                      {scrapedBids && !scrapedBids.scraperBlocked ? (
                        <>No county bids or RFPs are currently posted. </>
                      ) : (
                        <>County bid data is temporarily unavailable. </>
                      )}
                      Check{" "}
                      <a href="https://www.demandstar.com" target="_blank" rel="noopener noreferrer" className="text-chart-1 underline">DemandStar</a>{" "}
                      or the{" "}
                      <a href="https://www.gadsdencountyfl.gov/business/find-a-document/documents/bids-rfps" target="_blank" rel="noopener noreferrer" className="text-chart-1 underline">Gadsden County bids page</a>{" "}
                      directly for current RFPs.
                    </p>
                  </div>
                </Card>
              )}

              {!hasLiveData && categoryFilter === "live_federal" && (
                <Card className="p-4 border-dashed" data-testid="card-federal-unavailable">
                  <div className="flex items-start gap-2">
                    <Wifi className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-muted-foreground">
                      {liveContracts?.source === "sam_gov" ? (
                        <>No federal opportunities currently match this area. </>
                      ) : (
                        <>Live federal opportunity data from SAM.gov is currently unavailable. </>
                      )}
                      Search current federal solicitations directly on{" "}
                      <a href="https://sam.gov/search/?index=opp" target="_blank" rel="noopener noreferrer" className="text-chart-1 underline">SAM.gov</a>.
                    </p>
                  </div>
                </Card>
              )}

              {showResources && filteredResources.length > 0 && (
                <>
                  {categoryFilter === "all" && (hasLiveData || hasScrapedBids) && (
                    <div className="flex items-center gap-2 pt-2">
                      <DollarSign className="w-3.5 h-3.5 text-chart-1" />
                      <h2 className="text-sm font-semibold">Local Resources & Programs</h2>
                      <Badge variant="outline" className="text-xs">
                        Curated
                      </Badge>
                    </div>
                  )}
                  {filteredResources.map((r) => (
                    <ResourceCard key={r.id} resource={r} />
                  ))}
                </>
              )}

              {totalCount === 0 &&
                !(categoryFilter === "contract" && !hasScrapedBids) &&
                !(categoryFilter === "live_federal" && !hasLiveData) && (
                <Card className="p-8 text-center">
                  <DollarSign className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {searchTerm || categoryFilter !== "all"
                      ? "No resources match your search. Try adjusting your filters."
                      : "No resources available yet."}
                  </p>
                </Card>
              )}
            </>
          )}
        </div>

        <div className="text-center">
          <p className="text-xs text-muted-foreground">
            Showing {totalCount} results
            {hasLiveData && " · Federal data from SAM.gov (live)"}
          </p>
        </div>

          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
