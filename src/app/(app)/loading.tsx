import { ChartSkeleton, HeaderSkeleton, KpiGridSkeleton } from "@/components/skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-5">
      <HeaderSkeleton />
      <KpiGridSkeleton />
      <ChartSkeleton />
    </div>
  );
}
