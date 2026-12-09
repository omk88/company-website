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
        <div className="pt-16 border-b">
            <div className="flex flex-row gap-8 p-2">
                <QuizBackArrow />
                <div className="flex flex-col">
                    <span className="text-lg font-semibold">{quizData?.title}</span>
                    <span className="text-base text-muted-foreground">Quiz &middot; 5 min</span>
                </div>
            </div>
        </div>
    )
}