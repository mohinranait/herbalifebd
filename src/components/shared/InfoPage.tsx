import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { BASE_URL } from "@/lib/envSecret";
import { getAppSetting } from "@/lib/get-app-setting";
import { shopContact } from "@/lib/shop-contact";

/** Title and address of one of the information pages, with the name of the shop. */
export async function infoMetadata(path: string, title: string, description: string): Promise<Metadata> {
  const { name } = shopContact(await getAppSetting());
  return {
    title: `${title} | ${name}`,
    description,
    alternates: { canonical: `${BASE_URL}${path}` },
  };
}

/** A page of text about the shop; how to reach the shop stands at the end of each one. */
export default async function InfoPage({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const setting = await getAppSetting();
  const { address, phone } = shopContact(setting);
  const email = setting?.contactEmail?.trim();

  return (
    <div className="bg-[#f8fafc] px-3 py-6 sm:px-4 sm:py-10">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
        <header className="border-b border-slate-100 pb-5">
          <h1 className="text-2xl font-bold text-slate-800 sm:text-3xl">{title}</h1>
          {intro && <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">{intro}</p>}
        </header>

        <div className="space-y-7 py-6">{children}</div>

        <footer className="space-y-2 border-t border-slate-100 pt-5 text-sm text-slate-600">
          <p className="font-bold text-slate-800">যোগাযোগ</p>
          {phone && (
            <a href={`tel:${phone}`} className="flex items-center gap-2 hover:text-brand">
              <Phone className="h-4 w-4 shrink-0 text-brand" /> {phone}
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`} className="flex items-center gap-2 break-all hover:text-brand">
              <Mail className="h-4 w-4 shrink-0 text-brand" /> {email}
            </a>
          )}
          {address && (
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-brand" /> {address}
            </p>
          )}
          <Link href="/contact-us" className="inline-block font-semibold text-brand hover:underline">
            আমাদের মেসেজ পাঠান
          </Link>
        </footer>
      </article>
    </div>
  );
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 text-sm leading-relaxed text-slate-600 sm:text-base [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
      <h2 className="text-lg font-bold text-slate-800">{title}</h2>
      {children}
    </section>
  );
}
