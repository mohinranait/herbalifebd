export type Account = { role: string | null; status: string | null };
type Entry = { account: Promise<Account | null>; readAt: number };

// Shared by the proxy and all routes of this server. On globalThis because Next.js bundles
// this module into each of them separately.
const globalForAccounts = globalThis as unknown as { __accounts?: Map<string, Entry> };
const accounts: Map<string, Entry> = (globalForAccounts.__accounts ??= new Map());

const FRESH_MS = 60_000;
const MAX_ACCOUNTS = 5_000;

/** After any change to a user: a ban or another role counts from the next request. */
export const forgetAccounts = () => accounts.clear();

/**
 * Role and status of a user, without a trip to the database on every request. Older than a
 * minute it is still given at once and read anew behind it, for a change that was not made
 * through this server.
 */
export function cachedAccount(id: string, read: (id: string) => Promise<Account | null>): Promise<Account | null> {
  const known = accounts.get(id);
  if (known && Date.now() - known.readAt < FRESH_MS) return known.account;

  const account = read(id);
  if (known) {
    known.readAt = Date.now();
    account.then(
      () => (known.account = account),
      () => {} // the database did not answer: keep what is known
    );
    return known.account;
  }

  if (accounts.size >= MAX_ACCOUNTS) accounts.clear();
  const entry = { account, readAt: Date.now() };
  accounts.set(id, entry);
  account.catch(() => {
    if (accounts.get(id) === entry) accounts.delete(id);
  });
  return account;
}
