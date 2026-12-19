import { SidebarProvider } from "@/components/ui/sidebar";
import { Sidebar, SidebarContent, SidebarGroup } from "@/components/ui/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { CompactBlogCardSkeleton } from "@/components/web/LoadingSkeletons/CompactBlogCardSkeleton";
import { LeftSidebarArticleSeriesSkeleton } from "../../_components/LeftSidebarArticleSeriesSkeleton";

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

        <div className="w-full md:flex-1 md:flex md:flex-row md:min-w-0 md:pt-16">
          <div className="w-full p-2">
            <ul className="flex flex-col gap-2">
              {[1, 2, 3].map((i) => (
                <li key={i}>
                  <CompactBlogCardSkeleton showPartHeader={true} />
                </li>
              ))}
            </ul>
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
                <ScrollArea scrollbarWidth={4} className="h-full w-full">
                  <div className="w-[20rem] max-w-full overflow-hidden box-border">
                    <SidebarGroup className="pt-4 !px-3 w-full flex flex-col gap-2 overflow-hidden">
                      <div className="flex flex-col gap-1">
                        <Skeleton className="h-4 w-11/12 rounded" />
                        <Skeleton className="h-4 w-2/3 rounded" />
                      </div>

                      <div className="flex flex-col gap-5 pb-6 max-w-full overflow-hidden">
                        <div className="flex border-b py-2 border-zinc-200/60 dark:border-zinc-800 overflow-hidden max-w-full items-center gap-1.5">
                          <Skeleton className="w-3.5 h-3.5 rounded-sm shrink-0" />
                          <Skeleton className="h-3 w-16 rounded" />
                        </div>
                        <div className="flex flex-col gap-2">
                          <Skeleton className="h-3.5 w-28 rounded" />
                          <Skeleton className="h-3.5 w-44 rounded" />
                        </div>
                      </div>

                      <div className="flex flex-col gap-5 pb-6 max-w-full overflow-hidden">
                        <div className="flex border-b py-2 border-zinc-200/60 dark:border-zinc-800 overflow-hidden max-w-full items-center gap-1.5">
                          <Skeleton className="w-3.5 h-3.5 rounded-sm shrink-0" />
                          <Skeleton className="h-3 w-14 rounded" />
                        </div>

                        {[0, 1, 2, 3].map((idx) => (
                          <div
                            key={idx}
                            className="flex flex-col gap-1.5 text-xs max-w-full overflow-hidden"
                          >
                            <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                              <Skeleton className="h-2.5 w-12 rounded" />
                              <Skeleton className="h-3.5 w-full rounded mt-0.5" />
                              {idx % 2 === 0 && (
                                <Skeleton className="h-3.5 w-4/5 rounded" />
                              )}
                            </div>

                            <div className="mt-1 flex items-center gap-1">
                              <Skeleton className="w-3 h-3 rounded-sm" />
                              <Skeleton className="h-3 w-16 rounded" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </SidebarGroup>
                  </div>
                </ScrollArea>
              </SidebarContent>
            </Sidebar>
          </aside>
        </div>
      </SidebarProvider>
    </div>
  );
}