"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";


interface QuizSubmitButtonProps {
    isSubmitting?: boolean;
    disabled?: boolean;
    onClick?: () => void;
}

export default function QuizSubmitButton({
    isSubmitting = false,
    disabled = false,
    onClick,
}: QuizSubmitButtonProps) {
    const isBlocked = isSubmitting || disabled;

    return (
        <div className="hidden md:flex">
            <Button
                type="button"
                size="lg"
                disabled={isBlocked}
                onClick={onClick}
                className={cn(
                    "inline-flex items-center justify-center rounded-md text-base font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none bg-neutral-900 text-neutral-50 hover:bg-neutral-900/90 dark:bg-neutral-50 dark:text-neutral-900 dark:hover:bg-neutral-50/90 p-2 w-full sm:w-auto cursor-pointer",
                    isBlocked && "cursor-not-allowed opacity-70"
                )}
            >
                {isSubmitting ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Submitting
                    </>
                ) : (
                    "Submit"
                )}
            </Button>
        </div>
    );
}