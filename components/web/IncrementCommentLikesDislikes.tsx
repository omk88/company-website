"use client";

import { ThumbsUp } from "lucide-react";
import { Button } from "../ui/button";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useTransition } from "react";
import { CommentPreview } from "./CommentCard";
import { useCurrentUser } from "@/app/ConvexClientProvider";
import { toast } from "sonner";
import router from "next/router";
import { useGuardedMutation } from "@/hooks/useGuardedMutation";

interface IncrementCommentLikesProps {
  comment: CommentPreview; 
}

export function IncrementCommentLikesDislikes({ comment }: IncrementCommentLikesProps) {
  const user = useCurrentUser();
  const [isVotePending, startVoteTransition] = useTransition();

  const voteState = useQuery(api.comments.getCommentVoteState, { commentId: comment._id });
  const hasLiked = voteState?.hasVoted ?? false;
  const likesCount = voteState?.likes ?? comment.likes;
  
  const toggleCommentVoteMutation = useGuardedMutation(
    api.comments.toggleCommentVote,
    (localStore, args) => {
      const { commentId } = args;
      
      const previous = localStore.getQuery(api.comments.getCommentVoteState, { commentId });
      
      const currentHasVoted = previous ? previous.hasVoted : false;
      const currentLikes = previous ? previous.likes : comment.likes;

      const nextHasVoted = !currentHasVoted;
      const nextLikes = nextHasVoted ? currentLikes + 1 : Math.max(0, currentLikes - 1);

      localStore.setQuery(
        api.comments.getCommentVoteState,
        { commentId },
        {
          ...previous,
          hasVoted: nextHasVoted,
          likes: nextLikes,
        }
      );
    }
  );

  const handleLikeClick = async () => {
    if (!user) {
      toast.error("You must be logged in to like an article.", {
        action: {
          label: "Sign in",
          onClick: () => router.push("/sign-in"),
        },
      });
      return;
    }

    try {
      await toggleCommentVoteMutation({ commentId: comment._id });
    } catch (error) {
      console.error("Failed to process like:", error);
      toast.error("Failed to update your like.");
    }
  };

  return (
    <Button
      variant="ghost"
      onClick={handleLikeClick}
      className="flex flex-row items-center justify-center gap-1 size-12 md:size-13 p-0 rounded-full text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
    >
      <ThumbsUp
        className={`size-6 md:size-5 shrink-0 transition-none ${
          hasLiked ? "text-emerald-500 fill-emerald-500" : ""
        }`}
      />
      <span className={`text-lg md:text-base font-medium leading-none ${hasLiked ? "text-emerald-500 font-bold" : ""}`}>
        {likesCount}
      </span>
    </Button>
  );
}