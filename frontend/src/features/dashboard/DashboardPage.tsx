import { useQuery } from "@tanstack/react-query";
import type { DashboardData } from "../../api/types";
import { apiRequest } from "../../api/client";
import { queryKeys } from "../../api/queryKeys";
import { formatDetailDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { KpiTile } from "./KpiTile";
import { FollowUpList } from "./FollowUpList";
import { RecentActivity } from "./RecentActivity";
import { BarChart } from "../../components/charts/BarChart";
import { LineChart } from "../../components/charts/LineChart";
import { Funnel } from "../../components/charts/Funnel";
import { ErrorPanel } from "../../components/ui/ErrorPanel";
import { Skeleton } from "../../components/ui/Panel";
import { ThemeToggle } from "../../components/layout/ThemeToggle";

export function DashboardPage() {
  const dashboard = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => apiRequest<DashboardData>("/dashboard"),
  });

  if (dashboard.isPending) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-[280px] w-full rounded-[20px] bg-sidebar/20" />
        <div className="grid grid-cols-1 gap-5 min-[1180px]:grid-cols-12">
          <Skeleton className="h-[330px] rounded-[20px] min-[1180px]:col-span-7" />
          <Skeleton className="h-[330px] rounded-[20px] min-[1180px]:col-span-5" />
        </div>
      </div>
    );
  }

  if (dashboard.isError || !dashboard.data) {
    return (
      <div className="panel">
        <ErrorPanel message="Couldn't load the dashboard." onRetry={() => dashboard.refetch()} />
      </div>
    );
  }

  const data = dashboard.data;
  const previous = data.months[data.months.length - 2];
  const expectedShare =
    data.kpis.open_pipeline_cents > 0
      ? Math.round((data.kpis.expected_revenue_cents / data.kpis.open_pipeline_cents) * 100)
      : 0;
  const now = new Date().toISOString();

  return (
    <div>
      <section
        aria-label="Dashboard summary"
        className="rounded-[24px] bg-sidebar px-7 pb-[88px] pt-7 text-ink-on-dark shadow-panel"
      >
        <div className="flex items-start justify-between gap-6">
          <div>
            <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-banner-strong">
              Dashboard
            </h1>
            <p className="serif mt-1 text-[20px] text-ink-on-dark/75">Your sales at a glance.</p>
          </div>
          <div className="flex items-start gap-3">
            <span className="mono pt-2 text-[11.5px] text-ink-on-dark/60">
              {formatDetailDate(data.today)}
            </span>
            <ThemeToggle tone="banner" />
          </div>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 min-[1180px]:grid-cols-4 min-[1180px]:gap-x-0">
          <KpiTile
            className="min-[1180px]:border-l min-[1180px]:border-banner-line min-[1180px]:pl-6 min-[1180px]:pr-6 first:border-l-0 first:pl-0"
            label="Revenue won this month"
            value={formatMoney(data.kpis.revenue_won_this_month_cents)}
            context={`${data.kpis.deals_won_this_month} ${
              data.kpis.deals_won_this_month === 1 ? "deal" : "deals"
            } closed`}
          />
          <KpiTile
            className="min-[1180px]:border-l min-[1180px]:border-banner-line min-[1180px]:pl-6 min-[1180px]:pr-6 first:border-l-0 first:pl-0"
            label="Deals won this month"
            value={String(data.kpis.deals_won_this_month)}
            context={previous ? `${previous.deals_won} closed in ${previous.label}` : undefined}
          />
          <KpiTile
            className="min-[1180px]:border-l min-[1180px]:border-banner-line min-[1180px]:pl-6 min-[1180px]:pr-6 first:border-l-0 first:pl-0"
            label="Open pipeline"
            value={formatMoney(data.kpis.open_pipeline_cents)}
            context={`${data.funnel[0]?.deal_count ?? 0} open deals`}
          />
          <KpiTile
            className="min-[1180px]:border-l min-[1180px]:border-banner-line min-[1180px]:pl-6 min-[1180px]:pr-6 first:border-l-0 first:pl-0"
            label="Expected revenue"
            value={formatMoney(data.kpis.expected_revenue_cents)}
            context={`${expectedShare}% of open value`}
          />
        </div>
      </section>

      <div className="relative z-10 -mt-16 px-5">
        <LineChart months={data.months} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 min-[1180px]:grid-cols-12">
        <div className="min-[1180px]:col-span-7">
          <BarChart months={data.months} />
        </div>
        <div className="min-[1180px]:col-span-5">
          <Funnel funnel={data.funnel} />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 min-[1180px]:grid-cols-12">
        <div className="min-[1180px]:col-span-5">
          <FollowUpList
            overdue={data.follow_ups.overdue}
            upcoming={data.follow_ups.upcoming}
            today={data.today}
          />
        </div>
        <div className="min-[1180px]:col-span-7">
          <RecentActivity items={data.recent} now={now} />
        </div>
      </div>
    </div>
  );
}
