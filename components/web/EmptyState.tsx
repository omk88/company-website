import { FileSearch, Inbox, LucideIcon } from "lucide-react";

interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: LucideIcon;
  size?: "lg" | "sm";
  action?: React.ReactNode;
}

export function EmptyState({
  title = "No insights found",
  description = "We couldn't find any articles matching your search or filters. Try adjusting your search term or clearing filters.",
  icon: IconComponent,
  size = "lg",
  action,
}: EmptyStateProps) {

  const Icon = IconComponent ?? (size === "lg" ? FileSearch : Inbox);

  if (size === "lg") {
    return (
      <div className="border flex flex-1 h-full w-full flex-col items-center justify-center rounded-none p-8 text-center">      
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted border border-border">
          <Icon className="h-6 w-6 text-muted-foreground stroke-[1.8]" />
        </div>

        <div className="mt-4 max-w-sm space-y-1.5">
          <h3 className="text-base font-bold tracking-tight text-foreground">
            {title}
          </h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {description}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 h-full w-full flex-col items-center justify-center rounded-none p-8 text-center">      
      <div className="flex size-12 md:size-10 items-center justify-center rounded-full bg-muted border border-border">
        <Icon className="size-6 md:size-5 text-muted-foreground stroke-[1.8]" />
      </div>

      <div className="mt-2 max-w-sm md:space-y-1">
        <h3 className="text-lg md:text-base font-bold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="text-base md:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          {description}
        </p>
      </div>

      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}