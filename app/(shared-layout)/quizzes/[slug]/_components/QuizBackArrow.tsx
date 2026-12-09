"use client";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function QuizBackArrow() {
    return (
        <div>
            <Link
                className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "h-11 w-11 rounded-full text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                )}
                href="/courses"
                title="Back to course"
            >
                <ArrowLeft className="w-4 h-4" />
            </Link>
        </div>
    )
}