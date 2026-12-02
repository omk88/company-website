"use client";

import { useMediaQuery } from "@/hooks/use-media-query";
import { ProfileHoverCard } from "../ProfileHoverCard";
import Image from "next/image";
import { ExtendedBlog } from "./BlogContent";
import { useMemo } from "react";
import { getGradientDataUrl } from "@/data/themes";

interface BlogNameProps {
    blog: ExtendedBlog;
    username: string;
    displayName: string | undefined;
    date: number;
    readTime: number | undefined;
    isVideo: boolean;
}

export function BlogName({ blog, username, displayName, date, readTime, isVideo }: BlogNameProps) {

    const isDesktop = useMediaQuery("(min-width: 768px)");
    const authorName = displayName || username;

    const authorAvatarUrl = useMemo(() => {
        if (blog.profilePicUrl && blog.profilePicUrl.trim().length > 0) {
            return blog.profilePicUrl;
        }
        if (!blog.themeName) {
            return null;
        }
        return getGradientDataUrl(blog.themeName, blog.avatarVariant ?? 0);
    }, [blog.profilePicUrl, blog.themeName, blog.avatarVariant]);

    if (isDesktop) {
        return (
            <div className="flex flex-row justify-between items-center w-full">
                <div className="flex flex-row items-center gap-1.5">
                    <div className="relative w-5 h-5 rounded-full overflow-hidden shrink-0">
                        <Image
                            src={authorAvatarUrl || ""}
                            alt={`${authorName}'s avatar`}
                            fill
                            sizes="20px"
                            className="object-cover"
                        />
                    </div>
                    <ProfileHoverCard authorUsername={username} displayName={displayName}>
                        <span className="text-base cursor-pointer">
                            {authorName}
                        </span>
                    </ProfileHoverCard>

                    <span>&middot;</span>

                    <time dateTime={new Date(date).toISOString()}>
                        {new Date(date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                        })}
                    </time>
                </div>

                {!isVideo && (
                    <span className="text-base text-zinc-500 font-medium">
                        {readTime} min read
                    </span>
                )}
            </div>
        )
    } else {
        return (
            <div>
                <div className="py-2 flex flex-row gap-1.5 items-center">
                    <div className="relative w-7 h-7 rounded-full overflow-hidden shrink-0">
                        <Image
                            src={authorAvatarUrl || ""}
                            alt={`${authorName}'s avatar`}
                            fill
                            sizes="20px"
                            className="object-cover"
                        />
                    </div>

                    <span className="text-lg">
                        {displayName || username}
                    </span>

                    <span>&middot;</span>

                    <time dateTime={new Date(date).toISOString()}>
                        {new Date(date).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                        })}
                    </time>
                </div>

                {!isVideo && (
                    <span className="text-lg text-zinc-500 font-medium">
                        {readTime} min read
                    </span>
                )}
            </div>
        )
    }
}