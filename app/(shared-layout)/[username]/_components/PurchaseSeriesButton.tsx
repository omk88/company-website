"use client";

import { useCurrentUser } from "@/app/ConvexClientProvider";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getCurrencySymbol } from "./LeftSidebarArticleSeries";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { SignInDialog } from "@/components/web/SignInDialog";
import { useRouter } from "next/navigation";

const CHECKOUT_COOKIE = "taqtiq_checkout_series_id";

interface PurchaseSeriesButtonProps {
    series: FunctionReturnType<typeof api.series.getSeriesBySlug>;
}

export function PurchaseSeriesButton({ series }: PurchaseSeriesButtonProps) {
    const currentUser = useCurrentUser();
    const router = useRouter();
    
    const { isAuthenticated, isLoading } = useConvexAuth();
    const [pendingCheckoutSeriesId, setPendingCheckoutSeriesId] = 
        useState<Id<"series"> | null>(null);

    const createCheckout = useAction(api.stripe.createCourseCheckoutSession);
    const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
    const [isSignInDialogOpen, setIsSignInDialogOpen] = useState(false);

    const hasHandledPurchaseToast = useRef(false);

    const shouldCheckPurchase = Boolean(
        series?._id && (isAuthenticated || currentUser)
    );

    const purchaseState = useQuery(
        api.purchases.getPurchaseState,
        shouldCheckPurchase && series?._id ? { seriesId: series._id } : "skip"
    );

    const hasPurchased = Boolean(purchaseState?.hasPurchased);
    
    const startCheckout = useCallback(
        async (seriesId: Id<"series">) => {
            try {
                setIsCheckoutLoading(true);
                document.cookie = `${CHECKOUT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
                const { url } = await createCheckout({ seriesId });
                window.location.href = url;
            } catch (error) {
                console.error("Checkout error:", error);
                toast.error("Unable to start checkout. Please try again.");
                setIsCheckoutLoading(false);
            }
        },
        [createCheckout]
    );

    useEffect(() => {
        if (hasHandledPurchaseToast.current) return;

        const url = new URL(window.location.href);
        const purchaseStatus = url.searchParams.get("purchase");
        if (!purchaseStatus) return;

        hasHandledPurchaseToast.current = true;

        if (purchaseStatus === "success") {
            toast.success("Course purchased! You can view your courses in your library.", {
                action: {
                    label: "My Library",
                    onClick: () => router.push(`/${currentUser?.profile?.username}/library`),
                },
            });
        } else if (purchaseStatus === "cancelled") {
            toast.info("Checkout cancelled.");
        }

        url.searchParams.delete("purchase");
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }, []);

    useEffect(() => {
        if (!pendingCheckoutSeriesId || isLoading) return;

        if (isAuthenticated || currentUser) {
            const seriesIdToCheckout = pendingCheckoutSeriesId;
            setPendingCheckoutSeriesId(null);
            void startCheckout(seriesIdToCheckout);
        }
    }, [
        pendingCheckoutSeriesId,
        isLoading,
        isAuthenticated,
        currentUser,
        startCheckout,
    ]);

    if (!series) {
        return null;
    }

    const isOwnSeries = Boolean(
        currentUser?.userId && 
            series.profile?.userId && 
            currentUser.userId === series.profile.userId
    );

    const isFree = !series.price || series.price <= 0;

    if (!isOwnSeries && isFree) {
        return null;
    }

    const handlePurchase = async () => {
        if (!series._id || hasPurchased) return;

        if (!currentUser) {
            document.cookie = `${CHECKOUT_COOKIE}=${encodeURIComponent(
                series._id
            )}; Path=/; Max-Age=600; SameSite=Lax`;

            setIsSignInDialogOpen(true);
            return;
        }

        await startCheckout(series._id);
    };

    return (
        <>
            {isOwnSeries ? (
                <Button type="button" size="sm" className="cursor-pointer w-fit ml-auto">
                    <Link href={`/series/edit/${series.slug}`}>Edit Series</Link>
                </Button>
            ) : (
                <div className="ml-auto flex items-center gap-3">
                    <span
                        className={`text-base font-semibold tabular-nums transition-colors ${
                            hasPurchased ? "text-muted-foreground" : ""
                        }`}
                    >
                        {getCurrencySymbol(series.currency || "")}
                        {series.price}
                    </span>

                    <Button
                        type="button"
                        size="sm"
                        className="bg-green-600 text-green-50 transition hover:bg-green-900 hover:text-green-200 cursor-pointer w-fit disabled:opacity-50 disabled:cursor-not-allowed"
                        onClick={handlePurchase}
                        disabled={isCheckoutLoading || hasPurchased}
                    >
                        {hasPurchased ? (
                            <>
                                <Check className="mr-2 h-4 w-4" />
                                Course Purchased
                            </>
                        ) : isCheckoutLoading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Redirecting to Checkout...
                            </>
                        ) : (
                            <>
                                Purchase Course
                                <ArrowRight className="h-6 w-6 stroke-[2.5]" />
                            </>
                        )}
                    </Button>

                    <SignInDialog 
                        open={isSignInDialogOpen}
                        onOpenChange={(open) => {
                            setIsSignInDialogOpen(open);
                            if (!open && !currentUser) {
                                document.cookie = `${CHECKOUT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
                            }
                        }}
                        onSignInSuccess={() => {
                            setPendingCheckoutSeriesId(series._id);
                        }}
                    />
                </div>
            )}
        </>
    );
}