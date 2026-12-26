import { seal, unseal } from "./secret-box";
import { SocialKeys, SocialProvider, callbackUrl, checkKeys } from "./social-login";
import { getSavedSocialLogin, safe } from "./storefront-data";

/**
 * Where the keys for the login with Google and Facebook come from: Admin → Configurations, or
 * .env for a provider that has none there.
 */

/** As it is in the database. `secret` is sealed. `status` is missing until the admin touches the switch. */
type SavedKeys = { status?: boolean; id?: string; secret?: string };
export type SavedSocialLogin = Partial<Record<SocialProvider, SavedKeys>>;

/** What the admin panel is told. Never the secret itself. */
export type SocialLoginConfig = {
  status: boolean;
  id: string;
  /** The end of the secret, to recognise it by */
  secretEnd: string;
  /** Saved, but by a server with another JWT_SECRET */
  secretLost: boolean;
  fromEnv: boolean;
  callbackUrl: string;
};

/** Something the admin has to correct. */
export class SocialLoginInputError extends Error {}

const NAMES = {
  google: { provider: "Google", id: "Client ID", secret: "Client Secret" },
  facebook: { provider: "Facebook", id: "App ID", secret: "App Secret" },
} as const;

const ID_FORMAT = {
  google: { valid: /^[\w.-]+\.apps\.googleusercontent\.com$/, hint: "it ends with .apps.googleusercontent.com" },
  facebook: { valid: /^\d{6,30}$/, hint: "it has only digits" },
} as const;

const envKeys = (provider: SocialProvider): Partial<SocialKeys> =>
  provider === "google"
    ? { id: process.env.GOOGLE_CLIENT_ID?.trim(), secret: process.env.GOOGLE_CLIENT_SECRET?.trim() }
    : { id: process.env.FACEBOOK_APP_ID?.trim(), secret: process.env.FACEBOOK_APP_SECRET?.trim() };

/** The keys that count, whether the login is switched on or not. An id never gets the secret of another one. */
function keysInUse(provider: SocialProvider, saved: SavedKeys | undefined): Partial<SocialKeys> & { fromEnv: boolean } {
  const env = envKeys(provider);
  if (!saved?.id) return { ...env, fromEnv: Boolean(env.id) };

  const secret = saved.secret ? unseal(saved.secret) : null;
  if (secret) return { id: saved.id, secret, fromEnv: false };
  return env.id === saved.id && env.secret ? { ...env, fromEnv: true } : { id: saved.id, fromEnv: false };
}

/** The keys of a provider, or null while its login is off or not set up. */
export async function socialKeys(provider: SocialProvider): Promise<SocialKeys | null> {
  const saved = (await safe(getSavedSocialLogin(), null))?.[provider];
  if (saved?.status === false) return null;
  const { id, secret } = keysInUse(provider, saved);
  return id && secret ? { id, secret } : null;
}

export const socialLoginOn = async (provider: SocialProvider) => (await socialKeys(provider)) !== null;

export function socialLoginForAdmin(provider: SocialProvider, saved: SavedSocialLogin | null | undefined): SocialLoginConfig {
  const own = saved?.[provider];
  const { id = "", secret = "", fromEnv } = keysInUse(provider, own);
  return {
    status: own?.status !== false && Boolean(id && secret),
    id,
    secretEnd: secret.slice(-4),
    secretLost: Boolean(own?.id && own.secret && !secret),
    fromEnv,
    callbackUrl: callbackUrl(provider),
  };
}

const text = (value: unknown) => {
  // Not taken for empty: two empty fields take the keys out
  if (typeof value !== "string") throw new SocialLoginInputError("The keys did not arrive. Please try again.");
  return value.trim().slice(0, 500);
};

/**
 * What to save after a change in the admin panel. `keys` comes from the form: an empty secret
 * means "keep the one I have". New keys, and keys that are switched on, are first tried at the
 * provider: with wrong ones every customer who presses the button would end on an error page.
 */
export async function changeSocialLogin(
  provider: SocialProvider,
  saved: SavedKeys | undefined,
  { keys, status }: { keys?: { id?: unknown; secret?: unknown }; status?: boolean }
): Promise<{ value: SavedKeys; warning?: string }> {
  const name = NAMES[provider];
  const current = keysInUse(provider, saved);
  let { id = "", secret = "" } = current;

  if (keys) {
    const newSecret = text(keys.secret);
    const newId = text(keys.id);
    if (!newId && !newSecret) return { value: { status: false } }; // both emptied: the keys are taken out

    if (!ID_FORMAT[provider].valid.test(newId)) {
      throw new SocialLoginInputError(`This is not a valid ${name.id}: ${ID_FORMAT[provider].hint}.`);
    }
    if (!newSecret && newId !== id) throw new SocialLoginInputError(`The ${name.id} is new: enter its ${name.secret} too.`);
    id = newId;
    secret = newSecret || secret;
  }

  const on = status ?? saved?.status ?? true;
  if (!keys && !on) return { value: { ...saved, status: false } };
  if (!id || !secret) throw new SocialLoginInputError(`Enter the ${name.id} and the ${name.secret} first.`);

  const { accepted, reason } = await checkKeys(provider, { id, secret });
  if (accepted === false) {
    throw new SocialLoginInputError(`${name.provider} does not accept these keys${reason ? `: ${reason}` : "."}`);
  }

  return {
    value: keys ? { status: on, id, secret: seal(secret) } : { ...saved, status: on },
    ...(accepted === null
      ? { warning: `Saved, but ${name.provider} did not answer, so the keys are not checked. Please try the login once.` }
      : {}),
  };
}
