import { api } from '@/convex/_generated/api';
import { fetchQuery } from 'convex/nextjs';
import { MetadataRoute } from 'next';

export const revalidate = 86400;

interface SitemapBlog {
  slug: string;
  updatedAt: number;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://www.taqtiq.tech';

  let blogPosts: SitemapBlog[] = [];
  let usernames: string[] = [];

  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const fetchPromise = Promise.allSettled([
      fetchQuery(api.blogs.getSitemapBlogs, {}),
      fetchQuery(api.blogs.getSitemapUsernames, {}),
    ]);

    fetchPromise.catch(() => {});

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(
        () => reject(new Error('Sitemap fetch timed out after 7000ms')),
        7000
      );
    });

    const results = await Promise.race([fetchPromise, timeoutPromise]);

    const [blogsResult, usernamesResult] = results;

    if (blogsResult.status === 'fulfilled' && Array.isArray(blogsResult.value)) {
      blogPosts = blogsResult.value;
    } else if (blogsResult.status === 'rejected') {
      console.error('Failed to fetch sitemap blogs:', blogsResult.reason);
    }

    if (usernamesResult.status === 'fulfilled' && Array.isArray(usernamesResult.value)) {
      usernames = usernamesResult.value;
    } else if (usernamesResult.status === 'rejected') {
      console.error('Failed to fetch sitemap usernames:', usernamesResult.reason);
    }
  } catch (error) {
    console.error(
      'Error fetching sitemap data (falling back to static routes):',
      error
    );
  } finally {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  }

  const blogUrls: MetadataRoute.Sitemap = blogPosts.map((post) => ({
    url: `${baseUrl}/insights/${post.slug}`,
    lastModified: new Date(post.updatedAt),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const profileUrls: MetadataRoute.Sitemap = usernames.map((username) => ({
    url: `${baseUrl}/${username}`,
    changeFrequency: 'monthly',
    priority: 0.6,
  }));

  const staticPaths = [
    '',
    '/about',
    '/contact',
    '/insights',
    '/sign-in',
    '/solutions',
    '/rules',
    '/terms-and-conditions',
    '/privacy-policy',
    '/inbox',
    '/create-blog',
    '/cookie-policy',
    '/careers',
  ];

  const routes: MetadataRoute.Sitemap = staticPaths.map((route) => ({
    url: `${baseUrl}${route}`,
    changeFrequency: 'monthly',
    priority: route === '' ? 1.0 : 0.5,
  }));

  return [...routes, ...blogUrls, ...profileUrls];
}