"use client";

import { Loader2, MessageSquare } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { commentSchema } from "@/app/schemas/comment";
import { Textarea } from "../ui/textarea";
import { Button } from "../ui/button";
import { useParams } from "next/navigation";
import { Preloaded, usePreloadedQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import z from "zod";
import { toast } from "sonner";
import { useEffect, useTransition } from "react";
import { IncrementCommentLikesDislikes } from "./IncrementCommentLikesDislikes"; 
import { formatSmartDate } from "./ProfileHoverCard";
import { useGuardedMutation } from "@/hooks/useGuardedMutation";
import { getGradientDataUrl } from "@/data/themes";
import { CommentName } from "./CommentName";

export function CommentSection(props: { preloadedComments: Preloaded<typeof api.comments.getCommentsByBlog> }) {
  const params = useParams<{ blogTitleId: string }>();
  const data = usePreloadedQuery(props.preloadedComments);
  
  const [isCommentPending, startCommentTransition] = useTransition();
  const createComment = useGuardedMutation(api.comments.createComment);

  const form = useForm({ 
    resolver: zodResolver(commentSchema),
    defaultValues: {
      body: "",
      blogTitleId: params.blogTitleId
    }
  });

  function onSubmit(formData: z.infer<typeof commentSchema>) {

    startCommentTransition(async () => {
      try {
        const result = await createComment(formData);
        
        if (result === undefined) return;

        form.reset();
        toast.success("Comment posted");
      } catch (error) {
        toast.error("Failed to post comment");
      }
    });
  }

  if (data === undefined) return null;

  useEffect(() => {
    if (data && typeof window !== "undefined") {
      const hash = window.location.hash;
      if (hash) {
        const timer = setTimeout(() => {
          const element = document.querySelector(hash);
          element?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 100);

        return () => clearTimeout(timer);
      }
    }
  }, [data]);

  return (
    <div className="space-y-4 md:space-y-8 my-4 md:my-8">
      <div
        className="flex items-center gap-2.5 px-2.5 py-2 text-zinc-900 dark:text-zinc-100"
      >
        <MessageSquare className="size-6 md:size-5" />
        <span className="text-2xl md:text-xl font-bold tracking-tight">
          Comments ({data.length})
        </span>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
        <Controller
          name="body"
          control={form.control}
          render={({ field, fieldState }) => (
            <div>
              <Textarea 
                aria-invalid={fieldState.invalid} 
                placeholder="What are your thoughts?" 
                className="bg-zinc-50/50 dark:bg-zinc-900/30 border-zinc-200 dark:border-zinc-800 rounded-xl min-h-[100px] p-4 text-lg md:text-sm focus-visible:ring-1 focus-visible:ring-zinc-400 resize-y"
                {...field}
              />
              {fieldState.invalid && (
                <p className="text-sm md:text-xs text-red-500 mt-1">{fieldState.error?.message}</p>
              )}
            </div>
          )}
        />
        
        <div className="flex justify-end">
          <Button 
            disabled={isCommentPending}
            className="rounded-lg h-10 md:h-9 px-6 md:px-4 text-lg md:text-xs font-medium cursor-pointer"
          >
            {isCommentPending ? (
              <>
                <Loader2 className="size-4.5 md:size-3.5 animate-spin mr-1.5" />
                Posting...
              </>
            ) : (
              "Post comment"
            )}
          </Button>
        </div>
      </form>

      <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60 pt-4">
        {data.map((comment) => (
            <div key={comment._id} id={`comment-${comment._id}`} className="flex items-start gap-3 py-4 border-b border-zinc-100 dark:border-zinc-800/60 last:border-0">
              <div className="flex-1 space-y-1">

                <CommentName username={comment.username} displayName={comment.displayName} profilePicUrl={comment.authorProfilePicUrl} themeName={comment.themeName} avatarVariant={comment.avatarVariant} date={comment._creationTime} />

                <span className="text-lg md:text-lg text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
                  {comment.body}
                </span>
            
                <div className="pt-1 flex items-center gap-2 text-xs text-zinc-500">
                    <IncrementCommentLikesDislikes comment={comment} />
                </div>
              </div>
            </div>
            ))}
      </div>
    </div>
  );
}