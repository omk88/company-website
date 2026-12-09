import { Badge } from "@/components/ui/badge";
import { formatSmartDate } from "@/components/web/ProfileHoverCard";
import Link from "next/link";

interface QuizCardProps {
  title: string;
  description: string;
  date: number;
  questionCount: number;
  slug?: string;
}

export function QuizCard({
  title,
  description,
  date,
  questionCount,
  slug,
}: QuizCardProps) {
  const content = (
    <>
      <h3 className="leading-tight text-lg md:text-sm font-bold tracking-tight line-clamp-1 text-foreground transition-colors group-hover:text-blue-600">
        {title}
      </h3>
      <p className="leading-tight text-zinc-600 dark:text-zinc-400 line-clamp-2 text-base md:text-xs mt-0.5">
        {description}
      </p>
    </>
  );

  return (
    <div className="group overflow-hidden rounded-xl transition-colors duration-100 bg-zinc-50/80 hover:bg-zinc-100/90 dark:bg-muted/30">
      <div className="flex flex-col gap-2 p-2">
        <div className="flex items-center justify-between p-1 gap-2">
          {slug ? (
            <Link href={`/quizzes/${slug}`} className="block hover:no-underline flex-1 min-w-0">
              {content}
            </Link>
          ) : (
            <div className="flex-1 min-w-0">{content}</div>
          )}
        </div>

        <div className="flex flex-col md:flex-row items-start font-semibold gap-2 justify-between text-lg md:text-xs tracking-tight select-none">
          <div className="flex items-center gap-4 px-1">
            <time className="capitalize text-base md:text-xs text-zinc-400">
              {formatSmartDate(date, false)}
            </time>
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
    </div>
  );
}

export default QuizCard;