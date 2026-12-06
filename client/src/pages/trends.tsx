import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Building2,
  GraduationCap,
  Truck,
  Globe,
  Wifi,
  Clock,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type { BudgetRecord } from "@shared/schema";

interface FederalSpendingByYear {
  fiscalYear: number;
  totalAmount: number;
  perCapita: number;
  population: number;
}

interface FederalSpendingByAgency {
  name: string;
  code: string;
  amount: number;
}

interface FederalSpendingDetail {
  byYear: FederalSpendingByYear[];
  byAgency: FederalSpendingByAgency[];
  lastUpdated: number;
}

const categoryIcons: Record<string, typeof Building2> = {
  "Public Safety": Building2,
  Education: GraduationCap,
  Infrastructure: Truck,
  "Health Services": Building2,
  Administration: Building2,
};

function formatCurrency(amount: number) {
  if (amount >= 1_000_000_000) return `$${(amount / 1_000_000_000).toFixed(1)}B`;
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `$${(amount / 1_000).toFixed(0)}K`;
  return `$${amount.toFixed(0)}`;
}

function timeAgo(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const chartColors = [
  "hsl(215, 65%, 45%)",
  "hsl(160, 55%, 42%)",
  "hsl(35, 85%, 50%)",
  "hsl(280, 55%, 50%)",
  "hsl(0, 65%, 50%)",
  "hsl(190, 60%, 45%)",
  "hsl(45, 75%, 50%)",
  "hsl(320, 55%, 50%)",
  "hsl(100, 50%, 42%)",
  "hsl(240, 50%, 55%)",
];

const pieColors = [
  "hsl(215, 65%, 45%)",
  "hsl(160, 55%, 42%)",
  "hsl(35, 85%, 50%)",
  "hsl(280, 55%, 50%)",
  "hsl(0, 65%, 50%)",
  "hsl(190, 60%, 45%)",
  "hsl(45, 75%, 50%)",
  "hsl(320, 55%, 50%)",
  "hsl(100, 50%, 42%)",
  "hsl(240, 50%, 55%)",
];

export default function Trends() {
  const { data: budgetData, isLoading } = useQuery<BudgetRecord[]>({
    queryKey: ["/api/budget-data"],
  });

  const { data: federalData, isLoading: federalLoading } = useQuery<FederalSpendingDetail>({
    queryKey: ["/api/federal-spending"],
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  type YearRow = Record<string, number> & { year: number; total: number };

  const groupByYear = (records: BudgetRecord[]): YearRow[] => {
    const map = new Map<number, YearRow>();
    for (const b of records) {
      let row = map.get(b.year);
      if (row) {
        row[b.category] = b.amount;
        row.total += b.amount;
      } else {
        row = { year: b.year, total: b.amount, [b.category]: b.amount } as YearRow;
        map.set(b.year, row);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.year - b.year);
  };

  const spendingByYear = groupByYear(
    budgetData?.filter((b) => b.type === "spending") || []
  );

  const revenueByYear = groupByYear(
    budgetData?.filter((b) => b.type === "revenue") || []
  );

  const spendingCategories = Array.from(
    new Set(budgetData?.filter((b) => b.type === "spending").map((b) => b.category) || [])
  );

  const revenueCategories = Array.from(
    new Set(budgetData?.filter((b) => b.type === "revenue").map((b) => b.category) || [])
  );

  const totalSpending = spendingByYear.length > 0 ? spendingByYear[spendingByYear.length - 1]?.total : 0;
  const prevSpending = spendingByYear.length > 1 ? spendingByYear[spendingByYear.length - 2]?.total : 0;
  const spendingChange = prevSpending ? ((totalSpending - prevSpending) / prevSpending * 100).toFixed(1) : "0";

  const totalRevenue = revenueByYear.length > 0 ? revenueByYear[revenueByYear.length - 1]?.total : 0;
  const prevRevenue = revenueByYear.length > 1 ? revenueByYear[revenueByYear.length - 2]?.total : 0;
  const revenueChange = prevRevenue ? ((totalRevenue - prevRevenue) / prevRevenue * 100).toFixed(1) : "0";

  const federalYearData = federalData?.byYear
    ?.map((y) => ({
      year: `FY${y.fiscalYear}`,
      amount: y.totalAmount,
      perCapita: y.perCapita,
    }))
    .sort((a, b) => a.year.localeCompare(b.year)) || [];

  const latestFederal = federalData?.byYear?.length
    ? federalData.byYear.reduce((a, b) => (a.fiscalYear > b.fiscalYear ? a : b))
    : null;
  const prevFederal = federalData?.byYear?.length && federalData.byYear.length > 1
    ? federalData.byYear.sort((a, b) => b.fiscalYear - a.fiscalYear)[1]
    : null;
  const federalChange = latestFederal && prevFederal
    ? ((latestFederal.totalAmount - prevFederal.totalAmount) / prevFederal.totalAmount * 100).toFixed(1)
    : "0";

  const agencyPieData = federalData?.byAgency?.slice(0, 8).map((a) => ({
    name: a.name.length > 25 ? a.code : a.name,
    fullName: a.name,
    value: a.amount,
  })) || [];

  const [showFederalChart, setShowFederalChart] = useState(false);
  const [showAgencyChart, setShowAgencyChart] = useState(false);
  const [showSpendingChart, setShowSpendingChart] = useState(false);
  const [showRevenueChart, setShowRevenueChart] = useState(false);

  return (
    <div className="h-full overflow-y-auto pb-24" data-scroll-container>
      <div className="max-w-lg mx-auto px-4 py-5 space-y-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold" data-testid="text-trends-title">
              Where Is Gadsden Going?
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Budget trends and federal spending at a glance.
          </p>
        </div>

        {federalData && (
          <Card className="p-4 border-chart-1/20 bg-chart-1/5 dark:bg-chart-1/10" data-testid="card-live-data-banner">
            <div className="flex items-center gap-2 flex-wrap">
              <Wifi className="w-4 h-4 text-chart-2" />
              <Badge variant="secondary" className="text-sm bg-chart-2/10 text-chart-2 border-0">
                LIVE DATA
              </Badge>
              {federalData.lastUpdated && (
                <span className="text-sm text-muted-foreground flex items-center gap-1 ml-auto">
                  <Clock className="w-3.5 h-3.5" />
                  {timeAgo(federalData.lastUpdated)}
                </span>
              )}
            </div>
            <p className="text-sm text-foreground/70 mt-1">
              Federal spending pulled from USAspending.gov
            </p>
          </Card>
        )}

        <div className="space-y-4">
          <Card className="p-5" data-testid="card-total-spending">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-full bg-chart-1/10 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-chart-1" />
              </div>
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">County Spending</p>
                <p className="text-2xl font-bold">{formatCurrency(totalSpending)}</p>
              </div>
              {Number(spendingChange) > 0 ? (
                <Badge variant="secondary" className="text-sm gap-1">
                  <TrendingUp className="w-4 h-4" />+{spendingChange}%
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-sm gap-1">
                  <TrendingDown className="w-4 h-4" />{spendingChange}%
                </Badge>
              )}
            </div>
            <button
              onClick={() => setShowSpendingChart(!showSpendingChart)}
              className="flex items-center gap-1 text-sm text-chart-1 font-medium min-h-[48px]"
              data-testid="button-toggle-spending-chart"
            >
              {showSpendingChart ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              {showSpendingChart ? "Hide" : "Show"} 5-Year Breakdown
            </button>
            {showSpendingChart && !isLoading && (
              <div className="h-[280px] mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={spendingByYear}>
                    <CartesianGrid strokeDasharray="3 3" className="opacity-20" />
                    <XAxis dataKey="year" />
                    <YAxis tickFormatter={(v) => formatCurrency(v)} />
                    <Tooltip
                      formatter={(value: number) => formatCurrency(value)}
                      contentStyle={{ borderRadius: "6px", border: "1px solid hsl(var(--border))", backgroundColor: "hsl(var(--card))", color: "hsl(var(--foreground))" }}
                    />
                    <Legend />
                    {spendingCategories.map((cat, i) => (
                      <Bar key={cat} dataKey={cat} fill={chartColors[i % chartColors.length]} stackId="spending" radius={i === spendingCategories.length - 1 ? [2, 2, 0, 0] : undefined} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5" data-testid="card-total-revenue">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-full bg-chart-2/10 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-chart-2" />
              </div>
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">County Revenue</p>
                <p className="text-2xl font-bold">{formatCurrency(totalRevenue)}</p>
              </div>
              {Number(revenueChange) > 0 ? (
                <Badge variant="secondary" className="text-sm gap-1">
                  <TrendingUp className="w-4 h-4" />+{revenueChange}%
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-sm gap-1">
                  <TrendingDown className="w-4 h-4" />{revenueChange}%
                </Badge>
              )}
            </div>
            <button
              onClick={() => setShowRevenueChart(!showRevenueChart)}
              className="flex items-center gap-1 text-sm text-chart-1 font-medium min-h-[48px]"
              data-testid="button-toggle-revenue-chart"
            >
              {showRevenueChart ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              {showRevenueChart ? "Hide" : "Show"} 5-Year Breakdown
            </button>
            {showRevenueChart && !isLoading && (
              <div className="h-[280px] mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueByYear}>
                    <CartesianGrid strokeDasharray="3 3" className="opacity-20" />
                    <XAxis dataKey="year" />
                    <YAxis tickFormatter={(v) => formatCurrency(v)} />
                    <Tooltip
                      formatter={(value: number) => formatCurrency(value)}
                      contentStyle={{ borderRadius: "6px", border: "1px solid hsl(var(--border))", backgroundColor: "hsl(var(--card))", color: "hsl(var(--foreground))" }}
                    />
                    <Legend />
                    {revenueCategories.map((cat, i) => (
                      <Area key={cat} type="monotone" dataKey={cat} fill={chartColors[i % chartColors.length]} fillOpacity={0.2} stroke={chartColors[i % chartColors.length]} stackId="revenue" />
                    ))}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="p-5 border-chart-1/20" data-testid="card-federal-total">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Globe className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Federal Spending</p>
                {federalLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : latestFederal ? (
                  <p className="text-2xl font-bold">{formatCurrency(latestFederal.totalAmount)}</p>
                ) : (
                  <p className="text-2xl font-bold text-muted-foreground">--</p>
                )}
              </div>
              {federalData && Number(federalChange) !== 0 && (
                <Badge variant="secondary" className="text-sm gap-1">
                  {Number(federalChange) > 0 ? (
                    <><TrendingUp className="w-4 h-4" />+{federalChange}%</>
                  ) : (
                    <><TrendingDown className="w-4 h-4" />{federalChange}%</>
                  )}
                </Badge>
              )}
            </div>
            {latestFederal && (
              <p className="text-sm text-muted-foreground mb-2">
                FY{latestFederal.fiscalYear} · ${latestFederal.perCapita.toLocaleString()} per person
              </p>
            )}
            {federalData && federalYearData.length > 0 && (
              <>
                <button
                  onClick={() => setShowFederalChart(!showFederalChart)}
                  className="flex items-center gap-1 text-sm text-chart-1 font-medium min-h-[48px]"
                  data-testid="button-toggle-federal-chart"
                >
                  {showFederalChart ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  {showFederalChart ? "Hide" : "Show"} Year-by-Year Chart
                </button>
                {showFederalChart && (
                  <div className="h-[280px] mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={federalYearData}>
                        <CartesianGrid strokeDasharray="3 3" className="opacity-20" />
                        <XAxis dataKey="year" />
                        <YAxis tickFormatter={(v) => formatCurrency(v)} />
                        <Tooltip
                          formatter={(value: number, name: string) => [formatCurrency(value), name === "amount" ? "Total" : "Per Capita"]}
                          contentStyle={{ borderRadius: "6px", border: "1px solid hsl(var(--border))", backgroundColor: "hsl(var(--card))", color: "hsl(var(--foreground))" }}
                        />
                        <Bar dataKey="amount" fill="hsl(215, 65%, 45%)" radius={[4, 4, 0, 0]} name="Federal Spending" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </>
            )}
            {federalData && agencyPieData.length > 0 && (
              <>
                <button
                  onClick={() => setShowAgencyChart(!showAgencyChart)}
                  className="flex items-center gap-1 text-sm text-chart-1 font-medium min-h-[48px]"
                  data-testid="button-toggle-agency-chart"
                >
                  {showAgencyChart ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  {showAgencyChart ? "Hide" : "Show"} Agency Breakdown
                </button>
                {showAgencyChart && (
                  <div className="mt-2 space-y-3">
                    {agencyPieData.map((agency, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 min-h-[40px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-3 h-3 rounded-sm flex-shrink-0" style={{ backgroundColor: pieColors[i % pieColors.length] }} />
                          <span className="text-sm truncate" title={agency.fullName}>{agency.fullName}</span>
                        </div>
                        <span className="text-sm font-semibold flex-shrink-0">{formatCurrency(agency.value)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </Card>
        </div>

        <div className="text-center py-3">
          <p className="text-sm text-muted-foreground">
            Real data — not speculation. Federal data from USAspending.gov, county data from public budget documents.
          </p>
        </div>
      </div>
    </div>
  );
}
