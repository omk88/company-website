"use client";

import React, { useState, useRef, useEffect } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Clock, ImagePlus, Loader2, X } from "lucide-react";
import Image from "next/image";
import { useCurrentUser } from "@/app/ConvexClientProvider";
import { ProfileHoverCard } from "@/components/web/ProfileHoverCard";
import { useRouter } from "next/navigation";
import { useSeriesStore } from "@/stores/useSeriesStore";
import { Id } from "@/convex/_generated/dataModel";

interface LeftSidebarProps {
  isEditing?: boolean;
  existingData?: any;
  currentSlug?: string;
}

const CURRENCIES = [
  { code: "usd", label: "USD ($)" },
  { code: "eur", label: "EUR (€)" },
  { code: "gbp", label: "GBP (£)" },
  { code: "cad", label: "CAD ($)" },
  { code: "aud", label: "AUD ($)" },
];

export function LeftSidebarCreateArticleSeries({
  isEditing,
  existingData,
  currentSlug,
}: LeftSidebarProps) {
  const router = useRouter();
  const currentUser = useCurrentUser();

  const username = currentUser?.username;

  const authorName =
    currentUser?.profile?.displayName ||
    currentUser?.profile?.username ||
    "User";
  const profilePic =
    currentUser?.profile?.profilePicUrl ||
    currentUser?.profile?.defaultProfilePic;

  const {
    stagedBlogs,
    stagedQuizzes,
    orderedItems,
    resetSeries,
    seriesTitle,
    description,
    setSeriesTitle,
    setDescription,
    isCourse,
    isFreeCourse,
    setIsCourse,
    setIsFreeCourse,
  } = useSeriesStore();

  useEffect(() => {
    const nextIsCourse = Boolean(existingData?.isCourse);
    const nextPrice =
      typeof existingData?.price === "number" ? existingData.price : 0;
    const nextIsFreeCourse = nextIsCourse && nextPrice === 0;

    setIsCourse(nextIsCourse);
    setIsFreeCourse(nextIsFreeCourse);
  }, [existingData?.isCourse, existingData?.price, setIsCourse, setIsFreeCourse]);

  const stagedBlogIds = stagedBlogs.map((b) => b._id);
  const quizIds = stagedQuizzes
    .map((q) => q._id)
    .filter((id): id is Id<"quizzes"> => Boolean(id));

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const initialIsCourse = Boolean(existingData?.isCourse);
  const existingPrice =
    typeof existingData?.price === "number" ? existingData.price : 0;

  const [price, setPrice] = useState<string>(
    initialIsCourse ? String(existingPrice) : ""
  );
  const [currency, setCurrency] = useState<string>(
    existingData?.currency || "usd"
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const createSeriesWithItems = useMutation(api.series.createSeriesWithItems);
  const updateSeriesWithItems = useMutation(api.series.updateSeriesWithItems);
  const generateUploadUrl = useMutation(api.series.generateUploadUrl);

  const handleCourseToggle = (checked: boolean) => {
    setIsCourse(checked);
    setError(null);

    if (!checked) {
      setIsFreeCourse(false);
      setPrice("");
    } else if (price === "" || parseFloat(price) === 0) {
      setIsFreeCourse(true);
      setPrice("0");
    }
  };

  const handleFreeCourseToggle = (checked: boolean) => {
    setIsFreeCourse(checked);
    setError(null);

    if (checked) {
      setPrice("0");
    } else if (price === "0") {
      setPrice("");
    }
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPrice(val);
    setError(null);

    const parsed = parseFloat(val);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setIsFreeCourse(false);
    } else if (val === "0" || parsed === 0) {
      setIsFreeCourse(true);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImage(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleRemoveImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const convertImageToPngFile = async (file: File): Promise<File> => {
    const isSvg =
      file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");

    // For standard raster images (JPG, PNG, WebP, etc.), load directly via object URL
    if (!isSvg) {
      return new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new window.Image();

        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || 1200;
          canvas.height = img.naturalHeight || 630;

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Canvas context failed"));
            return;
          }

          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          canvas.toBlob((blob) => {
            if (!blob) {
              reject(new Error("Blob conversion failed"));
              return;
            }
            const baseName = file.name.replace(/\.[^/.]+$/, "");
            resolve(new File([blob], `${baseName}.png`, { type: "image/png" }));
          }, "image/png");
        };

        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Failed to load image for PNG conversion."));
        };

        img.src = objectUrl;
      });
    }

    // For SVGs, read as text and rasterize
    const svgText = await file.text();
    let processedContent = svgText;
    let svgWidth = 1200;
    let svgHeight = 630;

    const viewBoxMatch = processedContent.match(
      /viewBox\s*=\s*["']([\d\s.-]+)["']/i
    );
    if (viewBoxMatch) {
      const parts = viewBoxMatch[1].trim().split(/[\s,]+/);
      if (parts.length === 4) {
        svgWidth = parseFloat(parts[2]) || 1200;
        svgHeight = parseFloat(parts[3]) || 630;
      }
    }

    if (
      !processedContent.includes('fill="#ffffff"') &&
      !processedContent.includes('fill="white"')
    ) {
      processedContent = processedContent.replace(
        /(<svg[^>]*>)/i,
        `$1<rect width="${svgWidth}" height="${svgHeight}" fill="#ffffff"/>`
      );
    }

    return new Promise((resolve, reject) => {
      const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
        processedContent
      )}`;
      const img = new window.Image();

      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = svgWidth;
        canvas.height = svgHeight;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context failed"));
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error("Blob conversion failed"));
            return;
          }
          const baseName = file.name.replace(/\.[^/.]+$/, "");
          resolve(new File([blob], `${baseName}.png`, { type: "image/png" }));
        }, "image/png");
      };

      img.onerror = () => {
        reject(new Error("Failed to render SVG image."));
      };

      img.src = dataUrl;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seriesTitle.trim()) return;

    const numericPrice = price.trim() !== "" ? parseFloat(price) : NaN;

    if (
      isCourse && 
      !isFreeCourse &&
      (Number.isNaN(numericPrice) || numericPrice <= 0)
    ) {
      setError(
        "Please provide a valid price greater than 0 for a paid course, or mark it as free."
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      let coverImageStorageId: string | undefined = existingData?.coverImage;
      let coverImagePngStorageId: string | undefined = existingData?.coverImagePng;

      if (selectedImage) {
        const postUrl1 = await generateUploadUrl();
        const res1 = await fetch(postUrl1, {
          method: "POST",
          headers: { "Content-Type": selectedImage.type },
          body: selectedImage,
        });
        if (!res1.ok) throw new Error("Failed to uploaded cover image.");
        coverImageStorageId = (await res1.json()).storageId;

        const pngFile = await convertImageToPngFile(selectedImage);
        const postUrl2 = await generateUploadUrl();
        const res2 = await fetch(postUrl2, {
          method: "POST",
          headers: { "Content-Type": "image/png" },
          body: pngFile,
        });
        if (!res2.ok) throw new Error("Failed to upload PNG cover image.");
        coverImagePngStorageId = (await res2.json()).storageId;
      }

      const finalPrice = !isCourse ? 0 : isFreeCourse ? 0 : numericPrice;

      type SeriesItemInput = 
        | { itemType: "article"; articleId: Id<"blogs"> }
        | { itemType: "quiz"; quizId: Id<"quizzes"> };

      const orderedSeriesItems: SeriesItemInput[] = orderedItems.flatMap(
        (item): SeriesItemInput[] => {
        if (item.kind === "article") {
          return [
            {
              itemType: "article" as const,
              articleId: item.blog._id,
            },
          ];
        }

        return item.quiz._id
          ? [
              {
                itemType: "quiz" as const,
                quizId: item.quiz._id as Id<"quizzes">,
              },
            ]
          : [];
      });

      const fallbackArticleIds = orderedItems
        .filter(
          (item): item is Extract<(typeof orderedItems)[number], { kind: "article" }> =>
            item.kind === "article"
        )
        .map((item) => item.blog._id);

      const fallbackQuizIds = orderedItems
        .filter(
          (item): item is Extract<(typeof orderedItems)[number], { kind: "quiz" }> =>
            item.kind === "quiz"
        )
        .map((item) => item.quiz._id)
        .filter((id): id is Id<"quizzes"> => Boolean(id));

      if (isEditing) {
        if (!currentSlug) {
          throw new Error("Missing series slug for editing.");
        }

        const updatedSlug = await updateSeriesWithItems({
          slug: currentSlug,
          title: seriesTitle.trim(),
          description: description.trim(),
          coverImage: coverImageStorageId,
          coverImagePng: coverImagePngStorageId,
          articleIds: fallbackArticleIds,
          quizIds: fallbackQuizIds,
          items: orderedSeriesItems,
          isCourse,
          price: finalPrice,
          currency,
        });

        resetSeries();
        router.push(`/${username}/series/${updatedSlug}`);
      } else {
        const newSlug = await createSeriesWithItems({
          title: seriesTitle.trim(),
          description: description.trim(),
          coverImage: coverImageStorageId || "",
          coverImagePng: coverImagePngStorageId,
          articleIds: fallbackArticleIds,
          quizIds: fallbackQuizIds,
          items: orderedSeriesItems,
          isCourse,
          price: finalPrice,
          currency,
        });

        resetSeries();
        router.push(`/${username}/series/${newSlug}`);
      }
    } catch (err: any) {
      setError(err.message || "Failed to save series.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const [currentDate, setCurrentDate] = useState<string>("");

  useEffect(() => {
    const formatted = new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    setCurrentDate(formatted.charAt(0).toUpperCase() + formatted.slice(1));
  }, []);

  return (
    <Sidebar
      className="flex flex-col !top-16 !z-40 border-r"
      bgClass="bg-background/95"
      collapsible="icon"
    >
      <SidebarContent className="!p-0 w-full">
        <ScrollArea
          scrollbarSide="left"
          scrollbarWidth={4}
          leftOffset={2}
          className="h-[calc(100vh-4rem)] w-full"
        >
          <div dir="ltr" className="text-left">
            <SidebarGroup className="pt-3 !px-2 w-full">
              <form
                onSubmit={handleSubmit}
                className="flex flex-col gap-3 w-full pb-6"
              >
                <div className="relative p-3 rounded-xl bg-zinc-50/80 dark:bg-zinc-900/50 flex flex-col gap-3">
                  <div className="relative w-full h-48 overflow-hidden rounded-lg">
                    {imagePreview ? (
                      <div className="relative w-full h-full rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-800">
                        <Image
                          src={imagePreview}
                          alt="Cover preview"
                          fill
                          className="object-cover"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="cursor-pointer text-zinc-400 hover:text-red-500 absolute top-2 right-2 h-6 w-6 rounded-full z-10"
                          onClick={handleRemoveImage}
                          disabled={isSubmitting}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full h-full border-2 border-dashed border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 rounded-lg p-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer bg-background/50 text-center"
                      >
                        <ImagePlus className="h-8 w-8 text-zinc-400" />
                        <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                          Click to upload cover image
                        </p>
                      </div>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageChange}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="flex flex-row gap-2 items-center">
                    {profilePic && (
                      <div className="h-6 w-6 border border-border rounded-full overflow-hidden bg-muted shrink-0">
                        <img
                          src={profilePic}
                          alt="profile"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <ProfileHoverCard
                      displayName={currentUser?.profile?.displayName}
                      authorUsername={currentUser?.profile?.username || ""}
                    >
                      <span className="text-sm truncate leading-tight cursor-pointer">
                        {authorName}
                      </span>
                    </ProfileHoverCard>
                    <span className="capitalize font-semibold text-xs text-zinc-400 ml-auto">
                      {currentDate}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="title" className="text-xs font-semibold">
                        Title
                      </Label>
                      <Input
                        id="title"
                        placeholder="Next.js 16 Masterclass"
                        value={seriesTitle}
                        onChange={(e) => setSeriesTitle(e.target.value)}
                        disabled={isSubmitting}
                        required
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label
                        htmlFor="description"
                        className="text-xs font-semibold"
                      >
                        Description
                      </Label>
                      <Textarea
                        id="description"
                        placeholder="What will readers learn?"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        disabled={isSubmitting}
                        rows={3}
                        className="resize-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 pt-1">
                    <Checkbox
                      className="cursor-pointer"
                      id="isCourseToggle"
                      checked={isCourse}
                      onCheckedChange={(checked) =>
                        handleCourseToggle(checked === true)
                      }
                      disabled={isSubmitting}
                    />
                    <Label
                      htmlFor="isCourseToggle"
                      className="text-xs font-semibold cursor-pointer"
                    >
                      Mark as Course
                    </Label>
                  </div>

                  {isCourse && (
                    <div className="flex flex-col gap-3 p-3 rounded-lg bg-background/80 border border-border animate-in fade-in-50 duration-200">
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          className="cursor-pointer"
                          id="isFreeCourseToggle"
                          checked={isFreeCourse}
                          onCheckedChange={(checked) =>
                            handleFreeCourseToggle(checked === true)
                          }
                          disabled={isSubmitting}
                        />
                        <Label
                          htmlFor="isFreeCourseToggle"
                          className="text-xs font-semibold cursor-pointer"
                        >
                          Free Course
                        </Label>
                      </div>

                      {!isFreeCourse ? (
                        <>
                          <div className="grid grid-cols-3 gap-2">
                            <div className="col-span-2 grid gap-1.5">
                              <Label
                                htmlFor="price"
                                className="text-xs font-semibold"
                              >
                                Price
                              </Label>
                              <Input
                                id="price"
                                type="number"
                                step="0.01"
                                min="0.01"
                                placeholder="29.99"
                                value={price}
                                onChange={handlePriceChange}
                                disabled={isSubmitting}
                                required={isCourse && !isFreeCourse}
                              />
                            </div>
                            <div className="grid gap-1.5">
                              <Label
                                htmlFor="currency"
                                className="text-xs font-semibold"
                              >
                                Currency
                              </Label>
                              <Select
                                value={currency}
                                onValueChange={setCurrency}
                                disabled={isSubmitting}
                              >
                                <SelectTrigger
                                  id="currency"
                                  className="h-9 cursor-pointer"
                                >
                                  <SelectValue placeholder="Currency" />
                                </SelectTrigger>
                                <SelectContent>
                                  {CURRENCIES.map((c) => (
                                    <SelectItem
                                      key={c.code}
                                      value={c.code}
                                      className="cursor-pointer"
                                    >
                                      {c.code.toUpperCase()}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            Users will be prompted to purchase via Stripe before
                            accessing this course content.
                          </p>
                        </>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">
                          Price will be set to 0. Students can enroll for free
                          without Stripe checkout.
                        </p>
                      )}
                    </div>
                  )}

                  {error && (
                    <p className="text-xs text-red-500 mt-1">{error}</p>
                  )}

                  <Button
                    type="submit"
                    size={"sm"}
                    disabled={isSubmitting || !seriesTitle.trim()}
                    className="cursor-pointer w-fit mt-2 ml-auto"
                  >
                    {isSubmitting && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {isEditing ? "Save Changes" : "Create Series"}
                  </Button>
                </div>
              </form>
            </SidebarGroup>
          </div>
        </ScrollArea>
      </SidebarContent>
      <SidebarFooter className="hidden" />
    </Sidebar>
  );
}