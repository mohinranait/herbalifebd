"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  useGetAdminQuestionsQuery,
  useUpdateAdminQuestionMutation,
  useDeleteAdminQuestionMutation,
  IProductQuestion,
} from "@/redux/service/questions";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { HelpCircle, Trash2, Send, Loader2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function AdminQuestionsPage() {
  const { data, isLoading } = useGetAdminQuestionsQuery();
  const [updateQuestion, { isLoading: saving }] = useUpdateAdminQuestionMutation();
  const [deleteQuestion] = useDeleteAdminQuestionMutation();
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});

  const questions = data?.data || [];

  const handleSaveAnswer = async (item: IProductQuestion) => {
    const answerText = (draftAnswers[item.id] ?? item.answer ?? "").trim();
    if (!answerText) {
      toast.error("Please enter an answer before saving");
      return;
    }
    try {
      await updateQuestion({ id: item.id, answer: answerText }).unwrap();
      toast.success("Answer saved!");
    } catch {
      toast.error("Failed to save answer");
    }
  };

  const handleTogglePublish = async (item: IProductQuestion) => {
    try {
      await updateQuestion({
        id: item.id,
        isPublished: item.isPublished === false,
      }).unwrap();
      toast.success(item.isPublished === false ? "Published" : "Hidden");
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this question?")) return;
    try {
      await deleteQuestion(id).unwrap();
      toast.success("Question deleted");
    } catch {
      toast.error("Failed to delete question");
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl mx-auto w-full">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <HelpCircle className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Product Q&A</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Answer customer product questions and moderate visibility
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Customer Questions ({questions.length})</CardTitle>
          <CardDescription>
            A new question is hidden until you answer it. Your first answer shows it on the product page.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading questions...
            </div>
          ) : questions.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No product questions submitted yet.
            </div>
          ) : (
            questions.map((item) => {
              const draft = draftAnswers[item.id] ?? item.answer ?? "";
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border bg-card space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">{item.userName}</span>
                        {item.userPhone && (
                          <span className="text-xs text-muted-foreground">({item.userPhone})</span>
                        )}
                        <Badge variant={item.answer ? "default" : "secondary"} className="text-[10px]">
                          {item.answer ? "Answered" : "Pending Answer"}
                        </Badge>
                        {item.isPublished === false && (
                          <Badge variant="outline" className="text-[10px] text-amber-700 border-amber-200 bg-amber-50">
                            Not shown to customers
                          </Badge>
                        )}
                      </div>
                      {item.product && (
                        <Link
                          href={`/products/${item.product.slug}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          <span>{item.product.name}</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span>Visible</span>
                        <Switch
                          checked={item.isPublished !== false}
                          onCheckedChange={() => handleTogglePublish(item)}
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(item.id)}
                        className="text-rose-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-muted/50 text-sm">
                    <span className="font-bold text-xs uppercase text-muted-foreground mr-2">Q:</span>
                    {item.question}
                    {item.createdAt && (
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {format(new Date(item.createdAt), "dd MMM yyyy, hh:mm a")}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Textarea
                      value={draft}
                      onChange={(e) =>
                        setDraftAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Write your reply to the customer..."
                      className="min-h-16 text-sm"
                    />
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        disabled={saving}
                        onClick={() => handleSaveAnswer(item)}
                        className="gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{item.answer ? "Update Answer" : "Post Answer"}</span>
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
