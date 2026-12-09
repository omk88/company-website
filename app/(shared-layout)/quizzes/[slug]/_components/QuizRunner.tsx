"use client";

import { useMemo, useState } from "react";
import QuizBackArrow from "./QuizBackArrow";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Field, FieldContent, FieldLabel, FieldTitle } from "@/components/ui/field";
import QuizSubmitButton from "./QuizSubmitButton";

interface QuizQuestion {
    _id?: string;
    prompt: string;
    options: string[];
}

interface QuizData {
    title?: string;
    questions?: QuizQuestion[];
}

interface QuizRunnerProps {
    quizData: QuizData | null;
}

export default function QuizRunner({ quizData }: QuizRunnerProps) {
    const questions = quizData?.questions ?? [];
    const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});

    const answeredCount = useMemo(() => {
        return questions.reduce((count, question, index) => {
            const key = String(question._id ?? index);
            return selectedAnswers[key] !== undefined ? count + 1 : count;
        }, 0);
    }, [questions, selectedAnswers]);

    const progress =
        questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

    const handleSelectOption = (questionKey: string, value: string) => {
        setSelectedAnswers((prev) => ({
            ...prev,
            [questionKey]: value,
        }));
    };

    return (
        <div className="flex flex-col pt-16">
            {/* Sticky quiz title header right below the fixed top navbar */}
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

            {/* Normal document flow so the browser scrollbar stays in its standard gutter */}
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

            <div className="px-4 mb-8 ml-auto">
                <QuizSubmitButton />
            </div>
        </div>
    );
}