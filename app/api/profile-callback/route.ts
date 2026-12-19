import { NextResponse, NextRequest } from "next/server";
import { connection } from "next/server";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import {
  fetchAuthQuery,
  fetchAuthMutation,
  fetchAuthAction,
} from "@/lib/auth-server";
import { userThemes, THEME_MAP } from "@/data/themes";

const VARIANT_COUNT = 5;
const CHECKOUT_COOKIE = "taqtiq_checkout_series_id";

export async function GET(request: NextRequest) {
  await connection();

  const checkoutSeriesId = request.cookies.get(CHECKOUT_COOKIE)?.value;

  try {
    const user = await fetchAuthQuery(api.auth.getCurrentUser, {});

    if (!user || !user.userId || !user.email) {
      console.error("Profile callback failed: No active auth session or email found.");
      return NextResponse.redirect(new URL("/login", request.url));
    }

    const { userId, email } = user;

    if (!user.profile) {
      const themeCookie = request.cookies.get("taqtiq_theme_name");
      const cookieTheme = themeCookie?.value;

      const resolvedTheme =
        cookieTheme && THEME_MAP[cookieTheme]
          ? cookieTheme
          : userThemes[Math.floor(Math.random() * userThemes.length)].name;

      const avatarVariant = Math.floor(Math.random() * VARIANT_COUNT);
      const displayName = email.split("@")[0];

      await fetchAuthMutation(api.profiles.initialiseProfile, {
        userId,
        email,
        displayName,
        themeName: resolvedTheme,
        avatarVariant,
      });
    }

    if (checkoutSeriesId) {
      const { url } = await fetchAuthAction(
        api.stripe.createCourseCheckoutSession,
        { seriesId: checkoutSeriesId as Id<"series"> }
      );

      const response = NextResponse.redirect(url);
      response.cookies.delete(CHECKOUT_COOKIE);
      return response;
    }

    return NextResponse.redirect(new URL("/", request.url));
  } catch (error) {
    console.error("CRITICAL: Onboarding checkpoint profile insertion error:", error);
    const response = NextResponse.redirect(new URL("/", request.url));
    response.cookies.delete(CHECKOUT_COOKIE);
    return response;
  }
}