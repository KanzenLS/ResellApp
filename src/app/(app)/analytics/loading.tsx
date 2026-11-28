import { ChartSkeleton, HeaderSkeleton, KpiGridSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-5">
      <HeaderSkeleton />
      <Skeleton className="h-10 w-96 max-w-full" />
      <KpiGridSkeleton count={4} />
      <ChartSkeleton />
    </div>
  );
}
