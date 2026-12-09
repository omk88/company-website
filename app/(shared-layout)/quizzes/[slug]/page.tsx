import { api } from "@/convex/_generated/api";
import { fetchQuery } from "convex/nextjs";
import { cache } from "react";
import QuizBackArrow from "./_components/QuizBackArrow";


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
        <div className="flex flex-col pt-16 gap-4">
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
                    <div key={question._id ?? index}>
                        <p>{question.prompt}</p>
                        <ul>
                            {question.options.map((option, optIndex) => (
                                <li key={optIndex}>{option}</li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
        </div>
    );
}