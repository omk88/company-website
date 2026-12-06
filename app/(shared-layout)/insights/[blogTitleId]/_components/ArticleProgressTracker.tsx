"use client";

import { useCurrentUser } from "@/app/ConvexClientProvider";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { useEffect, useRef } from "react";

interface ArticleProgressTrackerProps {
    blogId: Id<"blogs">;
    userId?: string;
    estimatedReadSeconds?: number;
    children: React.ReactNode;
}

export function ArticleProgressTracker({
    blogId,
    userId,
    estimatedReadSeconds,
    children,
}: ArticleProgressTrackerProps) {
    const user = useCurrentUser();
    const readerKey = user?.userId || "anon";

    const articleRef = useRef<HTMLDivElement | null>(null);
    const recordProgress = useMutation(api.articleProgress.recordProgress);

    const maxScrollRef = useRef(0);
    const currentScrollRef = useRef(0);
    const lastSentMaxRef = useRef(0);
    const pendingSecondsRef = useRef(0);
    const lastActivityRef = useRef<number>(Date.now());

    const flush = useRef(async () => {
        const delta = pendingSecondsRef.current;
        const currentMax = maxScrollRef.current;
        const shouldSend =
            delta >= 5 || currentMax - lastSentMaxRef.current >= 10 || currentMax === 100;

        if (!shouldSend) return;

        pendingSecondsRef.current = 0;
        lastSentMaxRef.current = currentMax;

        await recordProgress({
            readerKey,
            userId,
            blogId,
            scrollPercent: currentScrollRef.current,
            deltaActiveSeconds: delta,
            estimatedReadSeconds,
        });
    });

    useEffect(() => {
        flush.current = async () => {
            const delta = pendingSecondsRef.current;
            const currentMax = maxScrollRef.current;
            const shouldSend =
                delta >= 5 || currentMax - lastSentMaxRef.current >= 10 || currentMax === 100;

            if (!shouldSend) return;

            pendingSecondsRef.current = 0;
            lastSentMaxRef.current = currentMax;

            await recordProgress({
                readerKey,
                userId,
                blogId,
                scrollPercent: currentScrollRef.current,
                deltaActiveSeconds: delta,
                estimatedReadSeconds,
            });
        };
    }, [blogId, estimatedReadSeconds, readerKey, recordProgress, userId]);

    useEffect(() => {
        maxScrollRef.current = 0;
        currentScrollRef.current = 0;
        lastSentMaxRef.current = 0;
        pendingSecondsRef.current = 0;
        lastActivityRef.current = Date.now();

        const computeScroll = () => {
            const el = articleRef.current;
            if (!el) return;

            const rect = el.getBoundingClientRect();
            const viewportHeight = window.innerHeight;
            const totalTravel = rect.height - viewportHeight;

            let pct = 0;
            if (totalTravel <= 0) {
                pct = rect.top < viewportHeight ? 100 : 0;
            } else {
                const scrolled = Math.min(Math.max(-rect.top, 0), totalTravel);
                pct = (scrolled / totalTravel) * 100;
            }

            currentScrollRef.current = pct;
            if (pct > maxScrollRef.current) {
                maxScrollRef.current = pct;
            }
            lastActivityRef.current = Date.now();
        };

        const markActive = () => {
            lastActivityRef.current = Date.now();
        };

        computeScroll();
        window.addEventListener("scroll", computeScroll, { passive: true });
        window.addEventListener("resize", computeScroll, { passive: true });
        window.addEventListener("pointerdown", markActive, { passive: true });
        window.addEventListener("keydown", markActive, { passive: true });

        const tickInterval = window.setInterval(() => {
            const isVisible = document.visibilityState === "visible";
            const isRecent = Date.now() - lastActivityRef.current < 60_000;
            if (isVisible && isRecent) {
                pendingSecondsRef.current += 1;
            }
        }, 1000);

        const syncInterval = window.setInterval(() => {
            void flush.current();
        }, 12_000);

        const handleVisibilityChange = () => {
            if (document.visibilityState === "hidden") {
                void flush.current();
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            window.removeEventListener("scroll", computeScroll);
            window.removeEventListener("resize", computeScroll);
            window.removeEventListener("pointerdown", markActive);
            window.removeEventListener("keydown", markActive);
            window.clearInterval(tickInterval);
            window.clearInterval(syncInterval);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            void flush.current();
        };
    }, [blogId]);

    return <div ref={articleRef}>{children}</div>;
}