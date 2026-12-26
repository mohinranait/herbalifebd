/**
 * What Meta may recognise a customer by. The browser (Pixel) and the server (Conversions API) both
 * take it from here: Meta only sees that two events are of the same person when the values were
 * cleaned up in the same way before they are hashed. The rules are the ones of the Pixel itself.
 */
export interface MatchSource {
  userId?: string | null;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  postalCode?: string | null;
  country?: string | null;
}

// eslint-disable-next-line no-useless-escape
const PUNCTUATION = /[!"#$%&'()*+,\-./:;<=>?@\[\\\]^_`{|}~\s]+/g;

/** 01712-345678 → 8801712345678: Meta needs the country code. */
export function phoneDigits(phone?: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) return `88${digits}`;
  if (digits.length === 10 && digits.startsWith("1")) return `880${digits}`;
  return digits;
}

export function splitName(fullName?: string | null): { firstName?: string; lastName?: string } {
  const [firstName, ...rest] = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  return { firstName, lastName: rest.join(" ") || undefined };
}

/** A delivery area ("Inside Dhaka", "Outside Dhaka") is no city: only the first one tells which city it is. */
function cityOf(area?: string | null): string {
  const name = (area ?? "").toLowerCase();
  if (/outside|sub|বাহির|বাইরে|সারা/.test(name)) return "";
  if (/dhaka|ঢাকা/.test(name)) return "dhaka";
  const latin = name.replace(/[^a-z0-9]+/g, "");
  return /^[a-z]/.test(latin) ? latin : "";
}

/** The values under the names Meta uses, not hashed yet. Null when nothing is known about the customer. */
export function metaMatchData(customer?: MatchSource | null): Record<string, string> | null {
  if (!customer) return null;
  const { firstName, lastName } = splitName(customer.fullName);

  const known = Object.entries({
    em: customer.email?.trim().toLowerCase(),
    ph: phoneDigits(customer.phone),
    fn: firstName?.toLowerCase().replace(PUNCTUATION, ""),
    ln: lastName?.toLowerCase().replace(PUNCTUATION, ""),
    ct: cityOf(customer.city),
    zp: customer.postalCode?.toLowerCase().replace(/[\s-]+/g, ""),
    external_id: customer.userId && String(customer.userId),
  }).filter((entry): entry is [string, string] => Boolean(entry[1]));
  if (known.length === 0) return null;

  return { ...Object.fromEntries(known), country: customer.country?.trim().toLowerCase() || "bd" };
}
