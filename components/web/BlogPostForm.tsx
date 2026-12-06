"use client";

import { Controller, useForm, useWatch, Control } from "react-hook-form";
import { FieldGroup, Field } from "../ui/field";
import { toast } from "sonner";
import { useState, useRef, useEffect, useMemo, memo, useDeferredValue } from "react";
import { cn } from "@/lib/utils";
import { api } from "@/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { Badge } from "../ui/badge";
import { Checkbox } from "../ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Separator } from "../ui/separator"; 
import { Id } from "@/convex/_generated/dataModel";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { AlertCircle, Check, ChevronDown, Image, Loader2, Paperclip, X } from "lucide-react";
import imageCompression from "browser-image-compression";
import { FunctionReturnType } from "convex/server";
import { MarkdownTextEditor } from "./MarkdownTextEditor";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { Button } from "../ui/button";
import { useCurrentUser } from "@/app/ConvexClientProvider";
import { TAGS } from "@/app/constants/tags";

import { CodeBlock } from "../../app/(shared-layout)/insights/[blogTitleId]/_components/CodeBlock";
import rehypeHighlight from "rehype-highlight";
import { createLowlight } from "lowlight";
import js from "highlight.js/lib/languages/javascript";
import ts from "highlight.js/lib/languages/typescript";
import "highlight.js/styles/github-dark.css";
import { useBlogStore } from "@/stores/useBlogStore";
import { ScrollArea } from "../ui/scroll-area";
import { useBlogDraft } from "@/hooks/useBlogDraft";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useGuardedMutation } from "@/hooks/useGuardedMutation";
import { BlogImage } from "./BlogImage";
import remarkGfm from "remark-gfm";
import { MarkdownTable, MarkdownTableBody, MarkdownTableCell, MarkdownTableHead, MarkdownTableHeader, MarkdownTableRow } from "@/app/(shared-layout)/insights/[blogTitleId]/_components/MarkdownTable";
import { getGradientDataUrl } from "@/data/themes";

const lowlight = createLowlight();
lowlight.register("javascript", js);
lowlight.register("js", js);
lowlight.register("typescript", ts);
lowlight.register("ts", ts);

interface BlogFormValues {
    title: string;
    subtitle: string;
    content: string;
    author: string;
    tags: string[];
    storageId?: string;
    coverImage?: File | string | null;
}

export type User = FunctionReturnType<typeof api.auth.getCurrentUser>;

const SPECIAL_TERMS: Record<string, string> = {
  javascript: "JavaScript",
  typescript: "TypeScript",
  github: "GitHub",
  reactjs: "ReactJS",
  nodejs: "Node.js",
  graphql: "GraphQL",
  html: "HTML",
  css: "CSS",
  api: "API",
  ui: "UI",
  ux: "UX",
  "object-oriented": "Object-Oriented"
};

export function toTitleCase(str: string): string {
  if (!str) return "";
  
  const minorWords = new Set([
    'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 
    'if', 'in', 'nor', 'of', 'on', 'or', 'so', 'the', 'to', 'up', 'yet'
  ]);
  
  return str
    .split(' ')
    .map((word, index, wordsArray) => {
      if (!word) return word;

      const protectedMatch = word.match(/^\{\{\{(.+?)\}\}\}(.*)$/);
      if (protectedMatch) {
        return protectedMatch[1] + protectedMatch[2];
      }

      const cleanWord = word.replace(/[^a-z0-9-]/gi, "").toLowerCase();
      const punctuation = word.replace(/[a-z0-9-]/gi, "");

      if (SPECIAL_TERMS[cleanWord]) {
        return SPECIAL_TERMS[cleanWord] + punctuation;
      }

      if (cleanWord.includes('-')) {
        const capitalizedHyphenated = cleanWord
          .split('-')
          .map(part => part.charAt(0).toUpperCase() + part.slice(1))
          .join('-');
        return capitalizedHyphenated + punctuation;
      }

      const isFirstWord = index === 0;
      const isLastWord = index === wordsArray.length - 1;
      const isMinor = minorWords.has(cleanWord);

      if (isFirstWord || isLastWord || !isMinor) {
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      }

      return word.toLowerCase();
    })
    .join(' ');
}

export const CAROUSEL_TOKEN_REGEX = /^CAROUSELBLOCKTOKEN(\d+)END$/;

export function extractCarouselMarkdown(markdown: string) {
  const carouselBlocks: string[] = [];
  const regex =
    /(^|\r?\n):::carousel[^\S\r\n]*\r?\n([\s\S]*?)\r?\n:::[ \t]*(?=\r?\n|$)/gi;

  const markdownWithTokens = markdown.replace(
    regex,
    (fullMatch, leadingNewline: string) => {
      const block = fullMatch.slice(leadingNewline.length).trim();
      const idx = carouselBlocks.length;
      carouselBlocks.push(block);
      return `${leadingNewline}\n\nCAROUSELBLOCKTOKEN${idx}END\n\n`;
    }
  );

  return { markdownWithTokens, carouselBlocks };
}

const YOUTUBE_TOKEN_REGEX = /^@@YOUTUBE_BLOCK_(\d+)@@$/;
const STANDALONE_YT_LINE_REGEX =
  /^\s*<?(https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[\w-]{11}(?:[&?][^\s>]*)?)>?\s*$/gm;

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && /^[\w-]{11}$/.test(id) ? id : null;
    }

    if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") {
        const id = parsed.searchParams.get("v");
        return id && /^[\w-]{11}$/.test(id) ? id : null;
      }
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts") {
        return parts[1] && /^[\w-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function YouTubeEmbed({ videoId }: { videoId: string }) {
  return (
    <div className="my-6 aspect-video w-full overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${videoId}`}
        title="YouTube video player"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        className="h-full w-full border-0"
      />
    </div>
  );
}

export function extractYouTubeMarkdown(markdown: string) {
  const youtubeIds: string[] = [];

  const updated = markdown.replace(STANDALONE_YT_LINE_REGEX, (fullMatch, url) => {
    const videoId = extractYouTubeVideoId(url);
    if (!videoId) return fullMatch;

    const index = youtubeIds.length;
    youtubeIds.push(videoId);
    return `\n\n@@YOUTUBE_BLOCK_${index}@@\n\n`;
  });

  return { markdownWithYouTube: updated, youtubeIds };
}

export const MemoizedMarkdown = memo(function MemoizedMarkdown({
  content,
}: {
  content: string;
}) {
  const { markdownWithTokens, carouselBlocks, youtubeIds } = useMemo(() => {
    const { markdownWithYouTube, youtubeIds: extractedIds } =
      extractYouTubeMarkdown(content);
    const { markdownWithTokens: processedMarkdown, carouselBlocks: blocks } =
      extractCarouselMarkdown(markdownWithYouTube);

    return {
      markdownWithTokens: processedMarkdown,
      carouselBlocks: blocks,
      youtubeIds: extractedIds,
    };
  }, [content]);

  return (
    <div className="prose prose-neutral dark:prose-invert max-w-none text-base leading-relaxed text-neutral-800 dark:text-neutral-200 w-full min-w-0 [&_p]:break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { lowlight }]]}
        components={{
          pre: CodeBlock,
          table: MarkdownTable,
          thead: MarkdownTableHeader,
          tbody: MarkdownTableBody,
          tr: MarkdownTableRow,
          th: MarkdownTableHead,
          td: MarkdownTableCell,
          code({ className, children, node, ...props }: any) {
            const isInline = !node?.parent || node?.parent?.tagName !== "pre";

            if (isInline) {
              return (
                <code
                  className="px-1.5 py-0.5 rounded-md bg-neutral-900 border border-neutral-800 text-neutral-200 font-mono text-sm font-normal before:content-none after:content-none"
                  {...props}
                >
                  {children}
                </code>
              );
            }

            return (
              <code className={className} {...props}>
                {children}
              </code>
            );
          },
          p({ children, ...props }) {
            const rawText =
              typeof children === "string"
                ? children.trim()
                : Array.isArray(children) &&
                    children.length === 1 &&
                    typeof children[0] === "string"
                  ? children[0].trim()
                  : "";

            const carouselMatch = rawText.match(CAROUSEL_TOKEN_REGEX);
            if (carouselMatch) {
              const block = carouselBlocks[Number(carouselMatch[1])];
              if (block) {
                return <BlogImage carouselBlock={block} />;
              }
            }

            const ytMatch = rawText.match(YOUTUBE_TOKEN_REGEX);
            if (ytMatch) {
              const videoId = youtubeIds[Number(ytMatch[1])];
              if (videoId) {
                return <YouTubeEmbed videoId={videoId} />;
              }
            }

            return <p {...props}>{children}</p>;
          },
          img({ src, alt, ...props }) {
            return <BlogImage src={src} alt={alt} {...props} />;
          },
        }}
      >
        {markdownWithTokens}
      </ReactMarkdown>
    </div>
  );
});

export const LivePostPreview = memo(function LivePostPreview({
  control,
  previewImage,
}: {
  control: Control<BlogFormValues>;
  previewImage: string | null;
}) {
  const title = useWatch({ control, name: "title" }) || "";
  const subtitle = useWatch({ control, name: "subtitle" }) || "";
  const content = useWatch({ control, name: "content" }) || "";

  const deferredContent = useDeferredValue(content);

  const formattedTitle = title ? toTitleCase(title) : "";
  const currentUser = useCurrentUser();

  const authorName =
    currentUser?.profile?.displayName ||
    currentUser?.profile?.username ||
    "User";

    const profilePic = useMemo(() => {
        const rawUrl = currentUser?.profile?.profilePicUrl;
        if (rawUrl && rawUrl.trim().length > 0) {
            return rawUrl;
        }
        if (!currentUser?.profile?.themeName) {
            return null;
        }
        return getGradientDataUrl(currentUser?.profile?.themeName, currentUser?.profile?.avatarVariant || 0);
        }, [
            currentUser?.profile?.profilePicUrl,
            currentUser?.profile?.themeName,
            currentUser?.profile?.avatarVariant || 0,
    ]);

  const [currentDate, setCurrentDate] = useState<string>("");

  useEffect(() => {
    const formatted = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    setCurrentDate(formatted.charAt(0).toUpperCase() + formatted.slice(1));
  }, []);

  const readTime = useMemo(() => {
    if (!deferredContent.trim()) return "0 sec read";

    const plainText = deferredContent
      .replace(/<[^>]*>/g, " ")
      .replace(/[#*`_~[\]()]/g, " ");

    const words = plainText.trim().split(/\s+/).filter(Boolean).length;
    const totalSeconds = Math.ceil((words / 200) * 60);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return minutes < 1 ? `${seconds} sec read` : `${minutes} min read`;
  }, [deferredContent]);

  return (
    <div className="w-full min-w-0">
      <div className="w-full min-w-0">
        <div className="relative w-full h-[240px] mb-2 overflow-hidden rounded-lg flex items-center justify-center border bg-zinc-50 dark:bg-zinc-900">
          {previewImage ? (
            <img
              src={previewImage}
              alt="Cover preview"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="text-muted-foreground">
              <Image className="h-6 w-6 stroke-[1.5]" />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-sm text-zinc-600 dark:text-zinc-400 font-normal my-4">
          <div className="flex items-center gap-2">
            {profilePic ? (
              <img
                src={profilePic}
                alt={authorName}
                className="w-5 h-5 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-zinc-200 dark:bg-zinc-700 shrink-0 flex items-center justify-center text-[10px] font-bold">
                {authorName.charAt(0).toUpperCase()}
              </div>
            )}

            <span>{authorName}</span>
            {currentDate && (
              <>
                <span>&middot;</span>
                <span>{currentDate}</span>
              </>
            )}
          </div>

          <span className="text-xs sm:text-sm text-zinc-500 font-medium">
            {readTime}
          </span>
        </div>

        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950 dark:text-neutral-50 line-clamp-3">
            {formattedTitle}
          </h1>
          {subtitle && (
            <p className="text-lg text-neutral-600 dark:text-neutral-400 font-medium">
              {subtitle}
            </p>
          )}
        </div>

        {deferredContent.trim() && <Separator className="my-4" />}

        <div className="w-full min-w-0 overflow-hidden flex-1">
          <MemoizedMarkdown content={deferredContent} />
        </div>
      </div>
    </div>
  );
});

export default function BlogPostForm() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [selectedImage, setSelectedImage] = useState<File | null>(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const userData = useCurrentUser();
    const selectedBlog = useBlogStore((state) => state.selectedBlog);
    const setSelectedBlog = useBlogStore((state) => state.setSelectedBlog);
    const activeDraft = useBlogStore((state) => state.activeDraft);
    const clearStore = useBlogStore((state) => state.clearStore);

    const isDesktop = useMediaQuery("(min-width: 768px)");

    const isEditing = Boolean(selectedBlog?._id);

    const createBlog = useGuardedMutation(api.blogs.createPost);
    const updateBlog = useGuardedMutation(api.blogs.updatePost);
    const generateUploadUrl = useMutation(api.blogs.generateUploadUrl);

    const { control, handleSubmit, watch, clearErrors, formState: { errors }, reset, setValue } = useForm<BlogFormValues>({
        defaultValues: { title: "", subtitle: "", content: "", author: "", tags: [], coverImage: null }
    });

    const currentStorageId = 
        watch("storageId") || 
        selectedBlog?.storageId || 
        activeDraft?.storageId || 
        null;

    const resolvedImageUrl = useQuery(
        api.blogs.getStorageUrl,
        currentStorageId ? { storageId: currentStorageId } : "skip"
    );

    useEffect(() => {
        if (selectedImage) return;

        if (resolvedImageUrl) {
            setImagePreviewUrl(resolvedImageUrl);
        } else if (!currentStorageId) {
            setImagePreviewUrl(null);
        }
    }, [resolvedImageUrl, selectedImage, currentStorageId]);

    const { clearDraft } = useBlogDraft(
        watch,
        isEditing,
        userData?.userId,
        activeDraft?._id
    );

    const errorCount = Object.keys(errors).length;
    const hasErrors = errorCount > 0;

    useEffect(() => {
        if (selectedBlog) {
            reset({
                title: selectedBlog.title,
                subtitle: selectedBlog.subtitle || "",
                content: selectedBlog.content,
                author: selectedBlog.author,
                tags: selectedBlog.tags || [],
                coverImage: selectedBlog.storageId || null,
            });
            setImagePreviewUrl(selectedBlog.imageUrl || null);
            setSelectedImage(null);
        } else if (activeDraft) {
            reset({
                title: activeDraft.title || "",
                subtitle: activeDraft.subtitle || "",
                content: activeDraft.content || "",
                tags: activeDraft.tags || [],
                coverImage: activeDraft.storageId || null
            });
            setImagePreviewUrl(activeDraft.imageUrl || null);
            setSelectedImage(null);
        } else {
            reset({ title: "", subtitle: "", content: "", author: "", tags: [], coverImage: null });
            clearImage(); 
        }
    }, [selectedBlog, activeDraft, reset]);

    const clearImage = () => {
        setSelectedImage(null);
        setImagePreviewUrl(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    const getCounterColor = (length: number) => {
        if (length < 25) return "text-destructive";
        if (length < 50) return "text-amber-500 dark:text-amber-400";
        return "text-emerald-500 dark:text-emerald-400";
    };

    const convertImageToPngFile = async (file: File): Promise<File> => {
        return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
            const fileContent = event.target?.result as string;
            let processedContent = fileContent;
            let svgWidth = 1200;
            let svgHeight = 630;

            if (file.type === "image/svg+xml" || file.name.endsWith(".svg")) {
                const viewBoxMatch = processedContent.match(/viewBox\s*=\s*["']([\d\s.-]+)["']/i);
                if (viewBoxMatch) {
                const parts = viewBoxMatch[1].trim().split(/[\s,]+/);
                if (parts.length === 4) {
                    svgWidth = parseFloat(parts[2]) || 1200;
                    svgHeight = parseFloat(parts[3]) || 630;
                }
                }

                if (!processedContent.includes('fill="#ffffff"') && !processedContent.includes('fill="white"')) {
                processedContent = processedContent.replace(
                    /(<svg[^>]*>)/i,
                    `$1<rect width="${svgWidth}" height="${svgHeight}" fill="#ffffff"/>`
                );
                }
            }

            const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(processedContent)}`;
            const img = new window.Image();
            img.crossOrigin = "anonymous";

            img.onload = () => {
                try {
                const canvas = document.createElement("canvas");
                canvas.width = file.type === "image/svg+xml" || file.name.endsWith(".svg") ? svgWidth : (img.naturalWidth || 1200);
                canvas.height = file.type === "image/svg+xml" || file.name.endsWith(".svg") ? svgHeight : (img.naturalHeight || 630);

                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    reject(new Error("Could not create canvas context"));
                    return;
                }

                ctx.fillStyle = "#ffffff";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                canvas.toBlob((pngBlob) => {
                    if (!pngBlob) {
                    reject(new Error("Failed to convert image to PNG blob"));
                    return;
                    }
                    const pngFileName = file.name.replace(/\.[^/.]+$/, "") + ".png";
                    const pngFile = new File([pngBlob], pngFileName, { type: "image/png" });
                    resolve(pngFile);
                }, "image/png");
                } catch (err) {
                reject(err);
                }
            };

            img.onerror = () => reject(new Error("Failed to load image into canvas"));
            img.src = dataUrl;
            } catch (err) {
            reject(err);
            }
        };
        reader.onerror = (err) => reject(err);
        reader.readAsText(file);
        });
    };

    const onSubmit = async (data: BlogFormValues) => {
        if (!userData?.userId) {
            toast.error("User session not found. Please log in.");
            return;
        }

        const hasExistingImage = Boolean(selectedBlog?.imageUrl || activeDraft?.imageUrl);

        if (!selectedImage && !hasExistingImage) {
            toast.error("Please upload a cover image from your computer.");
            return;
        }

        setIsLoading(true);

        const postType = userData.email?.endsWith("@taqtiq.tech") ? "team" : "community";

        try {
            let storageId = selectedBlog?.storageId || activeDraft?.storageId || "";
            let storageIdPng = selectedBlog?.storageIdPng || activeDraft?.storageIdPng || "";
            const formattedTitle = toTitleCase(data.title);

            if (selectedImage) {
                const isSvg = 
                    selectedImage.type === "image/svg+xml" ||
                    selectedImage.name.toLowerCase().endsWith(".svg");

                let fileToUpload: File = selectedImage;

                if (!isSvg) {
                    const options = {
                        maxSizeMB: 1.0,
                        maxWidthOrHeight: 1920,
                        useWebWorker: true,
                        fileType: "image/webp" as const,
                        initialQuality: 0.85,
                    };

                    fileToUpload = (await imageCompression(selectedImage, options)) as File;
                }

                const uploadUrl1 = await generateUploadUrl();
                const result1 = await fetch(uploadUrl1, {
                    method: "POST",
                    headers: { "Content-Type": fileToUpload.type },
                    body: fileToUpload,
                });

                if (!result1.ok) throw new Error("Failed to upload cover image.");
                const resJson1 = await result1.json();
                storageId = resJson1.storageId;

                const pngFile: File = isSvg
                    ? await convertImageToPngFile(selectedImage)
                    : selectedImage;

                const uploadUrl2 = await generateUploadUrl();

                const result2 = await fetch(uploadUrl2, {
                    method: "POST",
                    headers: { "Content-Type": pngFile.type || "image/png" },
                    body: pngFile,
                });

                if (!result2.ok) throw new Error("Failed to upload Open Graph PNG cover image.");
                const resJson2 = await result2.json();
                storageIdPng = resJson2.storageId;
            }

            let result;
            if (selectedBlog?._id) {
                result = await updateBlog({
                    blogId: selectedBlog._id as Id<"blogs">,
                    title: formattedTitle,
                    subtitle: data.subtitle,
                    content: data.content,
                    author: userData.userId,
                    displayName: userData.profile?.displayName,
                    username: String(userData?.profile?.username || ""),
                    tags: data.tags,
                    storageId: storageId,
                    storageIdPng: storageIdPng,
                });
            } else {
                result = await createBlog({
                    title: formattedTitle,
                    subtitle: data.subtitle,
                    content: data.content,
                    author: userData.userId,
                    displayName: userData.profile?.displayName,
                    username: userData?.profile?.username || "",
                    authorAvatarUrl: userData.profile?.profilePicUrl || undefined,
                    tags: data.tags,
                    storageId: storageId,
                    storageIdPng: storageIdPng,
                    postType: postType,
                });
            }

            if (result === undefined) return;

            toast.success(
                selectedBlog?._id
                    ? "Blog article updated successfully!"
                    : "Blog article published successfully!"
            );

            if (!selectedBlog?._id) {
                await clearDraft();
            }

            try {
                await fetch("/api/revalidate", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        tags: ["featured-blogs", "main-blogs", "morefrom-blogs", "trending-blogs"],
                    }),
                });
            } catch (err) {
                console.error("Background revalidation failure:", err);
            }

            clearImage();
            const targetBlogId = selectedBlog?.blogTitleId;

            reset();
            clearStore();

            router.push(targetBlogId ? `/insights/${targetBlogId}` : "/insights");
            router.refresh();

        } catch (error) {
            console.error(error);
            toast.error(error instanceof Error ? error.message : "Process interrupted.");
        } finally {
            setIsLoading(false);
        }
    };
    
    return (
            <div className="w-full min-h-full md:h-[calc(100dvh-4rem)] md:overflow-hidden">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-stretch h-full">
                    <ScrollArea className="w-full h-full sm:px-6">
                    <div
                        className={cn(
                            "relative w-full rounded-md md:my-4 md:border p-2 my-auto transition-colors",
                            hasErrors ? "border-destructive" : "border-border"
                        )}
                    >
                        <form id="blog-post-form" onSubmit={handleSubmit(onSubmit)}>
                            <FieldGroup className="gap-y-2">
                                <Controller
                                    name="coverImage"
                                    control={control}
                                    rules={{
                                        validate: (value) => {
                                            const hasExisting = Boolean(selectedBlog?.storageId || activeDraft?.storageId || selectedBlog?.imageUrl || activeDraft?.imageUrl);
                                            if (value || hasExisting) return true;
                                            return "A cover image is required";
                                        },
                                    }}
                                    render={({ field, fieldState }) => {
                                        const isInvalid = fieldState.invalid;
                                        const errorMessage = fieldState.error?.message;
                                        const hasExistingImage = Boolean(selectedBlog?.storageId || activeDraft?.storageId || selectedBlog?.imageUrl || activeDraft?.imageUrl);

                                        return (
                                            <Field className="w-full">
                                                <input
                                                    id="cover-image-upload"
                                                    ref={fileInputRef}
                                                    type="file"
                                                    accept="image/*"
                                                    disabled={isLoading}
                                                    className="hidden"
                                                    onChange={async (e) => {
                                                        if (e.target.files && e.target.files[0]) {
                                                            const file = e.target.files[0];
                                                            setSelectedImage(file);
                                                            setImagePreviewUrl(URL.createObjectURL(file));

                                                            try {
                                                                const compressedFile = (await imageCompression(file, {
                                                                    maxSizeMB: 1.0,
                                                                    maxWidthOrHeight: 1920,
                                                                    useWebWorker: true,
                                                                    fileType: "image/webp" as const,
                                                                    initialQuality: 0.85,
                                                                })) as File;

                                                                const uploadUrl = await generateUploadUrl();
                                                                const res = await fetch(uploadUrl, {
                                                                    method: "POST",
                                                                    headers: { "Content-Type": compressedFile.type },
                                                                    body: compressedFile,
                                                                });

                                                                if (!res.ok) throw new Error("Upload failed");
                                                                const { storageId } = await res.json();

                                                                setValue("storageId", storageId, { shouldValidate: true });
                                                                field.onChange(storageId);
                                                            } catch (err) {
                                                                toast.error("Failed to upload image preview.");
                                                            }
                                                        }
                                                    }}
                                                />

                                                <div className="relative flex items-center w-full">
                                                    <label
                                                        htmlFor="cover-image-upload"
                                                        className={cn(
                                                            "group flex items-center justify-between w-full h-8 pl-2.5 pr-8 rounded-md border-2 md:border md:p-2 p-5 border-input bg-background text-lg md:text-xs cursor-pointer hover:bg-accent/50 transition-all select-none relative",
                                                            "has-[button:hover]:bg-background",
                                                            !isInvalid &&
                                                                "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:border-transparent",
                                                            isInvalid &&
                                                                "border-destructive focus-within:ring-2 focus-within:ring-destructive focus-within:ring-offset-2 focus-within:border-transparent",
                                                            isLoading && "opacity-50 cursor-not-allowed pointer-events-none"
                                                        )}
                                                    >
                                                        <span className="flex flex-row items-center gap-1.5 text-muted-foreground group-hover:text-foreground group-has-[button:hover]:text-muted-foreground transition-colors truncate max-w-[75%]">
                                                            <Paperclip className="size-5 md:size-3.5 shrink-0 stroke-[1.5]" />
                                                            <span className="truncate">
                                                                {selectedImage
                                                                    ? selectedImage.name
                                                                    : hasExistingImage
                                                                    ? "Change cover image..."
                                                                    : "Cover image..."}
                                                            </span>
                                                        </span>

                                                        {imagePreviewUrl && (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.preventDefault();
                                                                    e.stopPropagation();
                                                                    clearImage();
                                                                    setValue("storageId", "", { shouldValidate: true });
                                                                    field.onChange(null);
                                                                }}
                                                                disabled={isLoading}
                                                                className={cn(
                                                                    "text-muted-foreground hover:text-foreground p-0.5 rounded-sm hover:bg-muted shrink-0 transition-colors relative z-10 cursor-pointer absolute",
                                                                    errorMessage ? "right-7" : "right-2"
                                                                )}
                                                                title="Remove image"
                                                            >
                                                                <X className="size-4.5 md:size-3.5 stroke-[2]" />
                                                            </button>
                                                        )}
                                                    </label>

                                                    {errorMessage && (
                                                        <TooltipProvider>
                                                            <Tooltip delayDuration={100}>
                                                                <TooltipTrigger asChild>
                                                                    <div className="absolute right-2 flex items-center justify-center text-destructive cursor-help z-10 pointer-events-auto">
                                                                        <AlertCircle className="h-4 w-4" />
                                                                    </div>
                                                                </TooltipTrigger>
                                                                <TooltipContent side="top" variant="destructive">
                                                                    <p>{errorMessage}</p>
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </TooltipProvider>
                                                    )}
                                                </div>
                                            </Field>
                                        );
                                    }}
                                />

                                <Controller
                                    name="title"
                                    control={control}
                                    rules={{ 
                                        required: "A blog title is required", 
                                        minLength: { value: 6, message: "Title must be at least 6 characters" } 
                                    }}
                                        render={({ field, fieldState }) => (
                                            <Field>
                                                <div className="relative flex items-center w-full">
                                                    <div
                                                        className={cn(
                                                            "relative flex items-center w-full h-12 md:h-8 rounded-md border-2 md:border border-input bg-background overflow-hidden transition-all",
                                                            "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:border-transparent",
                                                            fieldState.invalid && "border-destructive focus-within:ring-destructive",
                                                            isLoading && "opacity-50 pointer-events-none"
                                                        )}
                                                    >
                                                    <input
                                                        aria-invalid={fieldState.invalid}
                                                        placeholder="Title"
                                                        type="text"
                                                        disabled={isLoading}
                                                        className="w-full h-full bg-transparent pl-2.5 pr-14 text-lg md:text-xs md:placeholder:text-xs focus:outline-none"
                                                        {...field}
                                                    />

                                                    {field.value && (
                                                        <button
                                                            type="button"
                                                            disabled={isLoading}
                                                            onClick={() => field.onChange("")}
                                                            className={cn(
                                                                "absolute text-muted-foreground hover:text-foreground p-0.5 rounded-sm hover:bg-muted cursor-pointer transition-colors",
                                                                fieldState.invalid ? "right-7" : "right-2"
                                                            )}
                                                        >
                                                            <X className="size-4.5 md:size-3.5 stroke-[2]" />
                                                        </button>
                                                    )}

                                                    {fieldState.error && (
                                                        <TooltipProvider>
                                                            <Tooltip delayDuration={100}>
                                                                <TooltipTrigger asChild>
                                                                    <div className="absolute right-2 flex items-center justify-center text-destructive cursor-help">
                                                                        <AlertCircle className="h-4 w-4" />
                                                                    </div>
                                                                </TooltipTrigger>
                                                                <TooltipContent 
                                                                        side="top"
                                                                        variant="destructive"
                                                                    >
                                                                        <p>{fieldState.error.message}</p>
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </TooltipProvider>
                                                    )}
                                                </div>
                                            </div>
                                        </Field>
                                    )}
                                />

                                <Controller
                                    name="subtitle"
                                    control={control}
                                    rules={{ 
                                        required: "A summary is required", 
                                        minLength: { value: 50, message: "Summary must be at least 50 characters" } 
                                    }}
                                    render={({ field, fieldState }) => {
                                        const currentLength = field.value?.length || 0;
                                        const minLength = 50;
                                        const isMet = currentLength >= minLength;

                                        return (
                                            <Field>
                                                <div
                                                    className={cn(
                                                        "relative flex flex-col w-full rounded-md border-2 md:border border-input bg-background overflow-hidden transition-all",
                                                        "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:border-transparent",
                                                        fieldState.invalid && "border-destructive focus-within:ring-destructive",
                                                        isLoading && "opacity-50 pointer-events-none"
                                                    )}
                                                >
                                                    <textarea
                                                        aria-invalid={fieldState.invalid}
                                                        placeholder="Summary"
                                                        rows={2}
                                                        disabled={isLoading}
                                                        className="w-full bg-transparent p-3 pr-14 text-lg md:text-xs md:placeholder:text-xs focus:outline-none resize-y min-h-[40px]"
                                                        {...field}
                                                    />

                                                    {field.value && (
                                                        <button
                                                            type="button"
                                                            disabled={isLoading}
                                                            onClick={() => field.onChange("")}
                                                            className={cn(
                                                                "absolute top-2.5 text-muted-foreground hover:text-foreground p-0.5 rounded-sm hover:bg-muted cursor-pointer transition-colors z-10",
                                                                fieldState.invalid ? "right-12" : "right-7"
                                                            )}
                                                        >
                                                            <X className="size-4.5 md:size-3.5 stroke-[2]" />
                                                        </button>
                                                    )}

                                                    {fieldState.error && (
                                                        <TooltipProvider>
                                                            <Tooltip delayDuration={100}>
                                                                <TooltipTrigger asChild>
                                                                <div className="absolute top-2.5 right-2 flex items-center justify-center text-destructive cursor-help z-10">
                                                                    <AlertCircle className="h-4 w-4" />
                                                                </div>
                                                                </TooltipTrigger>
                                                                <TooltipContent side="top" variant="destructive">
                                                                <p>{fieldState.error.message}</p>
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </TooltipProvider>
                                                    )}

                                                    <div className="flex items-center justify-end px-2.5 py-1 bg-muted/20 border-t-2 md:border-t border-border/40 text-base md:text-[10px]">
                                                        <span className={cn("font-mono transition-colors", getCounterColor(currentLength))}>
                                                            {isMet ? (
                                                                <span>✓ {currentLength}</span>
                                                            ) : (
                                                                <span>{currentLength}/{minLength}</span>
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>
                                            </Field>
                                        );
                                    }}
                                />

                                <Controller
                                    name="tags"
                                    control={control}
                                    rules={{
                                        validate: (value) =>
                                        value && value.length > 0 ? true : "Please select at least one tag",
                                    }}
                                    render={({ field, fieldState }) => {
                                        const value = field.value || [];
                                        const isInvalid = fieldState.invalid;
                                        const errorMessage = fieldState.error?.message;

                                        const toggleTag = (tag: string) => {
                                        const newValue = value.includes(tag)
                                            ? value.filter((t) => t !== tag)
                                            : [...value, tag];
                                        field.onChange(newValue);
                                        };

                                        return (
                                            <Field>
                                                <Popover>
                                                    <PopoverTrigger asChild disabled={isLoading}>
                                                        <div
                                                            className={cn(
                                                                "flex h-12 md:h-8 w-full flex-wrap gap-1 rounded-md border-2 md:border border-input bg-background px-2.5 py-1 text-sm md:text-xs cursor-pointer items-center justify-between relative transition-all",
                                                                !isInvalid &&
                                                                "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:border-transparent",
                                                                isInvalid &&
                                                                "border-destructive focus-within:ring-2 focus-within:ring-destructive focus-within:ring-offset-2 focus-within:border-transparent"
                                                                )}
                                                            >
                                                            {value.length === 0 ? (
                                                                <span className="text-muted-foreground text-lg md:text-xs">Tags...</span>
                                                            ) : (
                                                                <div className="flex flex-wrap gap-1 pr-14">
                                                                    {value.map((tag) => (
                                                                        <Badge
                                                                            key={tag}
                                                                            variant="secondary"
                                                                            className="text-base md:text-[11px] px-1.5 py-0 h-7 md:h-5 font-normal capitalize"
                                                                        >
                                                                            {tag}
                                                                        </Badge>
                                                                    ))}
                                                                </div>
                                                            )}

                                                            <div className="flex items-center space-x-1 absolute right-2.5 top-1/2 -translate-y-1/2 shrink-0">
                                                                {value.length > 0 && (
                                                                    <button
                                                                        type="button"
                                                                        disabled={isLoading}
                                                                        onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        field.onChange([]);
                                                                        }}
                                                                        className="text-muted-foreground hover:text-foreground p-0.5 rounded-sm hover:bg-muted cursor-pointer transition-colors"
                                                                        title="Clear tags"
                                                                    >
                                                                        <X className="size-4.5 md:size-3 stroke-[2]" />
                                                                    </button>
                                                                )}

                                                                <ChevronDown className="text-muted-foreground size-4.5 md:size-3.5 stroke-[2]" />

                                                                {errorMessage && (
                                                                    <TooltipProvider>
                                                                        <Tooltip delayDuration={100}>
                                                                            <TooltipTrigger asChild>
                                                                                <div className="flex items-center justify-center text-destructive cursor-help">
                                                                                    <AlertCircle className="h-3.5 w-3.5" />
                                                                                </div>
                                                                            </TooltipTrigger>
                                                                            <TooltipContent side="top" variant="destructive">
                                                                                <p>{errorMessage}</p>
                                                                            </TooltipContent>
                                                                        </Tooltip>
                                                                    </TooltipProvider>
                                                                )}

                                                            </div>
                                                        </div>
                                                    </PopoverTrigger>
                                                    <PopoverContent className="w-fit p-2" align="start">
                                                        <div className="space-y-1">
                                                            {TAGS.map((tag) => (
                                                                <div
                                                                key={tag}
                                                                className="flex items-center space-x-2 p-1.5 hover:bg-muted rounded-md cursor-pointer"
                                                                onClick={() => toggleTag(tag)}
                                                                >
                                                                <Checkbox
                                                                    checked={value.includes(tag)}
                                                                    onCheckedChange={() => toggleTag(tag)}
                                                                />
                                                                <span className="text-xs font-medium select-none cursor-pointer capitalize">
                                                                    {tag}
                                                                </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </PopoverContent>
                                                </Popover>
                                            </Field>
                                        );
                                    }}
                                />

                                <Controller
                                    name="content"
                                    control={control}
                                    rules={{ 
                                        required: "Blog content cannot be empty",
                                        minLength: { value: 500, message: "Blog content must be at least 500 characters" }
                                    }}
                                    render={({ field, fieldState }) => (
                                        <Field className="w-full">
                                            <MarkdownTextEditor
                                                value={field.value || ""}
                                                onChange={field.onChange}
                                                onBlur={field.onBlur}
                                                disabled={isLoading}
                                                error={fieldState.invalid}
                                                errorMessage={fieldState.error?.message}
                                            />
                                        </Field>
                                    )}
                                />

                                <div className="flex items-center justify-end gap-4">
                                    {hasErrors && (
                                        <div className="flex flex-row items-center justify-center gap-1">
                                            <TooltipProvider>
                                                <Tooltip delayDuration={200}>
                                                    <TooltipTrigger asChild>
                                                        <span className="text-xs text-destructive underline decoration-dotted underline-offset-2 cursor-help font-medium">
                                                            {errorCount} {errorCount === 1 ? "error" : "errors"} found
                                                        </span>
                                                    </TooltipTrigger>
                                                    <TooltipContent 
                                                            side="top" 
                                                            variant="destructive" 
                                                            className="w-auto max-w-none whitespace-nowrap"
                                                        >
                                                        <ul className="list-disc list-inside space-y-1 text-xs">
                                                            {Object.entries(errors).map(([fieldName, error]) => {
                                                                const message = (error as { message?: string })?.message;
                                                                if (!message) return null;

                                                                return (
                                                                    <li key={fieldName}>
                                                                        <span className="font-semibold capitalize">{fieldName}:</span> {message}
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                    </TooltipContent>
                                                </Tooltip>
                                            </TooltipProvider>

                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => clearErrors()}
                                                className="h-6 w-6 p-0 hover:bg-destructive/10 rounded-sm cursor-pointer transition-colors"
                                            >
                                                <Check className="h-3.5 w-3.5 stroke-[2] text-destructive" />
                                            </Button>
                                        </div>
                                    )}
                                    
                                    <div className="hidden md:flex">
                                        <Button
                                            type="submit"
                                            disabled={isLoading}
                                            className={cn(
                                                "inline-flex items-center justify-center rounded-md text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none bg-neutral-900 text-neutral-50 hover:bg-neutral-900/90 dark:bg-neutral-50 dark:text-neutral-900 dark:hover:bg-neutral-50/90 p-2 w-full sm:w-auto cursor-pointer",
                                                isLoading && "cursor-not-allowed opacity-70"
                                            )}
                                        >
                                            {isLoading ? (
                                                <>
                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                    {selectedBlog ? "Updating" : "Publishing"}
                                                </>
                                            ) : (
                                                selectedBlog ? "Update Post" : "Publish Post"
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </FieldGroup>
                        </form>
                    </div>
                </ScrollArea>

                <div className="hidden lg:flex items-stretch justify-center h-full">
                    <Separator orientation="vertical" className="h-full w-[1px]" />
                </div>

                {isDesktop && (
                    <ScrollArea className="w-full my-4 sm:px-6 overflow-y-auto h-[calc(100%-2rem)] min-h-0 min-w-0 max-w-full">
                        <div className="w-full min-w-0 overflow-hidden">
                            <LivePostPreview control={control} previewImage={imagePreviewUrl} />
                        </div>
                    </ScrollArea>
                )}
            </div>
        </div>
    );
}