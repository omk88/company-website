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
        return getGradientDataUrl(themeName || "", avatarVariant ?? 0);
    }, [profilePicUrl, themeName, avatarVariant]);

    if (isDesktop) {
        return (
            <div className="text-lg flex flex-row justify-between items-center w-full">
                <div className="flex flex-row items-center gap-1.5">
                    <ProfileHoverCard authorUsername={username} displayName={displayName}>
                        <span className="cursor-pointer">
                            {username}
                        </span>
                    </ProfileHoverCard>

                    <span>&middot;</span>

                    <time className="text-lg md:text-lg text-zinc-400">
                      {formatSmartDate(date, false)}
                    </time>
                </div>
            </div>
        )
    } else {
        return (
            <div>
                <div className="py-2 flex flex-row gap-1.5 items-center">
                    <div className="relative w-7 h-7 rounded-full overflow-hidden shrink-0">
                        <Image
                            src={authorAvatarUrl || ""}
                            alt={`${username}`}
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
            </div>
        )
    }
}