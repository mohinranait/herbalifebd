"use client";

import { ComponentProps, useEffect, useState } from "react";

const TYPE_MS = 70;
const ERASE_MS = 35;
const HOLD_MS = 1800; // full sentence stays readable
const GAP_MS = 400; // empty, before the next sentence

/** Whole letters: cutting Bangla text by code unit would split a letter from its vowel sign. */
const toLetters = (text: string) =>
  typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(text), (s) => s.segment)
    : Array.from(text);

type Props = Omit<ComponentProps<"input">, "placeholder"> & {
  value: string;
  /** Typed and erased one after the other, forever */
  phrases: string[];
};

/** Search field whose placeholder types itself. Keeps its own state so only the input re-renders. */
export default function SearchInput({ phrases, value, ...props }: Props) {
  const [placeholder, setPlaceholder] = useState(phrases[0]);
  const key = phrases.join("\n");
  const isEmpty = value === "";

  useEffect(() => {
    // Nothing to see while there is text; and some people ask for no motion
    if (!isEmpty || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const sentences = key.split("\n").map(toLetters);
    let index = 0;
    let length = sentences[0].length; // the first one is already on screen
    let erasing = true;
    let timer: ReturnType<typeof setTimeout>;

    const step = () => {
      length += erasing ? -1 : 1;
      const letters = sentences[index];
      setPlaceholder(letters.slice(0, length).join(""));

      let wait = erasing ? ERASE_MS : TYPE_MS;
      if (erasing && length <= 0) {
        erasing = false;
        length = 0;
        index = (index + 1) % sentences.length;
        wait = GAP_MS;
      } else if (!erasing && length >= letters.length) {
        erasing = true;
        wait = HOLD_MS;
      }
      timer = setTimeout(step, wait);
    };

    timer = setTimeout(step, HOLD_MS);
    return () => {
      clearTimeout(timer);
      setPlaceholder(sentences[0].join(""));
    };
  }, [key, isEmpty]);

  return <input type="text" aria-label={phrases[0]} {...props} value={value} placeholder={placeholder} />;
}
