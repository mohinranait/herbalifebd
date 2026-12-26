import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { JWT_SECRET } from "./envSecret";

/**
 * Secrets that are entered in the admin panel are encrypted before they are saved: the database
 * alone does not give them away. The key comes from JWT_SECRET, so a server with another
 * JWT_SECRET cannot read them, and they have to be entered again there.
 */
const VERSION = "v1";

function key(): Buffer {
  if (!JWT_SECRET) throw new Error("JWT_SECRET is not set");
  return Buffer.from(hkdfSync("sha256", JWT_SECRET, "", "secrets saved by the admin", 32));
}

export function seal(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [VERSION, ...[iv, cipher.getAuthTag(), body].map((part) => part.toString("base64url"))].join(".");
}

/** The secret, or null when it was sealed with another key or changed since. */
export function unseal(sealed: string): string | null {
  try {
    const [version, iv, tag, body] = sealed.split(".");
    if (version !== VERSION) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"), { authTagLength: 16 });
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
