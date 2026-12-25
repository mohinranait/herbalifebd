/** Bangla letters in Latin, so that a Bangla name still gives a readable web address. */
const CONSONANTS: Record<string, string> = {
  ক: "k", খ: "kh", গ: "g", ঘ: "gh", ঙ: "ng", চ: "ch", ছ: "ch", জ: "j", ঝ: "jh", ঞ: "n",
  ট: "t", ঠ: "th", ড: "d", ঢ: "dh", ণ: "n", ত: "t", থ: "th", দ: "d", ধ: "dh", ন: "n",
  প: "p", ফ: "f", ব: "b", ভ: "bh", ম: "m", য: "j", র: "r", ল: "l", শ: "sh", ষ: "sh", স: "s", হ: "h",
  // These three are always two characters after normalize("NFC")
  "ড\u09BC": "r", "ঢ\u09BC": "rh", "য\u09BC": "y",
};

const OTHER_SIGNS: Record<string, string> = {
  অ: "o", আ: "a", ই: "i", ঈ: "i", উ: "u", ঊ: "u", ঋ: "ri", এ: "e", ঐ: "oi", ও: "o", ঔ: "ou",
  "া": "a", "ি": "i", "ী": "i", "ু": "u", "ূ": "u", "ৃ": "ri", "ে": "e", "ৈ": "oi", "ো": "o", "ৌ": "ou",
  "্": "", "ৎ": "t", "ং": "ng", "ঃ": "", "ঁ": "",
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4", "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};

function banglaToLatin(text: string): string {
  const letters =
    text
      .normalize("NFC")
      // A joined য is not a "j": ট্যাবলেট is "tabolet", ব্যবহার is "byobohar"
      .replace(/\u09CD\u09AF(?=\u09BE)/g, "")
      .replace(/\u09CD\u09AF(?!\u09BC)/g, "\u09CD\u09AF\u09BC")
      .match(/[ডঢয]\u09BC|[\s\S]/g) || [];
  return letters
    .map((letter, i) => {
      const consonant = CONSONANTS[letter];
      if (consonant === undefined) return OTHER_SIGNS[letter] ?? letter;
      // Two consonants in a row have an unwritten "o" between them: কলম is "kolom"
      return CONSONANTS[letters[i + 1]] === undefined ? consonant : `${consonant}o`;
    })
    .join("");
}

/** The part of a web address made from a name: only a-z, 0-9 and "-". Empty when nothing of it is left. */
export function slugify(text: string): string {
  return banglaToLatin(text)
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** A product's slug is never empty: without one its page cannot be opened. */
export function productSlug(typed: string | null | undefined, name: string | null | undefined): string {
  return slugify(typed || "") || slugify(name || "") || `product-${Date.now().toString(36)}`;
}
