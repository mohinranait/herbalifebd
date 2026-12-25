"use client";

import { useState } from "react";
import { UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ErrorResponse } from "@/lib/handle-error";
import { useCreateMediaMutation } from "@/redux/service/media";
import { IMedia } from "@/redux/service/media/type";

/** Cloudinary takes pictures up to 10 MB, and so does the server in one request. */
const MAX_BYTES = 10_000_000;

/** How many pictures are sent at the same time. */
const AT_ONCE = 3;

const count = (n: number) => `${n} image${n === 1 ? "" : "s"}`;

type Props = {
  /** The uploaded pictures, in the order they were chosen. The upload goes on when this box is closed. */
  onUploaded?: (medias: IMedia[]) => void;
};

const UploadMedia = ({ onUploaded }: Props) => {
  const [createMedia] = useCreateMediaMutation();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const upload = async (files: File[]) => {
    if (progress || files.length === 0) return;

    const found: string[] = [];
    const images = files.filter((file) => {
      if (!file.type.startsWith("image/")) found.push(`${file.name}: not an image`);
      else if (file.size > MAX_BYTES) found.push(`${file.name}: larger than 10 MB`);
      else return true;
      return false;
    });

    setProblems([]);
    setProgress({ done: 0, total: images.length });

    const uploaded: (IMedia | undefined)[] = images.map(() => undefined);
    let next = 0;
    const sendOneByOne = async () => {
      while (next < images.length) {
        const index = next++;
        const formData = new FormData();
        formData.append("file", images[index]);
        try {
          const response = await createMedia(formData).unwrap();
          uploaded[index] = response.payload.file;
        } catch (error) {
          const answer = (error as ErrorResponse)?.data as { message?: string; error?: string } | undefined;
          found.push(`${images[index].name}: ${answer?.message || answer?.error || "upload failed"}`);
        }
        setProgress((now) => now && { ...now, done: now.done + 1 });
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, sendOneByOne));

    const medias = uploaded.filter((media): media is IMedia => Boolean(media));
    setProgress(null);
    setProblems(found);
    if (medias.length > 0) toast.success(`${count(medias.length)} uploaded`);
    if (found.length > 0) {
      const names = found.slice(0, 5).join("\n") + (found.length > 5 ? `\nand ${found.length - 5} more` : "");
      toast.error(`${count(found.length)} not uploaded`, {
        description: <span className="whitespace-pre-line break-all">{names}</span>,
        duration: 10_000,
      });
    }
    if (medias.length > 0) onUploaded?.(medias);
  };

  return (
    <div className="space-y-3">
      <label
        className="group relative block w-full cursor-pointer"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          upload(Array.from(e.dataTransfer.files));
        }}
      >
        <div
          className={cn(
            "w-full h-37.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center transition-all duration-300 group-hover:border-blue-500 group-hover:bg-blue-50",
            dragOver && "border-blue-500 bg-blue-50"
          )}
        >
          <div className="flex flex-col items-center gap-2 text-slate-500 group-hover:text-blue-600 transition">
            {progress ? (
              <>
                <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full" />
                <p className="text-sm" role="status">
                  Uploading {Math.min(progress.done + 1, progress.total)} of {progress.total}...
                </p>
              </>
            ) : (
              <>
                <UploadCloud size={36} className="opacity-80" />
                <p className="text-sm font-medium">Click to upload</p>
                <span className="text-xs text-slate-400">PNG, JPG up to 10MB</span>
              </>
            )}
          </div>
        </div>

        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={Boolean(progress)}
          onChange={(e) => {
            upload(Array.from(e.target.files || []));
            // The same picture can be chosen again after it failed
            e.target.value = "";
          }}
        />
      </label>

      {problems.length > 0 && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
          <p className="font-semibold">Not uploaded:</p>
          <ul className="mt-1 list-disc pl-4 space-y-0.5 break-all">
            {problems.map((problem, i) => (
              <li key={i}>{problem}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default UploadMedia;
