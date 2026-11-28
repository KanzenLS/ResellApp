import { pageTitle } from "@/lib/i18n/server";
import { Suspense } from "react";
import { loadDataset, signedImageMap } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { autoGranularity, bucketsBetween, GRANULARITIES, parseRangeParams, previousRange, type Granularity } from "@/lib/dates";
import { cashFlow, categoryPerformance, earliestDate, inventorySummary, isInInventory, platformPerformance, productRankings, realizedSummary, timeSeries } from "@/lib/finance";
import { PageHeader } from "@/components/shared";
import { RangePicker } from "@/components/range-picker";
import { AnalyticsView, type AnalyticsData } from "@/components/analytics/analytics-view";

export const generateMetadata = () => pageTitle((t) => t.nav.analytics);

type SP = Promise<{ range?: string; from?: string; to?: string; g?: string }>;

export default async function AnalyticsPage({ searchParams }: { searchParams: SP }) {
  const [ds, sp] = await Promise.all([loadDataset(), searchParams]);
  const t = getDict(ds.settings.language);
  const range = parseRangeParams(sp, ds.today, "this_year");
  const { products, expenses, today } = ds;

  const from = range.from ?? earliestDate(products, expenses, today);
  const to = range.to ?? today;
  let granularity: Granularity = (GRANULARITIES as readonly string[]).includes(sp.g ?? "") ? (sp.g as Granularity) : autoGranularity(from, to);
  // Keep charts readable: fall back to a coarser bucket if too many points.
  while (bucketsBetween(from, to, granularity, 1000).length > 120 && granularity !== "year") {
    granularity = GRANULARITIES[GRANULARITIES.indexOf(granularity) + 1]!;
  }

  const prev = previousRange(range);
  const rankings = productRankings(products, range);
  const oldest = products.filter(isInInventory).sort((a, b) => b.daysInInventory - a.daysInInventory).slice(0, 8);
  const shown = [...rankings.topProfit, ...rankings.leastProfit, ...rankings.losses, ...rankings.topRoi, ...rankings.fastest, ...oldest];

  const data: AnalyticsData = {
    granularity,
    series: timeSeries(products, expenses, from, to, granularity),
    current: realizedSummary(products, range),
    previous: prev ? realizedSummary(products, prev) : null,
    flow: cashFlow(products, expenses, range),
    prevFlow: prev ? cashFlow(products, expenses, prev) : null,
    categories: categoryPerformance(products, ds.categories, range),
    platforms: platformPerformance(products, ds.platforms, range),
    inventory: inventorySummary(products),
    oldest,
    rankings,
    images: await signedImageMap(shown.map((p) => p.imagePath)),
  };

  return (
    <>
      <PageHeader
        title={t.analytics.title}
        subtitle={t.analytics.subtitle}
        actions={
          <Suspense>
            <RangePicker range={range} />
          </Suspense>
        }
      />
      <Suspense>
        <AnalyticsView data={data} />
      </Suspense>
    </>
  );
}
