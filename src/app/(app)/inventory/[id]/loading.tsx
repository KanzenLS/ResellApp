import { HeaderSkeleton, KpiGridSkeleton, ChartSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-5">
      <HeaderSkeleton />
      <KpiGridSkeleton count={4} />
      <ChartSkeleton className="h-48" />
    </div>
  );
}
