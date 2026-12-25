import { ProductDetailss } from './components/product-details2';
import { IProduct } from '@/redux/service/products/type';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BASE_URL } from '@/lib/envSecret';
import {
  getProductBySlug,
  getProductComments,
  getProductList,
  getProductQuestions,
  safe,
} from '@/lib/storefront-data';
import { getAppSetting } from '@/lib/get-app-setting';
import { productJsonLd } from '@/lib/product-jsonld';
import { shopContact } from '@/lib/shop-contact';
import QueryHydrator from '@/providers/QueryHydrator';
import { relatedProductsQuery } from './components/RelatedProducts';

type Props = {
  params: Promise<{ slug: string }>;
};

/**
 * Makes these pages static: each one is built on its first visit and kept, so every later
 * visitor gets a finished page, and <Link> can load it before it is clicked. No product is
 * built in advance (a build must not depend on the products). When a product changes, its
 * page is renewed: see CACHE_RULES in src/prisma/db.ts.
 */
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return [];
}

// generateMetadata and the page ask for the same product: it is read once.
// A database error is not caught here: it must show the error page, not a "not found"
// that would then be kept for the next visitors.
const loadProduct = async (slug: string) =>
  (await getProductBySlug(decodeURIComponent(slug))) as IProduct | null;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadProduct(slug);

  if (!product) notFound();

  const image = product?.gallery?.[0] || '';

  const title = product?.seoTitle || product?.name;
  const description = product?.seoDescription || product?.shortDescription || '';

  return {
    title,
    description,
    keywords: product?.tags?.join(',') || '',

    alternates: {
      canonical: `${BASE_URL}/products/${slug}`,
    },

    openGraph: {
      title,
      description,
      url: `${BASE_URL}/products/${slug}`,
      type: 'website',

      images: [
        {
          secureUrl: image || '',
          url: image,
          width: 1200,
          height: 630,
          alt: product?.name,
        },
      ],
    },

    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

const ProductDetails = async ({ params }: Props) => {
  const { slug } = await params;
  const product = await loadProduct(slug);

  if (!product) notFound();

  // Start the related products now; that section picks up this same promise
  if (product.categoryId) {
    void getProductList(relatedProductsQuery(product.categoryId)).catch(() => null);
  }

  const [settings, comments, questions] = await Promise.all([
    getAppSetting(),
    safe(getProductComments(product.id), null),
    safe(getProductQuestions(product.id), null),
  ]);

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: productJsonLd(product, shopContact(settings).name) }}
      />
      {/* Reviews and questions arrive inside the HTML: their tabs render at once */}
      <QueryHydrator
        entries={[
          {
            endpointName: 'getCommentByProductId',
            arg: { productId: product.id, params: 'accessMode=public' },
            value: comments,
          },
          { endpointName: 'getProductQuestions', arg: product.id, value: questions },
        ]}
      />
      <ProductDetailss product={product} />
    </div>
  );
};

export default ProductDetails;
