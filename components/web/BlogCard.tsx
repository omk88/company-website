import { Eye, ThumbsUp, MessageSquare } from "lucide-react";
import Image from "next/image";
import { HoverCard, HoverCardTrigger, HoverCardContent } from "../ui/hover-card";
import { Badge } from "../ui/badge";
import Link from "next/link";
import { ProfileHoverCard, formatSmartDate } from "./ProfileHoverCard";
import { Separator } from "../ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { SeriesHoverCard } from "@/app/(shared-layout)/insights/[blogTitleId]/_components/SeriesHoverCard";
import { Progress } from "../ui/progress";

interface BlogCardProps {
  id: string;
  blogTitleId: string;
  imageUrl: string;
  displayName: string | undefined;
  username: string;
  title: string;
  subtitle: string;
  totalViews: number;
  likes: number;
  commentCount: number;
  date: number;
  readTime: number | undefined;
  tags: Array<string>;
  series?: NonNullable<
    FunctionReturnType<typeof api.blogs.getPaginatedPostsByType>["page"][number]["series"]
  > | null;
  maxScrollPercent?: number;
  variant?: "default" | "compact";
  isMobile?: boolean;
}

export function BlogCard({
  id,
  blogTitleId,
  imageUrl,
  displayName,
  title,
  subtitle,
  totalViews,
  likes,
  commentCount,
  date,
  readTime,
  tags,
  username,
  series,
  maxScrollPercent,
  variant = "default",
  isMobile,
}: BlogCardProps) {
  const isCompact = variant === "compact";

  const progress = Math.max(0, Math.min(100, maxScrollPercent ?? 0));
  const COMPLETION_THRESHOLD = 85;

  const status = 
    progress <= 0
    ? "unstarted"
    : progress >= COMPLETION_THRESHOLD
    ? "completed"
    : "in_progress";

  const cardSurfaceClasses = {
    unstarted:
      "bg-zinc-50/80 hover:bg-zinc-100/90 dark:bg-muted/30",
    in_progress:
      "bg-amber-50/75 hover:bg-amber-100/80 dark:bg-amber-950/25 dark:hover:bg-amber-950/35",
    completed:
      "bg-emerald-50/75 hover:bg-emerald-100/80 dark:bg-emerald-950/25 dark:hover:bg-emerald-950/35",
  }[status];

  const progressTrackAndBarClasses = {
    unstarted: "",
    in_progress: "bg-amber-200/60 dark:bg-amber-900/40 [&>div]:bg-amber-500 dark:[&>div]:bg-amber-400",
    completed: "bg-emerald-200/60 dark:bg-emerald-900/40 [&>div]:bg-emerald-500 dark:[&>div]:bg-emerald-400",
  }[status];


  if (isMobile) {
    return (
      <div className="group flex flex-col md:flex-row h-auto md:h-[190px] rounded-none px-2">
        <Link 
          href={`/insights/${blogTitleId}`}
          className="rounded-2xl relative aspect-video md:aspect-auto w-full md:w-2/5 md:h-full overflow-hidden bg-muted border-b md:border-b-0 md:border-r border-border/50 shrink-0 block"
        >
          <div className="relative w-full aspect-[16/9] bg-zinc-100 dark:bg-zinc-800">
            <Image
              src={imageUrl}
              alt={title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          </div>
        </Link>

        <div className="flex flex-col flex-1 justify-start py-2 min-w-0">
          <div className="mt-1.5 min-w-0">
            <div className="font-roboto flex items-start justify-between text-sm uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
              
              <div className="@container flex-1 min-w-0 pr-2">
                <div className="flex flex-wrap items-center gap-y-0.5">
                  <Link 
                      href={`/${username}`}
                  >
                    <span className="cursor-pointer break-all">{displayName || username}</span>
                  </Link>

                  <span className="shrink-0 px-1 text-zinc-400 @[150px]:inline hidden">
                    &middot;
                  </span>

                  <span className="shrink-0">
                    {formatSmartDate(date, false)}
                  </span>

                </div>
              </div>

              <div className="shrink-0 whitespace-nowrap pl-2">
                <span>{readTime} min read</span>
              </div>

            </div>
          </div>

          <Link href={`/insights/${blogTitleId}`} className="space-y-2 py-2 block hover:no-underline">
            <h3 className="leading-tight text-lg font-bold tracking-tight line-clamp-2 text-foreground transition-colors duration-100 group-hover:text-blue-600 break-words">
              {title}
            </h3>
            <p className="leading-tight text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed text-base break-words">
              {subtitle}
            </p>
          </Link>

          <div className="flex font-sans font-semibold items-center justify-between text-sm tracking-tight select-none w-full mt-2">
            <div className="flex items-center">
              <div className="flex items-center gap-1.5 min-w-[3rem] justify-start">
                <Eye className="w-4 h-4 stroke-[2.3] shrink-0" />
                <span>{totalViews}</span>
              </div>
              <div className="flex items-center gap-1.5 min-w-[3rem] justify-start">
                <ThumbsUp className="w-4 h-4 stroke-[2.3] shrink-0" />
                <span>{likes}</span>
              </div>
              <div className="flex items-center gap-1.5 min-w-[3rem] justify-start">
                <MessageSquare className="w-4 h-4 stroke-[2.3] shrink-0" />
                <span>{commentCount}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 max-w-[55%] justify-end">
              {tags && tags.length > 0 ? (
                <>
                  <div className="flex flex-row gap-1 items-center justify-end">
                    {tags.slice(0, 2).map((tag) => (
                      <Badge 
                        key={tag} 
                        variant="outline" 
                        className="h-5 px-2 font-sans text-sm whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <span className="capitalize inline-flex items-center leading-none -translate-y-[0.5px]">
                          {tag}
                        </span>
                      </Badge>
                    ))}
                  </div>
                  
                  {tags.length > 2 && (
                    <Popover>
                      <PopoverTrigger asChild>
                        <Badge 
                          variant="outline" 
                          className="h-5 px-2 font-sans text-sm whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        >
                          +{tags.length - 2}
                        </Badge>
                      </PopoverTrigger>
                      
                      <PopoverContent side="top" align="end" className="w-auto max-w-[220px] p-2.5">
                        <div className="space-y-1.5">
                          <h4 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">More Topics</h4>
                          <div className="flex flex-wrap gap-1 max-h-[120px] overflow-y-auto">
                            {tags.slice(2).map((tag) => (
                              <Badge 
                                key={tag} 
                                variant="outline" 
                                className="h-5 px-2 font-sans text-sm whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                              >
                                <span className="capitalize">{tag}</span>
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  )}
                </>
              ) : (
                <Badge 
                  variant="outline" 
                  className="h-5 px-2 font-sans text-sm whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  General
                </Badge>
              )}
            </div>
          </div>
        </div>
        <Separator className="my-4" />
      </div>
    );
  }

  if (isCompact) {

    return (
      <div
        className={`group overflow-hidden rounded-xl transition-colors duration-100 ${cardSurfaceClasses}`}
      >
        {status !== "unstarted" && (
          <Progress
            value={progress}
            className={`h-1 w-full rounded-none ${progressTrackAndBarClasses}`}
          />
        )}

        <div className="flex flex-col gap-2 p-2">
          <div className="flex items-center justify-between p-1 gap-2">
            <Link href={`/insights/${blogTitleId}`} className="block hover:no-underline flex-1 min-w-0">
              <h3 className="leading-tight text-lg md:text-sm font-bold tracking-tight line-clamp-1 text-foreground transition-colors group-hover:text-blue-600">
                {title}
              </h3>
              <p className="leading-tight text-zinc-600 dark:text-zinc-400 line-clamp-2 text-base md:text-xs mt-0.5">
                {subtitle}
              </p>
            </Link>

            {imageUrl && (
              <Link
                href={`/insights/${blogTitleId}`}
                className="relative w-14 h-14 shrink-0 overflow-hidden rounded-xl block"
              >
                <Image
                  src={imageUrl}
                  alt={title}
                  fill
                  className="object-cover aspect-[4/3]"
                  sizes="64px"
                />
              </Link>
            )}
          </div>

          <div className="flex flex-col md:flex-row items-start font-semibold gap-2 justify-between text-lg md:text-xs tracking-tight select-none">
            <div className="flex items-center gap-4 px-1">
              <div className="flex items-center gap-1">
                <Eye className="size-3.5 md:size-3.5" />
                <span>{totalViews}</span>
              </div>
              <div className="flex items-center gap-1">
                <ThumbsUp className="size-3.5 md:size-3.5" />
                <span>{likes}</span>
              </div>
              <div className="flex items-center gap-1">
                <MessageSquare className="size-3.5 md:size-3.5" />
                <span>{commentCount}</span>
              </div>
              <time className="capitalize text-base md:text-xs text-zinc-400">
                {formatSmartDate(date, false)}
              </time>
            </div>

            <div className="flex items-center gap-2 shrink-0 max-w-[55%] justify-end">
              {tags && tags.length > 0 ? (
                <>
                  <div className="flex flex-row gap-1 items-center justify-end">
                    {tags.slice(0, 2).map((tag) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="font-sans text-xs md:text-[10px] px-2 py-1.5 md:px-1.5 md:py-0.5 whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <span className="capitalize">{tag}</span>
                      </Badge>
                    ))}
                  </div>

                  {tags.length > 2 && (
                    <HoverCard openDelay={100} closeDelay={100}>
                      <HoverCardTrigger asChild>
                        <Badge
                          variant="outline"
                          className="font-mono text-base md:text-[10px] px-2 py-1.5 md:px-1.5 md:py-0.5 whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 cursor-help hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
                        >
                          +{tags.length - 2}
                        </Badge>
                      </HoverCardTrigger>

                      <HoverCardContent side="top" align="end" className="w-auto max-w-[220px] p-2.5">
                        <div className="space-y-1.5">
                          <h4 className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">More Topics</h4>
                          <div className="flex flex-wrap gap-1 max-h-[120px] overflow-y-auto">
                            {tags.slice(2).map((tag) => (
                              <Badge
                                key={tag}
                                variant="outline"
                                className="font-mono text-[10px] px-1.5 py-0.5 whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                              >
                                <span className="capitalize">{tag}</span>
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </HoverCardContent>
                    </HoverCard>
                  )}
                </>
              ) : (
                <Badge
                  variant="outline"
                  className="font-mono text-[10px] px-1.5 py-0.5 whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-500"
                >
                  General
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex flex-col md:flex-row h-auto md:h-[190px] border border-border/50 rounded-none transition-colors duration-100 hover:bg-muted bg-background/95">
      <Link 
        href={`/insights/${blogTitleId}`}
        className="relative aspect-video md:aspect-auto w-full md:w-2/5 md:h-full overflow-hidden bg-muted border-b md:border-b-0 md:border-r border-border/50 shrink-0 block"
      >
        <div className="relative w-full aspect-[16/9]">
          <Image
            unoptimized
            src={imageUrl} 
            alt={title}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        </div>
      </Link>

      <div className="relative flex flex-col flex-1 justify-start p-4 min-w-0">
        <div className="min-w-0">
          <div className="font-roboto flex items-center justify-between gap-2 text-xs uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            <div className="flex min-w-0 items-center gap-1">
              <ProfileHoverCard authorUsername={username} displayName={displayName || username}>
                <span className="cursor-pointer whitespace-nowrap">{displayName || username}</span>
              </ProfileHoverCard>

              <span className="shrink-0">&middot;</span>

              <span className="shrink-0 whitespace-nowrap">{formatSmartDate(date, false)}</span>

              {series && (
                <>
                  <span className="shrink-0">&middot;</span>
                  <SeriesHoverCard slug={series.slug} username={username}>
                    <div className="flex min-w-0 items-center">
                      <span
                        title={series.title}
                        className="cursor-pointer truncate max-w-[140px] sm:max-w-[180px]"
                      >
                        {series.title}
                      </span>
                    </div>
                  </SeriesHoverCard>
                </>
              )}
            </div>

            <div className="flex shrink-0 flex-row items-center gap-8 whitespace-nowrap">
              <span>{readTime} min read</span>
            </div>
          </div>
        </div>

        <Link href={`/insights/${blogTitleId}`} className="space-y-2 py-1 block hover:no-underline">
          <h3 className="leading-tight py-1 text-xl font-bold tracking-tight line-clamp-2 text-foreground transition-colors duration-100 group-hover:text-blue-600 break-words">
            {title}
          </h3>
          <p className="leading-snug text-zinc-600 dark:text-zinc-400 line-clamp-2 text-sm break-words">
            {subtitle}
          </p>
        </Link>

        <div className="flex font-sans font-semibold items-center justify-between text-sm tracking-tight select-none w-full mt-auto">
          <div className="flex items-center">
            <div className="flex items-center gap-1.5 min-w-[3rem] justify-start">
              <Eye className="w-4 h-4 stroke-[2.3] shrink-0" />
              <span>{totalViews}</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-[3rem] justify-start">
              <ThumbsUp className="w-4 h-4 stroke-[2.3] shrink-0" />
              <span>{likes}</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-[3rem] justify-start">
              <MessageSquare className="w-4 h-4 stroke-[2.3] shrink-0" />
              <span>{commentCount}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 max-w-[55%] justify-end">
            {tags && tags.length > 0 ? (
              <>
                <div className="flex flex-row gap-1 items-center justify-end">
                  {tags.slice(0, 4).map((tag) => (
                    <Badge 
                      key={tag} 
                      variant="outline" 
                      className="font-sans text-[10px] px-1.5 py-0.5 whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <span className="capitalize">{tag}</span>
                    </Badge>
                  ))}
                </div>
                
                {tags.length > 4 && (
                  <HoverCard openDelay={100} closeDelay={100}>
                    <HoverCardTrigger asChild>
                      <Badge 
                        variant="outline" 
                        className="font-mono text-[10px] px-1.5 py-0.5 whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 cursor-help hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
                      >
                        +{tags.length - 4}
                      </Badge>
                    </HoverCardTrigger>
                    
                    <HoverCardContent side="top" align="end" className="w-auto max-w-[220px] p-2.5">
                      <div className="space-y-1.5">
                        <h4 className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">More Topics</h4>
                        <div className="flex flex-wrap gap-1 max-h-[120px] overflow-y-auto">
                          {tags.slice(4).map((tag) => (
                            <Badge 
                              key={tag} 
                              variant="outline" 
                              className="font-mono text-[10px] px-1.5 py-0.5 whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300"
                            >
                              <span className="capitalize">{tag}</span>
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </HoverCardContent>
                  </HoverCard>
                )}
              </>
            ) : (
              null
            )}
          </div>
        </div>

        {progress > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] w-full bg-transparent overflow-hidden"
          >
            <div 
              className="h-full bg-zinc-500/70 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}