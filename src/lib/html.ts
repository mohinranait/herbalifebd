/** Text that is already HTML: `html` puts it in as it is. */
class SafeHtml {
  constructor(readonly text: string) {}
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function toHtml(value: unknown): string {
  if (value instanceof SafeHtml) return value.text;
  if (Array.isArray(value)) return value.map(toHtml).join("");
  if (value === null || value === undefined || value === false) return "";
  return escapeHtml(String(value));
}

/**
 * Builds HTML in which every inserted value is only text. A customer types their own name,
 * address and note: written into a page as they are, code in them would run for the admin.
 *
 *   html`<p>${order.fullName}</p>`          the name, escaped
 *   html`<ul>${names.map((n) => html`<li>${n}</li>`)}</ul>`   nested pieces stay HTML
 */
export const html = (strings: TemplateStringsArray, ...values: unknown[]) =>
  new SafeHtml(strings.reduce((out, part, i) => out + toHtml(values[i - 1]) + part));

export type { SafeHtml };
