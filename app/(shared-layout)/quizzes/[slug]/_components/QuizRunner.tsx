"use client";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useMutation, useQuery } from "convex/react";
import { useEffect, useMemo, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Field, FieldContent, FieldLabel, FieldTitle } from "@/components/ui/field";
import QuizSubmitButton from "./QuizSubmitButton";
import Link from "next/link";

interface QuizQuestion {
    _id?: Id<"quizQuestions">;
    prompt: string;
    options: string[];
    explanation?: string;
    points?: number;
}

interface QuizData {
    _id?: Id<"quizzes">;
    title?: string;
    quizCompletionTime?: number;
    questions?: QuizQuestion[];
    seriesTitle?: string | null;
    seriesSlug?: string | null;
    authorUsername?: string | null;
}

interface QuizRunnerProps {
    quizData: QuizData | null;
}

interface GradedAnswer {
    questionId: Id<"quizQuestions">;
    selectedOptionIndex: number;
    correctOptionIndex: number;
    isCorrect: boolean;
    pointsEarned: number;
}

interface AttemptResult {
    attemptId: Id<"quizAttempts">;
    attemptNumber: number;
    score: number;
    maxScore: number;
    percentage: number;
    answers: GradedAnswer[];
}

function getPercentageColorClass(percentage: number) {
    if (percentage >= 80) {
        return "text-emerald-700 dark:text-emerald-400";
    }
    if (percentage >= 50) {
        return "text-amber-600 dark:amber-400";
    }
    return "text-red-700 dark:text-red-400";
}

export default function QuizRunner({ quizData }: QuizRunnerProps) {
    const questions = quizData?.questions ?? [];
    const submitAttempt = useMutation(api.quizzes.submitQuizAttempt);
    const fetchedAttempts = useQuery(
        api.quizzes.getUserQuizAttempts,
        quizData?._id ? { quizId: quizData._id } : "skip"
    );

    const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
    const [attemptSession, setAttemptSession] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const [attempts, setAttempts] = useState<AttemptResult[]>([]);
    const [activeAttemptIndex, setActiveAttemptIndex] = useState<number | null>(null);
    const [hasInitialisedHistory, setHasInitialisedHistory] = useState(false);

    const completionLabel = useMemo(() => {
        if (!quizData?.quizCompletionTime) return null;
        const minutes = Math.max(1, Math.round(quizData.quizCompletionTime / 60));
        return `${minutes} min`;
    }, [quizData?.quizCompletionTime]);

    const backHref = quizData?.seriesSlug
        ? `/${quizData.authorUsername}/series/${quizData.seriesSlug}`
        : "series";

    useEffect(() => {
        if (!fetchedAttempts) return;

        const normalised: AttemptResult[] = fetchedAttempts.map((item) => ({
            attemptId: item.attemptId,
            attemptNumber: item.attemptNumber,
            score: item.score,
            maxScore: item.maxScore,
            percentage: item.percentage,
            answers: item.answers as GradedAnswer[],
        }));

        setAttempts(normalised);

        if (!hasInitialisedHistory && normalised.length > 0) {
            setActiveAttemptIndex(normalised.length - 1);
            setHasInitialisedHistory(true);
        }
    }, [fetchedAttempts, hasInitialisedHistory]);

    const viewingAttempt: AttemptResult | null = 
        activeAttemptIndex !== null ? attempts[activeAttemptIndex] ?? null : null;

    const canGoPrevAttempt =
        attempts.length > 0 &&
        (activeAttemptIndex === null ? true : activeAttemptIndex > 0);

    const canGoNextAttempt =
        activeAttemptIndex !== null && activeAttemptIndex < attempts.length - 1;

    const answeredCount = useMemo(() => {
        return questions.reduce((count, question, index) => {
            const key = String(question._id ?? index);
            return selectedAnswers[key] !== undefined ? count + 1 : count;
        }, 0);
    }, [questions, selectedAnswers]);

    const progress = 
        questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

    const allAnswered = questions.length > 0 && answeredCount === questions.length;

    const gradedByQuestionId = useMemo(() => {
        const map = new Map<string, GradedAnswer>();
        if (!viewingAttempt?.answers) return map;
        for (const item of viewingAttempt.answers) {
            map.set(String(item.questionId), item);
        }
        return map;
    }, [viewingAttempt]);

    const handleSelectOption = (questionKey: string, value: string) => {
        if (viewingAttempt || isSubmitting) return;
        setErrorMessage(null);
        setSelectedAnswers((prev) => ({
            ...prev,
            [questionKey]: value,
        }));
    };

    const handlePrevAttempt = () => {
        if (!canGoPrevAttempt || attempts.length === 0) return;
        setErrorMessage(null);
        if (activeAttemptIndex === null) {
            setActiveAttemptIndex(attempts.length - 1);
        } else {
            setActiveAttemptIndex(activeAttemptIndex - 1);
        }
    };

    const handleNextAttempt = () => {
        if (!canGoNextAttempt || activeAttemptIndex === null) return;
        setErrorMessage(null);
        setActiveAttemptIndex(activeAttemptIndex + 1);
    };

    const handleSubmit = async () => {
        if (!quizData?._id) {
            setErrorMessage("Quiz ID is missing.");
            return;
        }

        if (!allAnswered) {
            setErrorMessage("Please answer every question before submitting.");
            return;
        }

        const formattedAnswers = questions
            .filter((q): q is QuizQuestion & { _id: Id<"quizQuestions"> } => Boolean(q._id))
            .map((question) => ({
                questionId: question._id,
                selectedOptionIndex: Number(selectedAnswers[String(question._id)]),
            }));

        if (formattedAnswers.length !== questions.length) {
            setErrorMessage("Some questions are missing IDs and cannot be submitted.");
            return;
        }

        setIsSubmitting(true);
        setErrorMessage(null);

        try {
            const attempt = await submitAttempt({
                quizId: quizData._id,
                answers: formattedAnswers,
            });

            const createdAttempt: AttemptResult = {
                attemptId: attempt.attemptId,
                attemptNumber: attempt.attemptNumber,
                score: attempt.score,
                maxScore: attempt.maxScore,
                percentage: attempt.percentage,
                answers: attempt.answers as GradedAnswer[],
            };

            setAttempts((prev) => {
                const exists = prev.some((a) => a.attemptId === createdAttempt.attemptId);
                const next = exists
                    ? prev.map((a) => (a.attemptId === createdAttempt.attemptId ? createdAttempt : a))
                    : [...prev, createdAttempt];
                setActiveAttemptIndex(next.length - 1);
                return next;
            });
        } catch (err) {
            setErrorMessage(
                err instanceof Error ? err.message : "Failed to submit quiz attempt."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRetake = () => {
        setSelectedAnswers({});
        setActiveAttemptIndex(null);
        setErrorMessage(null);
        setAttemptSession((prev) => prev + 1);
    };

    return (
        <div className="flex flex-col pt-16">
            <div className="sticky top-16 z-10 bg-background border-b overflow-hidden">
                <div className="flex flex-row items-center justify-between gap-4 p-2 pr-4">
                    <div className="flex flex-row items-center gap-8 min-w-0">
                        <div>
                            <Link
                                className={cn(
                                    buttonVariants({ variant: "ghost", size: "icon" }),
                                    "h-11 w-11 rounded-full text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                                )}
                                href={`${backHref}`}
                                title="Back to course"
                            >
                                <ArrowLeft className="w-4 h-4" />
                            </Link>
                        </div>
                        <div className="flex flex-col min-w-0">
                            <span className="text-lg font-semibold truncate">{quizData?.title}</span>
                            <span className="text-base text-muted-foreground">
                                Quiz{completionLabel ? <> &middot; {completionLabel}</>: ""}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        {attempts.length > 0 && (
                            <div className="flex items-center gap-1">
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    onClick={handlePrevAttempt}
                                    disabled={!canGoPrevAttempt || isSubmitting}
                                    aria-label="Previous Attempt"
                                    className="cursor-pointer"
                                >
                                    <ChevronLeft className="h-4 w-4" />
                                </Button>
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    onClick={handleNextAttempt}
                                    disabled={!canGoNextAttempt || isSubmitting}
                                    aria-label="Next Attempt"
                                    className="cursor-pointer"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </Button>
                            </div>
                        )}

                        {viewingAttempt && (
                            <>
                                <div className="flex flex-col items-end">
                                    <span className="text-sm font-semibold">
                                        Attempt #{viewingAttempt.attemptNumber} &middot; {viewingAttempt.score}/{viewingAttempt.maxScore}
                                    </span>
                                    <span
                                        className={cn(
                                            "text-xs font-semibold",
                                            getPercentageColorClass(viewingAttempt.percentage)
                                        )}
                                    >
                                        {viewingAttempt.percentage}%
                                    </span>
                                </div>
                                <Button
                                    className="cursor-pointer"
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={handleRetake}
                                >
                                    Retake
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                {progress > 0 && !viewingAttempt && (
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

            <div className="flex flex-col gap-24 py-4">
                {questions.map((question, index) => {
                    const questionKey = String(question._id ?? index);
                    const graded = question._id
                        ? gradedByQuestionId.get(String(question._id))
                        : undefined;
                    const isSubmitted = Boolean(graded);
                    const isWrongAttempt = Boolean(graded && !graded.isCorrect);

                    const radioValue = isSubmitted
                        ? String(graded?.selectedOptionIndex)
                        : selectedAnswers[questionKey] ?? "";

                    const pointLabel = 
                        (question.points ?? 1) === 1 ? "1 Point" : `${question.points} Points`;

                    const pointBadgeClass = !isSubmitted
                        ? "bg-muted text-zinc-600/70"
                        : graded?.isCorrect
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-red-500/15 text-red-700 dark:text-red-400";

                    const explanationTitle = isWrongAttempt
                        ? "Why You Got This Wrong"
                        : "Why This is Correct";

                    return (
                        <div className="flex flex-col px-4 gap-3" key={questionKey}>
                            <div className="flex items-center justify-between gap-4 w-full">
                                <span className="text-lg font-semibold capitalize tracking-wider text-muted-foreground">
                                    Question {index + 1}
                                </span>

                                <div className="flex items-center gap-2 ml-auto shrink-0">
                                    {isSubmitted && question.explanation && (
                                        <HoverCard openDelay={100} closeDelay={100}>
                                            <HoverCardTrigger asChild>
                                                <button
                                                    type="button"
                                                    className="rounded-lg border px-2 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                                >
                                                    Hover for Explanation
                                                </button>
                                            </HoverCardTrigger>
                                            <HoverCardContent align="end" className="w-80 text-sm">
                                                <p className="font-semibold mb-1">{explanationTitle}</p>
                                                <p className="text-muted-foreground leading-relaxed">
                                                    {question.explanation}
                                                </p>
                                            </HoverCardContent>
                                        </HoverCard>
                                    )}

                                    <span
                                        className={cn(
                                            "shrink-0 rounded-lg px-2 py-0.5 text-sm font-semibold transition-colors",
                                            pointBadgeClass
                                        )}
                                    >
                                        {pointLabel}
                                    </span>
                                </div>
                            </div>

                            <span className="text-xl font-semibold text-neutral-950 dark:text-neutral-50">
                                {question.prompt}
                            </span>

                            <RadioGroup 
                                key={`${questionKey}-session-${attemptSession}-view-${viewingAttempt?.attemptNumber ?? "live"}`}
                                value={radioValue}
                                onValueChange={(value) => handleSelectOption(questionKey, value)}
                                disabled={isSubmitted || isSubmitting}
                                className="gap-2"
                            >
                                {question.options.map((option, optIndex) => {
                                    const optionId = `${questionKey}-option-${optIndex}`;
                                    const isSelectedOption =
                                        isSubmitted && graded?.selectedOptionIndex === optIndex;
                                    const isCorrectSelectedOption =
                                        isSelectedOption && Boolean(graded?.isCorrect);
                                    const isWrongSelectedOption =
                                        isSelectedOption && !Boolean(graded?.isCorrect);
                                    const isCorrectAnswerOption =
                                        isSubmitted && 
                                        graded?.correctOptionIndex !== undefined &&
                                        graded.correctOptionIndex === optIndex;

                                    const showGreen = isCorrectSelectedOption || isCorrectAnswerOption;
                                    const showRed = isWrongSelectedOption && !isCorrectAnswerOption;

                                    const optionFeedbackClass = showGreen
                                        ? "!border-emerald-500/70 !bg-emerald-500/15 text-foreground"
                                        : showRed
                                            ? "!border-red-500/70 !bg-red-500/15 text-foreground"
                                            : "";

                                    return (
                                        <FieldLabel
                                            key={optIndex}
                                            htmlFor={optionId}
                                            className={cn(
                                                "transition-colors",
                                                !isSubmitted && "cursor-pointer",
                                                isSubmitted && "cursor-default",
                                                optionFeedbackClass
                                            )}
                                        >
                                            <Field
                                                orientation="horizontal"
                                                className={cn("transition-colors", optionFeedbackClass)}
                                            >
                                                <FieldContent>
                                                    <div className="flex items-center justify-between gap-2">
                                                        <FieldTitle className="text-lg">{option}</FieldTitle>
                                                        <div className="flex items-center gap-2 shrink-0">
                                                            {isSelectedOption && (
                                                                <span
                                                                    className={cn(
                                                                        "text-xs font-semibold",
                                                                        isCorrectAnswerOption
                                                                            ? "text-emerald-700 dark:text-emerald-400"
                                                                            : "text-red-700 dark:text-red-400"
                                                                    )}
                                                                >
                                                                    Your Answer
                                                                </span>
                                                            )}
                                                            {isCorrectAnswerOption && (
                                                                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                                                    {isWrongAttempt ? "Correct Answer" : "Correct"}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </FieldContent>
                                                <RadioGroupItem value={String(optIndex)} id={optionId} />
                                            </Field>
                                        </FieldLabel>
                                    );
                                })}
                            </ RadioGroup>
                        </div>
                    );
                })}
            </div>

            {errorMessage && (
                <p className="px-4 pb-2 text-sm text-destructive">{errorMessage}</p>
            )}

            {!viewingAttempt && (
                <div className="px-4 mb-8 ml-auto">
                    <QuizSubmitButton 
                        isSubmitting={isSubmitting}
                        disabled={!allAnswered || questions.length === 0}
                        onClick={handleSubmit}
                    />
                </div>
            )}
        </div>
    );
}