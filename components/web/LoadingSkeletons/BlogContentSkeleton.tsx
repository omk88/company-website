import { Skeleton } from "@/components/ui/skeleton";

export function BlogContentSkeleton() {
  return (
    <div className="p-2">
      <div className="relative w-full h-[400px] mb-6 rounded-lg overflow-hidden">
        <Skeleton className="w-full h-full" />
      </div>

      <div className="flex flex-col space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-10 w-3/4 rounded-md" />
          <Skeleton className="h-10 w-1/2 rounded-md" />
        </div>
      </div>
    </div>
  );
}