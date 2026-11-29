"use client";

import { useCurrentUser } from "@/app/ConvexClientProvider";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import { FunctionReturnType } from "convex/server";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getCurrencySymbol } from "./LeftSidebarArticleSeries";
import { SignInDialog } from "@/components/web/SignInDialog";
import { Id } from "@/convex/_generated/dataModel";

interface PurchaseSeriesBarProps {
  series: FunctionReturnType<typeof api.series.getSeriesBySlug>;
}

export function PurchaseSeriesBar({ series }: PurchaseSeriesBarProps) {
  const router = useRouter();
  const currentUser = useCurrentUser();

  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const [pendingCheckoutSeriesId, setPendingCheckoutSeriesId] = useState<Id<"series"> | null>(null);

  const createCheckout = useAction(api.stripe.createCourseCheckoutSession);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [isSignInDialogOpen, setIsSignInDialogOpen] = useState(false);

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
    if (!pendingCheckoutSeriesId || isAuthLoading) return;

    if (isAuthenticated || currentUser) {
      const seriesIdToCheckout = pendingCheckoutSeriesId;
      setPendingCheckoutSeriesId(null);
      void startCheckout(seriesIdToCheckout);
    }
  }, [
    pendingCheckoutSeriesId,
    isAuthLoading,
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
      setIsSignInDialogOpen(true);
      return;
    }

    await startCheckout(series._id);
  };

  return (
    <div className="fixed bottom-0 h-16 w-full border-t bg-background">
      <div className="flex flex-row p-4 items-center">
        {isOwnSeries ? (
          <Button
            type="button"
            size="sm"
            className="cursor-pointer w-fit text-base p-4 ml-auto"
            asChild
          >
            <Link href={`/create-article-series?id=${series._id}`}>
              Edit Series
            </Link>
          </Button>
        ) : (
          <div className="ml-auto flex items-center gap-3">
            <span
              className={`text-lg font-semibold tabular-nums transition-colors ${
                hasPurchased ? "text-muted-foreground" : ""
              }`}
            >
              {getCurrencySymbol(series.currency || "")}
              {series.price}
            </span>

            <Button
              type="button"
              size="sm"
              className="bg-green-600 text-green-50 transition hover:bg-green-900 hover:text-green-200 cursor-pointer w-fit text-base p-4 disabled:opacity-50 disabled:cursor-not-allowed"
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
                  Redirecting to checkout...
                </>
              ) : (
                <>
                  Purchase Course
                  <ArrowRight className="h-6 w-6 stroke-[2.5]" />
                </>
              )}
            </Button>
          </div>
        )}
      </div>
      <SignInDialog
        open={isSignInDialogOpen}
        onOpenChange={setIsSignInDialogOpen}
        onSignInSuccess={() => {
          setPendingCheckoutSeriesId(series._id);
        }}
      />
    </div>
  );
}