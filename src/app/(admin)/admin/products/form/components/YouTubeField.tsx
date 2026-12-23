"use client";

import { useState } from "react";
import Image from "next/image";
import { AlertTriangle, CheckCircle2, ExternalLink, Play, Video, X } from "lucide-react";

import { Input } from "@/components/ui/input";
import { parseYouTubeUrl, youTubeThumbnail } from "@/lib/youtube";
import { FormField } from "./FormField";

interface YouTubeFieldProps {
  value: string;
  onChange: (url: string) => void;
  error?: string;
}

/** Paste a YouTube link, see right away which video customers will get. */
export default function YouTubeField({ value, onChange, error }: YouTubeFieldProps) {
  const video = parseYouTubeUrl(value);
  const [missingId, setMissingId] = useState<string | null>(null);
  const isMissing = Boolean(video) && missingId === video?.id;

  return (
    <FormField
      label="YouTube Video (Optional)"
      hint="Open the video on YouTube, press Share, copy the link and paste it here. Normal videos and Shorts both work."
      error={error}
    >
      <div className="relative">
        <Video className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <Input
          type="text"
          inputMode="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="YouTube video link"
          aria-invalid={Boolean(error)}
          placeholder="Paste a YouTube link, e.g. https://youtu.be/..."
          className="h-9 pl-9 pr-9 text-xs rounded-md"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Remove video"
            title="Remove video"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded flex items-center justify-center text-slate-400 hover:text-rose-500 cursor-pointer"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {video && (
        <div className="mt-2 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-2">
          <div className="relative w-32 aspect-video shrink-0 overflow-hidden rounded-md bg-black">
            {!isMissing && (
              <Image
                key={video.id}
                src={youTubeThumbnail(video.id)}
                alt="Video cover"
                fill
                sizes="128px"
                className="object-cover"
                onError={() => setMissingId(video.id)}
              />
            )}
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center">
                <Play size={14} className="ml-0.5 fill-current" />
              </span>
            </span>
          </div>

          <div className="min-w-40 flex-1 space-y-1 text-xs">
            {isMissing ? (
              <p className="flex items-center gap-1.5 font-semibold text-amber-600">
                <AlertTriangle size={14} className="shrink-0" />
                Video not found on YouTube. Check the link.
              </p>
            ) : (
              <p className="flex items-center gap-1.5 font-semibold text-emerald-600">
                <CheckCircle2 size={14} className="shrink-0" />
                {video.isShort ? "YouTube Short" : "YouTube video"} will show on the product page
              </p>
            )}
            <a
              href={`https://www.youtube.com/watch?v=${video.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-500 hover:text-primary hover:underline"
            >
              Open on YouTube <ExternalLink size={12} />
            </a>
          </div>
        </div>
      )}
    </FormField>
  );
}
