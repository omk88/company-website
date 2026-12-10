import { api } from "@/convex/_generated/api";
import { fetchQuery } from "convex/nextjs";
import { cache } from "react";
import QuizRunner from "./_components/QuizRunner";


interface QuizPageProps {
    params: Promise<{ slug: string }>;
}

const getQuizData = cache(async (slug: string) => {
    return await fetchQuery(api.quizzes.getQuizBySlug, { slug });
});

export default async function QuizPage({ params }: QuizPageProps) {
    const { slug } = await params;
    const quizData = await getQuizData(slug);

    return <QuizRunner quizData={quizData} />;
}