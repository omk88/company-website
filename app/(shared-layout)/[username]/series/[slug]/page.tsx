import { cache } from "react";
import { Metadata } from "next";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { SidebarProvider } from "@/components/ui/sidebar";
import { LeftSidebarArticleSeries } from "../../_components/LeftSidebarArticleSeries";
import { RightSidebarArticleSeries } from "../../_components/RightSidebarArticleSeries";
import { SeriesItems } from "../../_components/SeriesItems";
import { PurchaseSeriesBar } from "../../_components/PurchaseSeriesBar";
import { getServerAuth } from "@/lib/auth-server";

interface ArticleSeriesPageProps {
    params: Promise<{ slug: string; username: string }>;
}

const INITIAL_PAGE_SIZE = 7;

const getSeriesData = cache(async (slug: string, readerKey?: string) => {
    return await fetchQuery(api.series.getSeriesBySlug, { slug, readerKey });
});

const getInitialSeriesItemsData = cache(
    async (slug: string, readerKey?: string) => {
        return await fetchQuery(api.series.getPaginatedSeriesItemsBySlug, {
            slug,
            readerKey,
            paginationOpts: { numItems: INITIAL_PAGE_SIZE, cursor: null },
        });
    }
);

export async function generateMetadata({ params }: ArticleSeriesPageProps): Promise<Metadata> {
    const { slug, username } = await params;
    const series = await getSeriesData(slug);

    if (!series) {
        return {
            title: "Series Not Found",
            robots: { index: false, follow: false },
        };
    }

    const baseUrl = process.env.NODE_ENV === "development"
        ? "http://localhost:3000"
        : (process.env.NEXT_PUBLIC_SITE_URL || "https://www.taqtiq.tech");

    const seriesUrl = `${baseUrl}/${username}/series/${slug}`;

    const ogImageUrl = series.coverImagePngUrl || series.coverImageUrl || `${baseUrl}/noImage.png`;

    const publishedTime = new Date(series._creationTime).toISOString();

    return {
        title: series.title,
        description: series.description,
        alternates: {
            canonical: seriesUrl,
        },
        openGraph: {
            title: series.title,
            description: series.description,
            url: seriesUrl,
            type: "article",
            publishedTime: publishedTime,
            authors: [series.authorName],
            images: [
                {
                    url: ogImageUrl,
                    width: 1200,
                    height: 630,
                    alt: series.title,
                },
            ],
        },
        twitter: {
            card: "summary_large_image",
            title: series.title,
            description: series.description,
            images: [ogImageUrl],
        },
        robots: {
            index: true,
            follow: true,
        },
    };
}

export default async function ArticleSeriesPage({ params }: ArticleSeriesPageProps) {
    const { slug, username } = await params;
    
    const auth = await getServerAuth();
    const initialReaderKey = auth?.initialProfile?.userId;

    const [series, initialSeriesItems] = await Promise.all([
        getSeriesData(slug, initialReaderKey),
        getInitialSeriesItemsData(slug, initialReaderKey),
    ]);

    const baseUrl = process.env.NODE_ENV === "development"
        ? "http://localhost:3000"
        : (process.env.NEXT_PUBLIC_SITE_URL || "https://www.taqtiq.tech");

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: series?.title,
        description: series?.description,
        url: `${baseUrl}/${username}/series/${slug}`,
    };

    return (
        <div className={"min-h-screen w-full"}>
            {series && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
                />
            )}
            <SidebarProvider className="w-full min-h-screen flex-col md:flex-row">
                <aside
                    className="w-full md:w-[var(--sidebar-width)] md:block shrink-0 md:sticky md:top-16 md:h-[calc(100vh-4rem)] overflow-y-auto"
                    style={{ "--sidebar-width": "24rem" } as React.CSSProperties}
                >
                    <LeftSidebarArticleSeries series={series} />
                </aside>

                <div className="w-full md:flex-1 md:flex md:flex-row md:min-w-0 md:pt-16">
                    <div className="flex-1 min-w-0">
                        <SeriesItems
                            slug={slug}
                            initialReaderKey={initialReaderKey}
                            preloadedData={initialSeriesItems}
                        />
                    </div>

                    <aside
                        style={{ "--sidebar-width": "20rem" } as React.CSSProperties}
                        className="hidden md:block w-[20rem] shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto"
                    >
                        <RightSidebarArticleSeries series={series} />
                    </aside>
                </div>
            </SidebarProvider>

            <PurchaseSeriesBar series={series} />
        </div>
    );
}