/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as articleProgress from "../articleProgress.js";
import type * as auth from "../auth.js";
import type * as avatarCleanup from "../avatarCleanup.js";
import type * as avatars from "../avatars.js";
import type * as banned from "../banned.js";
import type * as blogs from "../blogs.js";
import type * as calculateIsPopular from "../calculateIsPopular.js";
import type * as calculateIsTrending from "../calculateIsTrending.js";
import type * as chat from "../chat.js";
import type * as comments from "../comments.js";
import type * as contact from "../contact.js";
import type * as courses from "../courses.js";
import type * as crons from "../crons.js";
import type * as drafts from "../drafts.js";
import type * as files from "../files.js";
import type * as http from "../http.js";
import type * as manageUsers from "../manageUsers.js";
import type * as messaging from "../messaging.js";
import type * as migrations from "../migrations.js";
import type * as notifications from "../notifications.js";
import type * as postImageCleanup from "../postImageCleanup.js";
import type * as profiles from "../profiles.js";
import type * as purchases from "../purchases.js";
import type * as quizzes from "../quizzes.js";
import type * as rss from "../rss.js";
import type * as scoreAlgorithm from "../scoreAlgorithm.js";
import type * as series from "../series.js";
import type * as settings from "../settings.js";
import type * as stripe from "../stripe.js";
import type * as subscribers from "../subscribers.js";
import type * as tts from "../tts.js";
import type * as videos from "../videos.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  articleProgress: typeof articleProgress;
  auth: typeof auth;
  avatarCleanup: typeof avatarCleanup;
  avatars: typeof avatars;
  banned: typeof banned;
  blogs: typeof blogs;
  calculateIsPopular: typeof calculateIsPopular;
  calculateIsTrending: typeof calculateIsTrending;
  chat: typeof chat;
  comments: typeof comments;
  contact: typeof contact;
  courses: typeof courses;
  crons: typeof crons;
  drafts: typeof drafts;
  files: typeof files;
  http: typeof http;
  manageUsers: typeof manageUsers;
  messaging: typeof messaging;
  migrations: typeof migrations;
  notifications: typeof notifications;
  postImageCleanup: typeof postImageCleanup;
  profiles: typeof profiles;
  purchases: typeof purchases;
  quizzes: typeof quizzes;
  rss: typeof rss;
  scoreAlgorithm: typeof scoreAlgorithm;
  series: typeof series;
  settings: typeof settings;
  stripe: typeof stripe;
  subscribers: typeof subscribers;
  tts: typeof tts;
  videos: typeof videos;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
};
