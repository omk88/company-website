"use client";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { useMemo, useState } from "react";
import QuizBackArrow from "./QuizBackArrow";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Field, FieldContent, FieldLabel, FieldTitle } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import QuizSubmitButton from "./QuizSubmitButton";

interface QuizQuestion {
    _id?: Id<"quizQuestions">;
    prompt: string;
    options: string[];
    points?: number;
}

interface QuizData {
    _id?: Id<"quizzes">;
    title?: string;
    questions?: QuizQuestion[];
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

export default function QuizRunner({ quizData }: QuizRunnerProps) {
    const questions = quizData?.questions ?? [];
    const submitAttempt = useMutation(api.quizzes.submitQuizAttempt);

    const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [result, setResult] = useState<AttemptResult | null>(null);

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
        if (!result?.answers) return map;
        for (const item of result.answers) {
            map.set(String(item.questionId), item);
        }
        return map;
    }, [result]);

    const handleSelectOption = (questionKey: string, value: string) => {
        if (result || isSubmitting) return;
        setErrorMessage(null);
        setSelectedAnswers((prev) => ({
            ...prev,
            [questionKey]: value,
        }));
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

            setResult({
                attemptId: attempt.attemptId,
                attemptNumber: attempt.attemptNumber,
                score: attempt.score,
                maxScore: attempt.maxScore,
                percentage: attempt.percentage,
                answers: attempt.answers as GradedAnswer[],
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
        setResult(null);
        setErrorMessage(null);
    };

    return (
        <div className="flex flex-col pt-16">
            <div className="sticky top-16 z-10 bg-background border-b overflow-hidden">
                <div className="flex flex-row items-center justify-between gap-4 p-2 pr-4">
                    <div className="flex flex-row items-center gap-8 min-w-0">
                        <QuizBackArrow />
                        <div className="flex flex-col min-w-0">
                            <span className="text-lg font-semibold truncate">{quizData?.title}</span>
                            <span className="text-base text-muted-foreground">
                                Quiz &middot; 5 min
                            </span>
                        </div>
                    </div>

                    {result && (
                        <div className="flex items-center gap-3 shrink-0">
                            <div className="flex flex-col items-end">
                                <span className="text-sm font-semibold">
                                    Attempt #{result.attemptNumber} &middot; {result.score}/{result.maxScore}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    {result.percentage}%
                                </span>
                            </div>
                            <Button type="button" size="sm" variant="outline" onClick={handleRetake}>
                                Retake
                            </Button>
                        </div>
                    )}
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

            <div>
                {questions.map((question, index) => {
                    const questionKey = String(question._id ?? index);
                    const currentValue = selectedAnswers[questionKey];
                    const graded = question._id
                        ? gradedByQuestionId.get(String(question._id))
                        : undefined;
                    const isSubmitted = Boolean(graded);
                    const pointLabel =
                        (question.points ?? 1) === 1 ? "1 Point" : `${question.points} Points`;

                    return (
                        <div className="flex flex-col p-4 gap-4" key={questionKey}>
                            <div className="flex items-start justify-between gap-4 w-full">
                                <span className="text-xl font-semibold">{question.prompt}</span>
                                <span className="ml-auto shrink-0 bg-muted rounded-lg px-2 py-0.5 text-sm text-zinc-600/70 font-semibold">
                                    {pointLabel}
                                </span>
                            </div>

                            <RadioGroup
                                value={currentValue}
                                onValueChange={(value) => handleSelectOption(questionKey, value)}
                                disabled={isSubmitted || isSubmitting}
                                className="gap-2"
                            >
                                {question.options.map((option, optIndex) => {
                                    const optionId = `${questionKey}-option-${optIndex}`;
                                    const isCorrectOption = 
                                        isSubmitted && graded?.correctOptionIndex === optIndex;
                                    const isWrongSelectedOption =
                                        isSubmitted && 
                                        graded?.selectedOptionIndex === optIndex &&
                                        !graded.isCorrect;

                                    const feedbackClass = isCorrectOption
                                        ? "border-emerald-500/70 bg-emerald-500/15 text-foreground"
                                        : isWrongSelectedOption
                                            ? "border-red-500/70 bg-red-500/15 text-foreground"
                                            : "";

                                    return (
                                        <FieldLabel
                                            key={optIndex}
                                            htmlFor={optionId}
                                            className={cn(
                                                "transition-colors",
                                                !isSubmitted && "cursor-pointer",
                                                isSubmitted && "cursor-default",
                                                feedbackClass
                                            )}
                                        >
                                            <Field orientation="horizontal">
                                                <FieldContent>
                                                    <div className="flex items-center justify-between gap-2">
                                                        <FieldTitle className="text-lg">{option}</FieldTitle>
                                                        {isCorrectOption && (
                                                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                                                Correct
                                                            </span>
                                                        )}
                                                        {isWrongSelectedOption && (
                                                            <span className="text-xs font-semibold text-red-700 dark-red-400">
                                                                Your answer
                                                            </span>
                                                        )}
                                                    </div>
                                                </FieldContent>
                                                <RadioGroupItem value={String(optIndex)} id={optionId} />
                                            </Field>
                                        </FieldLabel>
                                    );
                                })}
                            </RadioGroup>
                        </div>
                    );
                })}
            </div>

            {errorMessage && (
                <p className="px-4 pb-2 text-sm text-destructive">{errorMessage}</p>
            )}

            {!result && (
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