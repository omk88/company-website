"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarFooter,
} from "@/components/ui/sidebar";
import Image from "next/image";
import { formatSmartDate, ProfileHoverCard } from "@/components/web/ProfileHoverCard";
import { useMemo, useState } from "react";
import { getGradientDataUrl } from "@/data/themes";
import { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { cn } from "cn";

interface LeftSidebarArticleSeriesProps {
  series: FunctionReturnType<typeof api.series.getSeriesBySlug>;
}

export function getCurrencySymbol(currencyCode: string, locale: string = "en-US"): string {
  try {
    return (
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currencyCode,
      })
        .formatToParts(0)
        .find((part) => part.type === "currency")?.value || currencyCode
    );
  } catch {
    return currencyCode;
  }
}

export function LeftSidebarArticleSeries({ series }: LeftSidebarArticleSeriesProps) {

  const [isExpanded, setIsExpanded] = useState(false);

  const resolvedThemeName = series?.profile?.themeName ?? "";
  const resolvedAvatarVariant = series?.profile?.avatarVariant ?? 0;

  const gradientAvatarUrl = useMemo(() => {
    return getGradientDataUrl(resolvedThemeName, resolvedAvatarVariant);
  }, [resolvedThemeName, resolvedAvatarVariant]);

  const avatarSrc = series?.profile?.profilePicUrl || gradientAvatarUrl;

  return (
    <>
      <div className="md:hidden flex flex-row w-full mt-12 h-fit border-b">
        {series &&
          <>
            <div className="flex flex-col w-full">
              <div className="relative gap-2 flex w-full h-45 overflow-hidden">
                {series.coverImageUrl &&
                  <Image
                    src={series.coverImageUrl}
                    alt={series.title || "Series cover"}
                    fill
                    className="object-cover"
                    sizes="300px"
                  />
                }
              </div>
              <div className="flex flex-col p-1.5 gap-1.5">
                {avatarSrc && (
                  <div className="flex flex-row gap-1 items-center">
                    <div className="h-6 w-6 border border-border rounded-full overflow-hidden bg-muted shrink-0">
                      <img
                        src={avatarSrc}
                        alt="profile"
                        className="h-full w-full object-cover"
                        decoding="async"
                      />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm truncate leading-tight cursor-pointer">
                        {series.profile?.displayName || series.profile?.username}
                      </span>
                    </div>

                    <time className="capitalize font-semibold text-sm md:text-xs tracking-tight text-zinc-400 mt-0.5 select-none ml-auto">
                      {formatSmartDate(series._creationTime, false)}
                    </time>
                  </div>
                )}

                <div className="flex flex-col">
                  {series.title && (
                    <span className="font-bold text-lg text-foreground">
                      {series.title}
                    </span>
                  )}
                  {series.description && (
                    <span className="text-base text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {series.description}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="text-sm font-medium text-left cursor-pointer hover:text-blue-600 transition-colors w-fit"
                >
                  {isExpanded ? "Show less" : "Show more"}
                </button>

                <div
                  className={cn(
                    "grid transition-all duration-300 ease-in-out",
                    isExpanded ? "grid-rows-[1fr] opacity-100 mt-1" : "grid-rows-[0fr] opacity-0"
                  )}
                >
                  
                </div>
              </div>
            </div>
          </>
        }
      </div>
      <Sidebar
        className="hidden md:flex flex-col !top-16 !z-40 border-r"
        bgClass="bg-background/95"
        collapsible="icon"
      >
        <SidebarContent className="!p-0 w-full">
          <SidebarGroup className="pt-3 !px-2 w-full">
            <div className="flex flex-col gap-3 w-full pb-6">
              <div className="relative p-3 rounded-xl bg-zinc-50/80 dark:bg-zinc-900/50 flex flex-col gap-3">
                {series &&
                  <>
                    <div className="relative w-full h-64 overflow-hidden rounded-lg">
                      {series.coverImageUrl &&
                        <Image
                          src={series.coverImageUrl}
                          alt={series.title || "Series cover"}
                          fill
                          className="object-cover"
                          sizes="300px"
                        />
                      }
                    </div>

                    {avatarSrc && (
                      <div className="flex flex-row gap-2 items-center">
                        <div className="h-6 w-6 border border-border rounded-full overflow-hidden bg-muted shrink-0">
                          <img
                            src={avatarSrc}
                            alt="profile"
                            className="h-full w-full object-cover"
                            decoding="async"
                          />
                        </div>
                        <div className="flex flex-col">
                          <ProfileHoverCard
                            displayName={series.profile?.displayName}
                            authorUsername={series.profile?.username || ""}
                          >
                            <span className="text-sm truncate leading-tight cursor-pointer">
                              {series.profile?.displayName || series.profile?.username}
                            </span>
                          </ProfileHoverCard>
                        </div>

                        <time className="capitalize font-semibold text-lg md:text-xs tracking-tight text-zinc-400 mt-0.5 select-none ml-auto">
                          {formatSmartDate(series._creationTime, false)}
                        </time>
                      </div>
                    )}

                    <div className="flex flex-col gap-1">
                      {series.title && (
                        <span className="font-bold text-lg text-foreground">
                          {series.title}
                        </span>
                      )}
                      {series.description && (
                        <span className="text-base text-zinc-500 dark:text-zinc-400 leading-relaxed">
                          {series.description}
                        </span>
                      )}
                    </div>
                  </>
                }
              </div>
            </div>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="hidden" />
      </Sidebar>
    </>
  );
}