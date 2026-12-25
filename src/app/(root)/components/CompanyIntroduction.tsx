import { Button } from "@/components/ui/button";
import { getShopTexts, safe } from "@/lib/storefront-data";
import { cn } from "@/lib/utils";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

/** "About company" of Admin → Site Content. */
export default async function CompanyIntroduction() {
  const texts = await safe(getShopTexts(), null);
  const company = texts?.company;
  if (!company) return null;

  return (
    <section className="py-6 lg:py-12">
      <div
        className={cn(
          "container mx-auto grid items-center gap-6 px-4 lg:gap-12",
          company.image && "lg:grid-cols-2"
        )}
      >
        {company.image && (
          <Image
            src={company.image}
            alt={company.heading || company.title}
            width={900}
            height={600}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="h-56 w-full rounded-2xl object-cover sm:h-80 lg:h-100"
          />
        )}

        <div>
          {company.title && <p className="mb-2 font-semibold text-brand">{company.title}</p>}
          {company.heading && (
            <h2 className="mb-4 text-2xl font-bold leading-tight text-slate-800 lg:text-3xl">{company.heading}</h2>
          )}
          <div className="space-y-4 leading-relaxed text-slate-600">
            {company.paragraphs.map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </div>
          {company.buttonLink && company.buttonText && (
            <Link href={company.buttonLink} className="mt-6 inline-block">
              <Button className="bg-brand text-brand-foreground hover:bg-brand-hover">
                {company.buttonText}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
