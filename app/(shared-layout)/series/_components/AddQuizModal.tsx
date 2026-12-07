"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Trash2 } from "lucide-react";
import {
  useSeriesStore,
  StagedQuizQuestion,
} from "@/stores/useSeriesStore";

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
  onSuccess?: () => void;
}

export function AddQuizModal({
  open,
  onOpenChange,
  onSuccess,
}: AddQuizModalProps) {
  const addStagedQuiz = useSeriesStore((state) => state.addStagedQuiz);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<StagedQuizQuestion[]>([
    makeQuestion(),
  ]);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setQuestions([makeQuestion()]);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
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

    addStagedQuiz({
      title: title.trim(),
      description: description.trim(),
      questions: cleanedQuestions,
      _creationTime: Date.now(),
    });

    resetForm();
    onOpenChange(false);
    onSuccess?.();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) resetForm();
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add Quiz to Series</DialogTitle>
          <DialogDescription>
            Enter a title, description, and questions. It will be saved when you create the series.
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
              onClick={addQuestion}
              className="gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Question
            </Button>
          </div>

          <ScrollArea className="max-h-[45vh] pr-3">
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
                      <select
                        value={question.type}
                        onChange={(e) => {
                          const nextType = e.target.value as QuestionType;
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
                        className="h-7 rounded-md border border-zinc-200 dark:border-zinc-800 bg-background px-2 text-xs"
                      >
                        <option value="multiple_choice">Multiple Choice</option>
                        <option value="true_false">True / False</option>
                      </select>

                      {questions.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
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
                    onChange={(e) =>
                      updateQuestion(qIndex, (q) => ({
                        ...q,
                        prompt: e.target.value,
                      }))
                    }
                  />

                  <div className="flex flex-col gap-2">
                    {question.options.map((opt, optIndex) => (
                      <div key={optIndex} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-answer-${qIndex}`}
                          checked={question.correctOptionIndex === optIndex}
                          onChange={() =>
                            updateQuestion(qIndex, (q) => ({
                              ...q,
                              correctOptionIndex: optIndex,
                            }))
                          }
                          title="Mark as correct answer"
                          className="h-4 w-4 accent-emerald-600 cursor-pointer"
                        />
                        <Input
                          placeholder={`Option ${optIndex + 1}`}
                          value={opt}
                          disabled={question.type === "true_false"}
                          onChange={(e) =>
                            updateQuestion(qIndex, (q) => {
                              const nextOptions = [...q.options];
                              nextOptions[optIndex] = e.target.value;
                              return { ...q, options: nextOptions };
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <Input
                    placeholder="Explanation (optional)"
                    value={question.explanation ?? ""}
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
              onClick={() => {
                resetForm();
                onOpenChange(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}