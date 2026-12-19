"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { StagedQuizQuestion, useSeriesStore } from "@/stores/useSeriesStore";
import { useMutation } from "convex/react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

type QuestionType = "multiple_choice" | "true_false";

function makeQuestion(type: QuestionType = "multiple_choice"): StagedQuizQuestion {
  return {
    prompt: "",
    type,
    options: type === "true_false" ? ["True", "False"] : ["", "", "", ""],
    correctOptionIndex: 0,
    explanation: "",
  };
}

interface AddQuizModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seriesId?: Id<"series">;
  onSuccess?: () => void;
}

export function AddQuizModal({
  open,
  onOpenChange,
  seriesId,
  onSuccess,
}: AddQuizModalProps) {
  const addStagedQuiz = useSeriesStore((state) => state.addStagedQuiz);
  const createQuiz = useMutation(api.quizzes.createQuiz);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<StagedQuizQuestion[]>([
    makeQuestion(),
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setQuestions([makeQuestion()]);
    setIsSaving(false);
    setError(null);
  };

  const addQuestion = () => {
    setQuestions((prev) => [...prev, makeQuestion()]);
  };

  const removeQuestion = (index: number) => {
      setQuestions((prev) => 
        prev.length > 1 ? prev.filter((_, i) => i !== index) : prev
      );
  };

  const updateQuestion = (
    index: number,
    updater: (q: StagedQuizQuestion) => StagedQuizQuestion
  ) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? updater(q) : q)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setError(null);

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (!trimmedTitle) {
      setError("Please enter a quiz title.");
      return;
    }

    const cleanedQuestions = questions
      .map((q) => ({
        prompt: q.prompt.trim(),
        type: q.type,
        options: q.options.map((opt) => opt.trim()),
        correctOptionIndex: q.correctOptionIndex,
        explanation: q.explanation?.trim() || undefined,
      }))
      .filter(
        (q) =>
          q.prompt.length > 0 &&
          q.options.length >= 2 &&
          q.options.every((opt) => opt.length > 0)
      );

    if (cleanedQuestions.length === 0) {
      setError("Add at least one complete question with all options filled in.");
      return;
    }

    setIsSaving(true);

    try {
      const result = await createQuiz({
        ...(seriesId ? { seriesId } : {}),
        title: trimmedTitle,
        description: trimmedDescription,
        questions: cleanedQuestions,
      });

      addStagedQuiz({
        _id: result.quizId,
        slug: result.slug,
        title: trimmedTitle,
        description: trimmedDescription,
        questions: cleanedQuestions,
        questionCount: cleanedQuestions.length,
        _creationTime: result.quiz?._creationTime ?? Date.now(),
      });

      resetForm();
      onOpenChange(false);
      onSuccess?.();
    } catch (err: any) {
      setError(err?.message || "Failed to create quiz.");
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (isSaving) return;
        if (!nextOpen) resetForm();
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add Quiz to Series</DialogTitle>
          <DialogDescription>
            Enter a title, description, and questions. This quiz will be saved immediately and added to your series list.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground">
              Title
            </label>
            <Input 
              placeholder="Quiz title..."
              value={title}
              disabled={isSaving}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-muted-foreground">
              Description
            </label>
            <Input 
              placeholder="Quiz description..."
              value={description}
              disabled={isSaving}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold text-muted-foreground">
              Questions ({questions.length})
            </span>
            <Button 
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={addQuestion}
              className="cursor-pointer gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Question
            </Button>
          </div>

          <ScrollArea scrollbarWidth={4} className="max-h-[25vh] pr-2">
            <div className="flex flex-col gap-3">
              {questions.map((question, qIndex) => (
                <div
                  key={qIndex}
                  className="flex flex-col gap-2.5 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-card"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Question {qIndex + 1}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <Select
                        value={question.type}
                        disabled={isSaving}
                        onValueChange={(value) => {
                          const nextType = value as QuestionType;
                          updateQuestion(qIndex, (q) => ({
                            ...q,
                            type: nextType,
                            options:
                              nextType === "true_false"
                                ? ["True", "False"]
                                : ["", "", "", ""],
                            correctOptionIndex: 0,
                          }));
                        }}
                      >
                        <SelectTrigger className="h-7 w-[140px] text-xs cursor-pointer">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="multiple_choice" className="text-xs cursor-pointer">
                            Multiple Choice
                          </SelectItem>
                          <SelectItem value="true_false" className="text-xs cursor-pointer">
                            True / False
                          </SelectItem>
                        </SelectContent>
                      </Select>

                      {questions.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={isSaving}
                          className="h-7 w-7 text-zinc-400 hover:text-red-500"
                          onClick={() => removeQuestion(qIndex)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />  
                        </Button>
                      )}
                    </div>
                  </div>

                  <Input 
                    placeholder="Question prompt..."
                    value={question.prompt}
                    disabled={isSaving}
                    onChange={(e) =>
                      updateQuestion(qIndex, (q) => ({
                        ...q,
                        prompt: e.target.value,
                      }))
                    }
                  />

                  <RadioGroup
                    value={String(question.correctOptionIndex)}
                    disabled={isSaving}
                    onValueChange={(value) => {
                      const nextIndex = Number(value);
                      updateQuestion(qIndex, (q) => ({
                        ...q,
                        correctOptionIndex: nextIndex,
                      }));
                    }}
                    className="flex flex-col gap-2"
                  >
                    {question.options.map((opt, optIndex) => {
                      const itemId = `q-${qIndex}-opt-${optIndex}`
                      return (
                        <div key={optIndex} className="flex items-center gap-2">
                          <RadioGroupItem 
                            id={itemId}
                            value={String(optIndex)}
                            aria-label={`Mark option ${optIndex + 1} as correct answer`}
                            className="cursor-pointer"
                          />
                          <Input 
                            placeholder={`Option ${optIndex + 1}`}
                            value={opt}
                            disabled={isSaving || question.type === "true_false"}
                            onChange={(e) => 
                              updateQuestion(qIndex, (q) => {
                                const nextOptions = [...q.options];
                                nextOptions[optIndex] = e.target.value;
                                return { ...q, options: nextOptions };
                              })
                            }
                          />
                        </div>
                      );
                    })}
                  </RadioGroup>

                  <Input 
                    placeholder="Explanation (optional)"
                    value={question.explanation ?? ""}
                    disabled={isSaving}
                    onChange={(e) => 
                      updateQuestion(qIndex, (q) => ({
                        ...q,
                        explanation: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </ScrollArea>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={() => {
                resetForm();
                onOpenChange(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving} className="cursor-pointer gap-1.5">
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isSaving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}