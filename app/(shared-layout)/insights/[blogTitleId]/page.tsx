import { cache } from "react";
import { Metadata } from "next";
import { redirect, RedirectType } from "next/navigation";
import { fetchQuery, preloadQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { SidebarProvider } from "@/components/ui/sidebar";
import { LeftSidebarControls } from "@/components/web/LeftSidebarControls";
import { RightSidebarArticles } from "@/components/web/RightSidebarArticles";
import { BlogContent } from "@/components/web/Blogs/BlogContent";
import { BlogStoreHydrator } from "@/components/web/BlogStoreHydrator";
import { MobileControls } from "./_components/MobileControls";
import ScrollToTop from "@/hooks/resetScroll";
import { ArticleProgressTracker } from "./_components/ArticleProgressTracker";

interface BlogPageProps {
  params: Promise<{ blogTitleId: string }>;
}

const getBlogData = cache(async (blogTitleId: string) => {
  return await fetchQuery(api.blogs.getBlogWithAuthorPosts, { blogTitleId });
});

export async function generateMetadata({ params }: BlogPageProps): Promise<Metadata> {
  const { blogTitleId } = await params;
  const blogData = await getBlogData(blogTitleId);

  if (!blogData?.blog) {
    return {
      title: "Post Not Found",
      robots: { index: false, follow: false },
    };
  }

  const { blog } = blogData;
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.taqtiq.tech";
  const postUrl = `${baseUrl}/insights/${blog.blogTitleId || blog._id}`;

  const rawImage = blog.imageUrlPng || blog.imageUrl;
  const imageUrl = rawImage?.startsWith("http")
    ? rawImage
    : `${baseUrl}${rawImage || "/noImage.png"}`;

  return {
    title: blog.title,
    description: blog.subtitle,
    alternates: {
      canonical: postUrl,
    },
    openGraph: {
      title: blog.title,
      description: blog.subtitle,
      url: postUrl,
      type: "article",
      publishedTime: new Date(blog._creationTime).toISOString(),
      authors: [blog.displayName || blog.username],
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: blog.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: blog.title,
      description: blog.subtitle,
      images: [imageUrl],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function BlogPage({ params }: BlogPageProps) {
  const { blogTitleId } = await params;

  const blogData = await getBlogData(blogTitleId);

  if (!blogData?.blog) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <h1 className="text-3xl font-bold text-red-500">Post not found</h1>
      </div>
    );
  }

  const { blog, series, authorPosts, interactionState } = blogData;

  if (blog.blogTitleId && blogTitleId !== blog.blogTitleId) {
    redirect(`/insights/${blog.blogTitleId}`, RedirectType.replace);
  }

  const preloadedComments = await preloadQuery(api.comments.getCommentsByBlog, {
    blogId: blog._id,
  });

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.taqtiq.tech";

  const schemaImage = blog.imageUrlPng || blog.imageUrl;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: blog.title,
    description: blog.subtitle,
    image: schemaImage ? [schemaImage] : [],
    datePublished: new Date(blog._creationTime).toISOString(),
    author: {
      "@type": "Person",
      name: blog.displayName || blog.username,
      image: blog.authorAvatarUrl,
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${baseUrl}/insights/${blog.blogTitleId || blog._id}`,
    },
  };

  return (
    <div>
      {/*<ScrollToTop />*/}
      <SidebarProvider className="bg-white dark:bg-zinc-950 w-full min-h-screen relative flex">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <BlogStoreHydrator blog={blog} />

        <div className="hidden md:flex">
          <LeftSidebarControls blog={blog} interactionState={interactionState} />
        </div>

        <main className="flex-1 min-w-0 md:px-0 px-1 pt-13.5 md:pt-16 pb-16">
          <div className="max-w-3xl mx-auto">
            <ArticleProgressTracker blogId={blog._id}>
              <BlogContent
                blog={blog}
                primarySeries={series ?? null}
                preloadedComments={preloadedComments}
              />
            </ArticleProgressTracker>
          </div>
        </main>

        <div className="hidden md:flex">
          <RightSidebarArticles
            username={blog.username}
            displayName={blog.displayName}
            blogs={authorPosts}
          />
        </div>

        <MobileControls blog={blog} interactionState={interactionState} />
      </SidebarProvider>
    </div>
  );
}