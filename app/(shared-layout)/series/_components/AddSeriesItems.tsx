"use client";

import { useCurrentUser } from "@/app/ConvexClientProvider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BlogCard } from "@/components/web/BlogCard";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import { SeriesOrderedItem, useSeriesStore } from "@/stores/useSeriesStore";
import { usePaginatedQuery } from "convex/react";
import { Check, GripVertical, Loader2, Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AddQuizModal } from "./AddQuizModal";
import QuizCard from "@/components/web/QuizCard";

export function AddSeriesItems() {
  const currentUser = useCurrentUser();
  const authorId = currentUser?.userId;

  const {
    results: userBlogs,
    status,
    loadMore,
  } = usePaginatedQuery(
    api.blogs.getPaginatedPostsByAuthor,
    authorId ? { author: authorId, readerKey: authorId } : "skip",
    { initialNumItems: 7 }
  );

  const orderedItems = useSeriesStore((state) => state.orderedItems);
  const setOrderedItems = useSeriesStore((state) => state.setOrderedItems);
  const addOrderedItem = useSeriesStore((state) => state.addOrderedItem);
  const removeOrderedItem = useSeriesStore((state) => state.removeOrderedItem);

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const [isAddArticlesModalOpen, setIsAddArticlesModalOpen] = useState(false);
  const [isAddQuizModalOpen, setIsAddQuizModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);

  const filteredBlogs = useMemo(() => {
    if (!userBlogs) return [];
    if (!searchQuery.trim()) return userBlogs;
    const query = searchQuery.toLowerCase();
    return userBlogs.filter(
      (blog: any) =>
        blog.title?.toLowerCase().includes(query) ||
        blog.subtitle?.toLowerCase().includes(query)
    );
  }, [userBlogs, searchQuery]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (draggedIndex !== null && dragWidth !== null && dragHeight !== null) {
        const minX = 0;
        const maxX = window.innerWidth - dragWidth;
        const minY = 0;
        const maxY = window.innerHeight - dragHeight;

        const rawX = e.clientX - dragOffset.x;
        const rawY = e.clientY - dragOffset.y;

        const clampedX = Math.max(minX, Math.min(rawX, maxX));
        const clampedY = Math.max(minY, Math.min(rawY, maxY));

        setMousePos({
          x: clampedX + dragOffset.x,
          y: clampedY + dragOffset.y,
        });
      }
    };

    const handleMouseUp = () => {
      setDraggedIndex(null);
      setMousePos(null);
      setDragWidth(null);
      setDragHeight(null);
    };

    let styleEl: HTMLStyleElement | null = null;

    if (draggedIndex !== null) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);

      styleEl = document.createElement("style");
      styleEl.innerHTML = `* { cursor: grabbing !important }`;
      document.head.appendChild(styleEl);
    }

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      if (styleEl) {
        styleEl.remove();
      }
    };
  }, [draggedIndex, dragOffset, dragWidth, dragHeight]);

  const handleMouseDown = (
    e: React.MouseEvent,
    index: number,
    itemElement: HTMLElement
  ) => {
    e.preventDefault();
    const rect = itemElement.getBoundingClientRect();
    setDraggedIndex(index);
    setMousePos({ x: e.clientX, y: e.clientY });
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    setDragWidth(rect.width);
    setDragHeight(rect.height);
  };

  const handleMouseEnter = (index: number) => {
    if (draggedIndex === null || draggedIndex === index) return;
    
    const updated = [...orderedItems];
    const [moved] = updated.splice(draggedIndex, 1);
    updated.splice(index, 0, moved);

    setDraggedIndex(index);
    setOrderedItems(updated);
  };

  const handleToggleBlog = (blog: Doc<"blogs">) => {
    const existingItem = orderedItems.find(
      (item) => item.kind === "article" && item.blog._id === blog._id
    );
    if (existingItem) {
      removeOrderedItem(existingItem.uid);
    } else {
      addOrderedItem({
        uid: `article-${blog._id}`,
        kind: "article",
        blog,
      });
    }
  };

  const handleQuizCreated = (quiz: any) => {
    const uid = quiz._id ? `quiz-${quiz._id}` : `quiz-${crypto.randomUUID()}`;
    addOrderedItem({
      uid,
      kind: "quiz",
      quiz,
    });
  };

  const renderCard = (item: SeriesOrderedItem) => {
    if (item.kind === "article") {
      const blog = item.blog;
      return (
        <BlogCard 
          id={blog._id}
          blogTitleId={blog.blogTitleId}
          imageUrl={blog.imageUrl}
          displayName={blog.displayName}
          username={blog.username}
          title={blog.title}
          subtitle={blog.subtitle}
          totalViews={blog.totalViews}
          likes={blog.likes}
          commentCount={blog.commentCount}
          date={blog._creationTime}
          readTime={blog.readTime}
          tags={blog.tags}
          maxScrollPercent={blog.maxScrollPercent}
          variant="compact"
        />
      );
    }

  const quiz = item.quiz;
    return (
      <QuizCard
        title={quiz.title}
        description={quiz.description}
        date={quiz._creationTime}
        questionCount={quiz.questionCount ?? quiz.questions?.length ?? 0}
        slug={quiz.slug}
        isAuthenticated={Boolean(currentUser)}
      />
    );
  };

  const draggedItem = draggedIndex !== null ? orderedItems[draggedIndex] : null;

  return (
    <div className="w-full">
      <div className="sticky top-16 z-25 flex items-center justify-between bg-background py-2 border-b border-zinc-100 dark:border-zinc-800">
        <div className="flex flex-row gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsAddQuizModalOpen(true)}
            className="cursor-pointer gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Add Quiz
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsAddArticlesModalOpen(true)}
            className="cursor-pointer gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Add Articles
          </Button>
        </div>
      </div>

      <div className="w-full px-0 py-2" ref={containerRef}>
        {draggedItem && mousePos && dragWidth !== null && (
          <div
            className="fixed pointer-events-none z-50 bg-background rounded-xl overflow-hidden shadow-xl"
            style={{
              top: mousePos.y - dragOffset.y,
              left: mousePos.x - dragOffset.x,
              width: `${dragWidth}px`,
            }}
          >
            {renderCard(draggedItem)}
          </div>
        )}

        <div className="w-full flex flex-col">
          {orderedItems.length > 0 && (
            <ul className="flex flex-col gap-4 w-full">
              {orderedItems.map((item, index) => {
                const isBeingDragged = draggedIndex === index;
                const label =
                  item.kind === "article"
                    ? `Item ${index + 1} · Article`
                    : `Item ${index + 1} · Quiz`;

                return (
                  <li
                    key={item.uid}
                    onMouseEnter={() => handleMouseEnter(index)}
                    className="flex flex-col gap-1.5 group relative w-full"
                  >
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        {label}
                      </span>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="cursor-pointer h-6 w-6 text-zinc-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => removeOrderedItem(item.uid)}
                          title="Remove from series"
                        >
                          <X className="h-4 w-4" />
                        </Button>

                        <div
                          onMouseDown={(e) => {
                            const cardContainer = e.currentTarget
                              .closest("li")
                              ?.querySelector("[data-drag-card]") as HTMLElement;
                            if (cardContainer) {
                              handleMouseDown(e, index, cardContainer);
                            }
                          }}
                          className="cursor-grab active:cursor-grabbing p-1 -m-1"
                          title="Click and drag to reorder"
                        >
                          <GripVertical className="h-4 w-4 text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    </div>

                    <div
                      data-drag-card
                      className={`w-full ${
                        isBeingDragged
                          ? "opacity-0 pointer-events-none select-none"
                          : "opacity-100"
                      }`}
                    >
                      {renderCard(item)}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <Dialog
          open={isAddArticlesModalOpen}
          onOpenChange={setIsAddArticlesModalOpen}
        >
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Add Articles to Series</DialogTitle>
              <DialogDescription>
                Select articles from your library to include in this series.
              </DialogDescription>
            </DialogHeader>

            <div className="relative mt-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <Input
                placeholder="Search articles by title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <ScrollArea
              className="max-h-[50vh] py-2 pr-4"
              onReachBottom={() => {
                if (status === "CanLoadMore") {
                  loadMore(6);
                }
              }}
            >
              <div className="flex flex-col gap-3">
                {status === "LoadingFirstPage" ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
                  </div>
                ) : filteredBlogs.length === 0 ? (
                  <p className="text-sm text-center text-zinc-500 py-6">
                    {searchQuery
                      ? "No matching articles found."
                      : "No published articles found."}
                  </p>
                ) : (
                  filteredBlogs.map((blog: any) => {
                    const isSelected = orderedItems.some(
                      (i) => i.kind === "article" && i.blog._id === blog._id
                    );
                    return (
                      <div
                        key={blog._id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-card"
                      >
                        <div className="flex flex-col flex-1 w-0 min-w-0 overflow-hidden">
                          <span className="text-sm font-semibold truncate">
                            {blog.title}
                          </span>
                          <span className="text-xs text-zinc-400 truncate">
                            {blog.subtitle || "No subtitle"}
                          </span>
                        </div>

                        <Button
                          size="sm"
                          variant={isSelected ? "outline" : "default"}
                          onClick={() => handleToggleBlog(blog)}
                          className="shrink-0 gap-1"
                        >
                          {isSelected ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />{" "}
                              Added
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" /> Add
                            </>
                          )}
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>

        <AddQuizModal
          open={isAddQuizModalOpen}
          onOpenChange={setIsAddQuizModalOpen}
        />
      </div>
    </div>
  );
}