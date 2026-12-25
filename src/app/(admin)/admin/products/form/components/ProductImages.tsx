"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Plus, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  /** Every address once; the first one is the primary picture. */
  images: string[];
  onChange: (images: string[]) => void;
  onAdd: () => void;
};

const moveTo = (images: string[], url: string, index: number) => {
  const others = images.filter((image) => image !== url);
  others.splice(index, 0, url);
  return others;
};

const toolButton =
  "w-6 h-6 rounded flex items-center justify-center text-white hover:bg-white/25 disabled:opacity-30 disabled:hover:bg-transparent";

/** The product's pictures. Their order is changed by dragging, or with the buttons on each picture. */
export default function ProductImages({ images, onChange, onAdd }: Props) {
  const [dragged, setDragged] = useState<string | null>(null);

  // On the window: a picture that changes its place loses the pointer that holds it
  useEffect(() => {
    if (!dragged) return;

    const move = (e: PointerEvent) => {
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-image]")?.dataset.image;
      if (over && over !== dragged) onChange(moveTo(images, dragged, images.indexOf(over)));
    };
    const stop = () => setDragged(null);

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [dragged, images, onChange]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {images.map((url, i) => (
          <div
            key={url}
            data-image={url}
            onPointerDown={(e) => {
              if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
              setDragged(url);
            }}
            className={cn(
              // Sideways it is dragged, up and down a phone still scrolls the page
              "group relative w-28 h-28 rounded-lg overflow-hidden border bg-slate-50 dark:bg-slate-900 shadow-2xs select-none touch-pan-y",
              dragged === url
                ? "border-primary ring-2 ring-primary opacity-60 cursor-grabbing"
                : "border-slate-200 dark:border-slate-800 cursor-grab"
            )}
          >
            <Image
              src={url}
              alt={`Product image ${i + 1}`}
              fill
              sizes="112px"
              draggable={false}
              className="object-cover pointer-events-none"
            />

            <span
              className={cn(
                "absolute top-1 left-1 text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-0.5 shadow-xs",
                i === 0 ? "bg-primary text-primary-foreground" : "bg-slate-900/70 text-white"
              )}
            >
              {i === 0 ? (
                <>
                  <Star size={10} className="fill-current" /> Primary
                </>
              ) : (
                i + 1
              )}
            </span>

            <div
              className={cn(
                "absolute inset-x-0 bottom-0 flex justify-between bg-slate-900/70 p-0.5 transition-opacity opacity-0 focus-within:opacity-100 pointer-coarse:opacity-100",
                !dragged && "group-hover:opacity-100"
              )}
            >
              <button
                type="button"
                className={toolButton}
                disabled={i === 0}
                onClick={() => onChange(moveTo(images, url, i - 1))}
                title="Move left"
                aria-label={`Move image ${i + 1} left`}
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                className={toolButton}
                disabled={i === 0}
                onClick={() => onChange(moveTo(images, url, 0))}
                title="Make primary"
                aria-label={`Make image ${i + 1} the primary image`}
              >
                <Star size={13} />
              </button>
              <button
                type="button"
                className={cn(toolButton, "hover:bg-rose-600")}
                onClick={() => onChange(images.filter((image) => image !== url))}
                title="Remove image"
                aria-label={`Remove image ${i + 1}`}
              >
                <Trash2 size={13} />
              </button>
              <button
                type="button"
                className={toolButton}
                disabled={i === images.length - 1}
                onClick={() => onChange(moveTo(images, url, i + 1))}
                title="Move right"
                aria-label={`Move image ${i + 1} right`}
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={onAdd}
          className="w-28 h-28 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-primary transition-colors flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-primary bg-slate-50/50 dark:bg-slate-900/50 shrink-0"
        >
          <Plus size={20} />
          <span className="text-[10px] font-bold">Add Images</span>
        </button>
      </div>

      <p className="text-xs text-slate-400">
        {images.length === 0
          ? "No images yet. Click “Add Images” to upload new ones or choose from the media library, several at once."
          : images.length > 1 && "Drag an image to change its position. The first one is the primary image."}
      </p>
    </div>
  );
}
