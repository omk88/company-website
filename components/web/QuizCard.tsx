import Link from "next/link";
import { Badge } from "../ui/badge";
import { Progress } from "../ui/progress";
import { formatSmartDate } from "@/components/web/ProfileHoverCard";
import React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface QuizCardProps {
  title: string;
  description: string;
  date: number | undefined;
  questionCount: number;
  slug?: string;
  bestAttemptResult?: number | null;
  bestCorrectCount?: number | null;
  isAuthenticated: boolean;
}

export function QuizCard({
  title,
  description,
  date,
  questionCount,
  slug,
  bestAttemptResult,
  bestCorrectCount,
  isAuthenticated,
}: QuizCardProps) {

  const router = useRouter();

  const hasAttempted = bestAttemptResult !== null && bestAttemptResult !== undefined;
  const clampedScore = hasAttempted
    ? Math.max(0, Math.min(100, bestAttemptResult))
    : 0;

  const status = !hasAttempted
    ? "unattempted"
    : clampedScore < 50
      ? "lowResult"
      : clampedScore < 80
        ? "mediumResult"
        : "highResult";

  const cardSurfaceClasses = {
    unattempted: "bg-zinc-50/80 hover:bg-zinc-100/90 dark:bg-muted/30",
    lowResult: "bg-red-50/75 hover:bg-red-100/80 dark:bg-red-950/25 dark:hover:bg-amber-950/35",
    mediumResult: "bg-amber-50/75 hover:bg-amber-100/80 dark:bg-amber-950/25 dark:hover:bg-amber-950/35",
    highResult: "bg-emerald-50/75 hover:bg-emerald-100/80 dark:bg-emerald-950/25 dark:hover:bg-emerald-950/35",
  }[status];

  const progressTrackAndBarClasses = {
    unattempted: "",
    lowResult: "bg-red-200/60 dark:bg-red-900/40 [&>div]:bg-red-500 dark:[&>div]:bg-red-400",
    mediumResult: "bg-amber-200/60 dark:bg-amber-900/40 [&>div]:bg-amber-500 dark:[&>div]:bg-amber-400",
    highResult: "bg-emerald-200/60 dark:bg-emerald-900/40 [&>div]:bg-emerald-500 dark:[&>div]:bg-emerald-400",
  }[status];

  const progressTrackAndBarTextClasses = {
    unattempted: "",
    lowResult: "text-red-600 dark:text-red-900 text-red-500 dark:text-red-400",
    mediumResult: "text-amber-600 dark:text-amber-900 text-amber-500 dark:text-amber-400",
    highResult: "text-emerald-600 dark:text-emerald-900 text-emerald-500 dark:text-emerald-400",
  }[status];

  const progressTrackAndBarTextClasses2 = {
    unattempted: "",
    lowResult: "text-red-600/80 dark:text-red-900/80 text-red-500/80 dark:text-red-400/80",
    mediumResult: "text-amber-600/80 dark:text-amber-900/80 text-amber-500/80 dark:text-amber-400/80",
    highResult: "text-emerald-600/80 dark:text-emerald-900/80 text-emerald-500/80 dark:text-emerald-400/80",
  }[status];

  const handleCardClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!slug) return;

    if (!isAuthenticated) {
      e.preventDefault();
      toast.error("You must be logged in to complete a quiz.", {
        action: {
          label: "Sign in",
          onClick: () => router.push("/sign-in"),
        },
      });
    }
  };

  const content = (
    <>
      <div className="flex flex-row">
        <h3 className="leading-tight text-lg md:text-sm font-bold tracking-tight line-clamp-1 text-foreground transition-colors group-hover:text-blue-600">
          {title}
        </h3>
        {clampedScore > 0 &&
          <p className={`text-lg md:text-sm ml-auto ${progressTrackAndBarTextClasses}`}>
            {clampedScore}%
          </p>
        }
      </div>
      <div className="flex flex-row">
        <p className="leading-tight text-zinc-600 dark:text-zinc-400 line-clamp-2 text-base md:text-xs mt-0.5">
          {description}
        </p>
        {bestCorrectCount &&
          <p className={`text-base md:text-xs ml-auto ${progressTrackAndBarTextClasses2}`}>
            {bestCorrectCount}/{questionCount}
          </p>
        }
      </div>
    </>
  );

  return (
    <div className={`relative group overflow-hidden rounded-xl transition-colors duration-100 ${cardSurfaceClasses}`}>
      <div className="flex flex-col gap-2 p-2">
        <div className="flex items-center justify-between p-1 gap-2">
          {slug ? (
            <Link
              href={`/quizzes/${slug}`}
              onClick={handleCardClick}
              className="block hover:no-underline flex-1 min-w-0"
            >
              {content}
            </Link>
          ) : (
            <div className="flex-1 min-w-0">{content}</div>
          )}
        </div>

        <div className="flex flex-col md:flex-row items-start font-semibold gap-2 justify-between text-lg md:text-xs tracking-tight select-none">
          <div className="flex items-center gap-4 px-1">
            {date &&
              <time className="capitalize text-base md:text-xs text-zinc-400">
                {formatSmartDate(date, false)}
              </time>
            }
          </div>

          <div className="flex items-center gap-2 shrink-0 max-w-[55%] justify-end">
            <div className="flex flex-row gap-1 items-center justify-end">
              <Badge
                variant="outline"
                className="font-sans text-xs md:text-[10px] px-2 py-1.5 md:px-1.5 md:py-0.5 whitespace-nowrap border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <span>
                  {questionCount} {questionCount === 1 ? "Question" : "Questions"}
                </span>
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {status !== "unattempted" && (
        <Progress 
          value={clampedScore}
          className={`pointer-events-none absolute top-0 left-0 right-0 h-1 w-full rounded-none ${progressTrackAndBarClasses}`}
        />
      )}
    </div>
  );
}

export default QuizCard;