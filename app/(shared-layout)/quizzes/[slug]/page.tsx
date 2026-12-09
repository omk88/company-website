

interface QuizPageProps {
  params: Promise<{ slug: string }>;
}

export default async function QuizPage({ params }: QuizPageProps) {
    const { slug } = await params;

    return (
        <div className="pt-16">
            <span>{slug}</span>
        </div>
    )
}