import { GridSkeleton, HeaderSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" className="space-y-4">
      <HeaderSkeleton />
      <Skeleton className="h-10 w-full" />
      <GridSkeleton />
    </div>
  );
}
