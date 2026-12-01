"use client";

import { useMediaQuery } from "@/hooks/use-media-query";
import { formatSmartDate, ProfileHoverCard } from "./ProfileHoverCard";
import Image from "next/image";
import { useMemo } from "react";
import { getGradientDataUrl } from "@/data/themes";

interface CommentNameProps {
    username: string;
    displayName?: string;
    profilePicUrl?: string;
    themeName?: string;
    avatarVariant?: number;
    date: number;
}

export function CommentName({ username, displayName, profilePicUrl, themeName, avatarVariant, date }: CommentNameProps) {
    const isDesktop = useMediaQuery("(min-width: 768px)");

    const authorAvatarUrl = useMemo(() => {
        if (profilePicUrl && profilePicUrl.trim().length > 0) {
            return profilePicUrl;
        }
        if (!themeName) {
            return null;
        }
        return getGradientDataUrl(themeName, avatarVariant ?? 0);
    }, [profilePicUrl, themeName, avatarVariant]);

    const avatarElement = authorAvatarUrl ? (
        <Image
            src={authorAvatarUrl}
            alt={`${username}'s avatar`}
            width={20}
            height={20}
            unoptimized
            className="w-5 h-5 border border-border bg-muted rounded-full object-cover shrink-0 inline-block"
        />
    ) : null;

    if (isDesktop) {
        return (
            <div className="text-base flex flex-row justify-between items-center w-full">
                <div className="flex flex-row items-center gap-1.5">
                    {avatarElement}

                    <ProfileHoverCard authorUsername={username} displayName={displayName}>
                        <span className="cursor-pointer whitespace-nowrap">
                            {displayName || username}
                        </span>
                    </ProfileHoverCard>

                    <span>&middot;</span>

                    <time className="text-zinc-400">
                        {formatSmartDate(date, false)}
                    </time>
                </div>
            </div>
        );
    }

    return (
        <div>
            <div className="flex flex-row gap-1.5 items-center">
                {avatarElement}

                <ProfileHoverCard authorUsername={username} displayName={displayName}>
                    <span className="cursor-pointer whitespace-nowrap">
                        {displayName || username}
                    </span>
                </ProfileHoverCard>

                <span>&middot;</span>

                <time className="text-zinc-400">
                    {formatSmartDate(date, false)}
                </time>
            </div>
        </div>
    );
}