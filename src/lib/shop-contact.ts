import { BASE_URL } from "@/lib/envSecret";
import type { IAppSettings } from "@/models/app-setting";

/** How the shop introduces itself on invoices and messages, from Admin → Settings → General. */
export function shopContact(settings: Partial<IAppSettings> | null | undefined) {
  const name = settings?.siteName?.trim() || "Online Store";
  const { street, city, country } = settings?.address ?? {};
  // "http://localhost:3000" is no address to print on an invoice
  const website = (BASE_URL || "").replace(/^https?:\/\//, "").replace(/\/+$/, "");

  return {
    name,
    initial: Array.from(name)[0].toUpperCase(),
    address: [street, city, country].map((part) => part?.trim()).filter(Boolean).join(", "),
    phone: settings?.contactPhone?.trim() || "",
    website: /^(localhost|127\.|\[)/.test(website) ? "" : website,
    /** For a downloaded file: no spaces and no characters Windows refuses */
    fileName: name.replace(/[\s\\/:*?"<>|]+/g, "-").replace(/^-+|-+$/g, "") || "Shop",
  };
}
