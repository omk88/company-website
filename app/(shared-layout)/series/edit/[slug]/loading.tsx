import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { CompactBlogCardSkeleton } from "@/components/web/LoadingSkeletons/CompactBlogCardSkeleton";
import { LeftSidebarArticleSeriesSkeleton } from "@/app/(shared-layout)/[username]/_components/LeftSidebarArticleSeriesSkeleton";

function SidebarSectionSkeleton({
  rows,
  titleWidth = "w-24",
}: {
  rows: number;
  titleWidth?: string;
}) {
  return (
    <div className="flex flex-col gap-3 pb-5 max-w-full overflow-hidden">
      <div className="flex border-b py-2 border-zinc-200/60 dark:border-zinc-800 items-center gap-1.5">
        <Skeleton className="h-3.5 w-3.5 rounded-sm shrink-0" />
        <Skeleton className={`h-3 ${titleWidth} rounded`} />
      </div>
      <div className="flex flex-col gap-2">
        {Array.from({ length: rows }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={`h-3.5 rounded ${
              idx % 2 === 0 ? "w-4/5" : "w-3/5"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export default function SeriesLoading() {
  return (
    <div className="min-h-screen w-full">
      <SidebarProvider className="w-full min-h-screen">
        <aside
          className="hidden md:block shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto"
          style={{ "--sidebar-width": "24rem" } as React.CSSProperties}
        >
          <LeftSidebarArticleSeriesSkeleton />
        </aside>

        <div className="w-full md:flex-1 md:flex md:flex-row md:min-w-0 md:pt-16 p-2">
          <div className="w-full min-w-0">
            <div className="sticky top-16 z-[25] flex items-center justify-between bg-background py-2 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex flex-row gap-1.5">
                <Skeleton className="h-8 w-24 rounded-md" />
                <Skeleton className="h-8 w-28 rounded-md" />
              </div>
            </div>

            <div className="w-full px-0 py-2">
              <ul className="flex flex-col gap-4 w-full">
                {[1, 2, 3].map((i) => (
                  <li key={i}>
                    <CompactBlogCardSkeleton showPartHeader={true} />
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <aside
            style={{ "--sidebar-width": "20rem" } as React.CSSProperties}
            className="hidden md:block w-[20rem] shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto"
          >
            <Sidebar
              side="right"
              bgClass="bg-background/95"
              className="flex flex-col !top-16 !z-40 overflow-hidden !p-0 border-l border-zinc-200 dark:border-zinc-800 w-[20rem] shrink-0"
              style={{ height: "calc(100vh - 4rem)" }}
            >
              <SidebarContent className="!p-0 h-full overflow-hidden">
                <ScrollArea className="h-full w-full">
                  <div className="w-[20rem] max-w-full overflow-hidden box-border">
                    <SidebarGroup className="pt-4 !px-3 w-full flex flex-col gap-2 overflow-hidden">
                      
                      <Skeleton className="h-4 w-3/4 rounded-md mb-1" />
                      <SidebarSectionSkeleton rows={3} titleWidth="w-28" />
                      <SidebarSectionSkeleton rows={3} titleWidth="w-16" />

                      <div className="flex flex-col gap-4 pb-6 max-w-full overflow-hidden">
                        <div className="flex border-b py-2 border-zinc-200/60 dark:border-zinc-800 items-center gap-1.5">
                          <Skeleton className="h-3.5 w-3.5 rounded-sm shrink-0" />
                          <Skeleton className="h-3 w-16 rounded" />
                        </div>

                        <div className="flex flex-col gap-4">
                          {[1, 2, 3].map((part) => (
                            <div key={part} className="flex flex-col gap-1.5">
                              <Skeleton className="h-2.5 w-12 rounded" />
                              <Skeleton className="h-3.5 w-11/12 rounded" />
                              <Skeleton className="h-3 w-20 rounded mt-0.5" />
                            </div>
                          ))}
                        </div>
                      </div>
                    </SidebarGroup>
                  </div>
                </ScrollArea>
              </SidebarContent>
              <SidebarFooter className="hidden" />
            </Sidebar>
          </aside>
        </div>
      </SidebarProvider>
    </div>
  );
}