import { api } from "@/convex/_generated/api";
import { fetchQuery } from "convex/nextjs";
import { cache } from "react";
import QuizBackArrow from "./_components/QuizBackArrow";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Field, FieldContent, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import QuizSubmitButton from "./_components/QuizSubmitButton";


interface QuizPageProps {
  params: Promise<{ slug: string }>;
}

const getQuizData = cache(async (slug: string) => {
  return await fetchQuery(api.quizzes.getQuizBySlug, { slug });
});

export default async function QuizPage({ params }: QuizPageProps) {
    const { slug } = await params;

    const quizData = await getQuizData(slug);

    return (
        <div className="flex flex-col pt-16">
            <div className="border-b">
                <div className="flex flex-row gap-8 p-2">
                    <QuizBackArrow />
                    <div className="flex flex-col">
                        <span className="text-lg font-semibold">{quizData?.title}</span>
                        <span className="text-base text-muted-foreground">Quiz &middot; 5 min</span>
                    </div>
                </div>
            </div>

            <div>
                {quizData?.questions?.map((question, index) => (
                    <div className={"flex flex-col p-4 gap-4"} key={question._id ?? index}>
                        <div className="flex">
                            <span className="text-xl font-semibold">{question.prompt}</span>
                            <span className="ml-auto bg-muted rounded-lg px-2 items-center text-zinc-600/70 font-semibold">1 Point</span>
                        </div>
                        <RadioGroup className="gap-2">
                            {question.options.map((option, optIndex) => {
                                const optionId = `${question._id ?? index}-option-${optIndex}`;
                                return (
                                    <FieldLabel key={optIndex} htmlFor={optionId} className="cursor-pointer">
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
                ))}
            </div>
            
            <div className="px-4 mb-8 ml-auto">
                <QuizSubmitButton />
            </div>
        </div>
    );
}