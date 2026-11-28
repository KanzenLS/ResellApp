import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div aria-busy="true" className="mx-auto max-w-2xl space-y-4">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-80 w-full rounded-xl" />
    </div>
  );
}
