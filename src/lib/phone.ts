const BANGLA_ZERO = "০".charCodeAt(0);

/**
 * A Bangladeshi mobile number as 01XXXXXXXXX, or null when it is not one. Customers also
 * type it as +880 1711-000000, with spaces, without the first 0, or in Bangla digits.
 */
export function normalizePhone(value: unknown): string | null {
  const digits = String(value ?? "")
    .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - BANGLA_ZERO))
    .replace(/[\s\-().]/g, "")
    .replace(/^(\+|00)?88(?=01)/, "");
  const phone = digits.length === 10 ? `0${digits}` : digits;
  return /^01[3-9]\d{8}$/.test(phone) ? phone : null;
}

export const PHONE_MESSAGE = "সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX, ১১ ডিজিট)";
