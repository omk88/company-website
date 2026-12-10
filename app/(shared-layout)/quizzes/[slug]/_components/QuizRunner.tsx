"use client";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { useMemo, useState } from "react";
import QuizBackArrow from "./QuizBackArrow";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldLabel, FieldTitle } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import QuizSubmitButton from "./QuizSubmitButton";

interface QuizQuestion {
    _id?: Id<"quizQuestions">;
    prompt: string;
    options: string[];
}

interface QuizData {
    _id?: Id<"quizzes">;
    title?: string;
    questions?: QuizQuestion[];
}

interface QuizRunnerProps {
    quizData: QuizData | null;
}

interface AttemptResult {
    attemptId: Id<"quizAttempts">;
    attemptNumber: number;
    score: number;
    maxScore: number;
    percentage: number;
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

    const handleSelectOption = (questionKey: string, value: string) => {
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
                <div className="flex flex-row gap-8 p-2">
                    <QuizBackArrow />
                    <div className="flex flex-col">
                        <span className="text-lg font-semibold">{quizData?.title}</span>
                        <span className="text-base text-muted-foreground">Quiz &middot; 5 min</span>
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

            {result && (
                <div className="mx-4 mt-4 flex items-center justify-between gap-4 rounded-lg border bg-muted/40 p-4">
                    <div className="flex flex-col gap-1">
                        <span className="text-base font-semibold">
                            Attempt #{result.attemptNumber} submitted
                        </span>
                        <span className="text-sm text-muted-foreground">
                            Score: {result.score} / {result.maxScore} ({result.percentage}%)
                        </span>
                    </div>
                    <Button type="button" variant="outline" onClick={handleRetake}>
                        Retake Quiz
                    </Button>
                </div>
            )}

            <div>
                {questions.map((question, index) => {
                    const questionKey = String(question._id ?? index);
                    const currentValue = selectedAnswers[questionKey];

                    return (
                        <div className="flex flex-col p-4 gap-4" key={questionKey}>
                            <div className="flex items-start justify-between gap-4 w-full">
                                <span className="text-xl font-semibold">{question.prompt}</span>
                                <span className="ml-auto shrink-0 bg-muted rounded-lg px-2 py-0.5 text-sm text-zinc-600/70 font-semibold">
                                    1 Point
                                </span>
                            </div>
                            <RadioGroup
                                value={currentValue}
                                onValueChange={(value) => handleSelectOption(questionKey, value)}
                                disabled={Boolean(result) || isSubmitting}
                                className="gap-2"
                            >
                                {question.options.map((option, optIndex) => {
                                    const optionId = `${questionKey}-option-${optIndex}`;
                                    return (
                                        <FieldLabel
                                            key={optIndex}
                                            htmlFor={optionId}
                                            className="cursor-pointer"
                                        >
                                            <Field orientation="horizontal">
                                                <FieldContent>
                                                    <FieldTitle className="text-lg">{option}</FieldTitle>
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