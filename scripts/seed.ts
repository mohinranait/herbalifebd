import "dotenv/config";
import bcrypt from "bcryptjs";
import db from "../src/prisma/db";

/**
 * Idempotent seed: every row is matched by a natural key (slug, phone, sku, title…).
 * Missing rows are created, existing seed rows are brought up to date.
 * Run with: npm run db:seed
 */

const img = (path: string) =>
  `https://res.cloudinary.com/demo/image/upload/c_fill,w_800,h_800/${path}`;
const banner = (path: string) =>
  `https://res.cloudinary.com/demo/image/upload/c_fill,w_1600,h_600/${path}`;

async function upsert(collection: string, where: Record<string, unknown>, data: Record<string, unknown>) {
  const existing = await db.orm[collection].where(where).first();
  if (existing) {
    await db.orm[collection].where({ id: existing.id }).update(data);
    return { row: { ...existing, ...data }, created: false };
  }
  const row = await db.orm[collection].create({ ...where, ...data });
  return { row, created: true };
}

const report = (label: string, created: number, total: number) =>
  console.log(`   ✅ ${label}: ${created} created, ${total - created} updated`);

/* -------------------------------------------------------------------------- */
/*                                    Data                                    */
/* -------------------------------------------------------------------------- */

const settingsData = {
  siteName: "Bini Bazar BD",
  siteDescription: "Online shopping in Bangladesh: gadgets, fashion, home essentials and more",
  // Set in Admin > Settings > General
  logo: "",
  footerLogo: "",
  favicon: "",
  contactEmail: "support@example.com",
  contactPhone: "+8801700000000",
  address: {
    street: "Road 11, Block D, Banani",
    city: "Dhaka",
    state: "Dhaka",
    country: "Bangladesh",
    zipCode: "1213",
  },
  metaTitle: "Bini Bazar BD - Online Shopping in Bangladesh",
  metaDescription: "Buy gadgets, fashion and home essentials online in Bangladesh, with fast delivery and cash on delivery.",
  metaKeyword: "online shopping, online shop Bangladesh, gadgets, fashion, home essentials, cash on delivery",
  ogImage: "",
  marque: "Original products • Cash on delivery all over Bangladesh • Free shipping on orders over ৳5000",
  currency: { code: "BDT", symbol: "৳" },
  language: "en",
  timezone: "Asia/Dhaka",
  paymentMethods: {
    cod: true,
    stripe: { enabled: false, publishableKey: "" },
    sslcommerz: { enabled: false, storeId: "" },
    bKash: { enabled: true, merchantNumber: "01700000000" },
    nagad: { enabled: true, merchantNumber: "01700000000" },
  },
  shipping: {
    freeShippingThreshold: 5000,
    defaultShippingFee: 130,
    shippingZones: [
      { areaName: "Inside Dhaka", fee: 70 },
      { areaName: "Outside Dhaka", fee: 130 },
    ],
  },
  features: {
    wishlist: true,
    productReview: true,
    couponSystem: false,
    flashSale: false,
    bannerSlider: true,
    guestOrder: true,
    latestSection: true,
    offerSection: true,
    featureSection: true,
    bestSelling: true,
    faq: true,
    review: true,
    contact: true,
    whyChooseUs: true,
    aboutCompany: true,
  },
  layouts: { categorySection: 1, header: 1 },
  socialLinks: {
    facebook: "",
    instagram: "",
    youtube: "",
    tiktok: "",
  },
  maintenanceMode: false,
};

const siteContentData = {
  companyIntroduction: {
    title: "About Us",
    heading: "Your trusted online shop in Bangladesh",
    description:
      "We bring gadgets, fashion, home essentials and everyday products to every corner of Bangladesh, with fair prices, cash on delivery and fast home delivery.",
    image: banner("samples/people/kitchen-bar.jpg"),
  },
  whyChooseUs: {
    title: "Why Choose Us",
    heading: "Good products, delivered with care",
    items: [
      { title: "Original Products", description: "Every product is checked before it is sent." },
      { title: "Fast Delivery", description: "24-48 hours inside Dhaka, 2-4 days nationwide." },
      { title: "Cash on Delivery", description: "Pay when the parcel reaches your door." },
      { title: "Friendly Support", description: "Help with choosing a product, and after you bought it." },
    ],
  },
};

const brandsData = [
  {
    slug: "demo-tech",
    name: "Demo Tech",
    description: "Gadgets and accessories for every day.",
    logo: img("samples/cloudinary-group.jpg"),
    banner: banner("samples/landscapes/nature-mountains.jpg"),
    priority: 1,
  },
  {
    slug: "demo-wear",
    name: "Demo Wear",
    description: "Comfortable clothing and accessories.",
    logo: img("samples/smile.jpg"),
    banner: banner("samples/outdoor-woman.jpg"),
    priority: 2,
  },
  {
    slug: "demo-home",
    name: "Demo Home",
    description: "Useful things for the home and the kitchen.",
    logo: img("samples/cup-on-a-table.jpg"),
    banner: banner("samples/food/dessert.jpg"),
    priority: 3,
  },
];

const categoriesData = [
  { slug: "electronics-gadgets", name: "Electronics & Gadgets", thumbnail: "samples/cloudinary-group.jpg", description: "Audio, smart devices and accessories." },
  { slug: "fashion", name: "Fashion", thumbnail: "samples/outdoor-woman.jpg", description: "Clothing and accessories for everyone." },
  { slug: "home-kitchen", name: "Home & Kitchen", thumbnail: "samples/cup-on-a-table.jpg", description: "Everyday helpers for the home." },
  { slug: "furniture", name: "Furniture", thumbnail: "samples/chair.png", description: "Chairs, tables and storage." },
  { slug: "sports-outdoor", name: "Sports & Outdoor", thumbnail: "samples/bike.jpg", description: "For training, cycling and travel." },
  { slug: "toys-gifts", name: "Toys & Gifts", thumbnail: "samples/balloons.jpg", description: "Presents for children and grown-ups." },
];

const attributesData = [
  {
    name: "Color",
    displayName: "Color",
    description: "Color options of a product",
    values: ["Black", "White", "Red", "Blue", "Green"],
    priority: 1,
  },
  {
    name: "Size",
    displayName: "Size",
    description: "Clothing or package size",
    values: ["S", "M", "L", "XL", "XXL"],
    priority: 2,
  },
];

// NOTE: `discountPrice` is the discount AMOUNT (final price = price - discountPrice).
type SeedProduct = {
  slug: string;
  name: string;
  short: string;
  image: string;
  price: number;
  discount: number;
  stock: number;
  sold: number;
  rating: number;
  reviews: number;
  category: string;
  brand: string;
  featured?: boolean;
  freeShipping?: boolean;
  variations?: { sku: string; name: string; price: number; discount: number; stock: number; isDefault: boolean }[];
};

const productsData: SeedProduct[] = [
  { slug: "demo-wireless-headphone", name: "Wireless Bluetooth Headphone", short: "Clear sound, soft ear cushions and up to 30 hours of playtime.", image: "samples/cloudinary-group.jpg", price: 2450, discount: 250, stock: 50, sold: 120, rating: 4.9, reviews: 24, category: "electronics-gadgets", brand: "demo-tech", featured: true, freeShipping: true },
  {
    slug: "demo-cotton-t-shirt", name: "Premium Cotton T-Shirt", short: "Soft, breathable cotton for every day.", image: "samples/outdoor-woman.jpg", price: 550, discount: 50, stock: 40, sold: 85, rating: 4.8, reviews: 18, category: "fashion", brand: "demo-wear", featured: true,
    variations: [
      { sku: "DEMO-TS-M", name: "Black / M", price: 550, discount: 50, stock: 20, isDefault: true },
      { sku: "DEMO-TS-L", name: "Black / L", price: 580, discount: 50, stock: 20, isDefault: false },
    ],
  },
  { slug: "demo-coffee-mug", name: "Ceramic Coffee Mug (350ml)", short: "A strong everyday mug that keeps its shine in the dishwasher.", image: "samples/cup-on-a-table.jpg", price: 350, discount: 0, stock: 60, sold: 140, rating: 4.7, reviews: 32, category: "home-kitchen", brand: "demo-home", featured: true },
  { slug: "demo-study-chair", name: "Wooden Study Chair", short: "A light, solid chair for the desk or the dining table.", image: "samples/chair.png", price: 3900, discount: 400, stock: 15, sold: 27, rating: 4.6, reviews: 6, category: "furniture", brand: "demo-home", freeShipping: true },
  { slug: "demo-city-bicycle", name: "City Bicycle", short: "An easy bicycle for the daily way to work or school.", image: "samples/bike.jpg", price: 14500, discount: 1000, stock: 8, sold: 12, rating: 4.8, reviews: 5, category: "sports-outdoor", brand: "demo-tech", featured: true, freeShipping: true },
  { slug: "demo-party-balloon-set", name: "Party Balloon Set (50 pcs)", short: "Colorful balloons for birthdays and events.", image: "samples/balloons.jpg", price: 290, discount: 40, stock: 100, sold: 98, rating: 4.5, reviews: 19, category: "toys-gifts", brand: "demo-home" },
  { slug: "demo-dessert-plate-set", name: "Dessert Plate Set (6 pcs)", short: "Six simple plates for guests and family.", image: "samples/dessert-on-a-plate.jpg", price: 950, discount: 100, stock: 25, sold: 38, rating: 4.6, reviews: 7, category: "home-kitchen", brand: "demo-home" },
  { slug: "demo-spice-box", name: "Spice Box with 7 Jars", short: "Keeps the spices fresh and in one place.", image: "samples/food/spices.jpg", price: 680, discount: 80, stock: 45, sold: 72, rating: 4.8, reviews: 14, category: "home-kitchen", brand: "demo-home", featured: true },
];

const slidersData = [
  { title: "Everything You Need, in One Shop", description: "Gadgets, fashion and home essentials at fair prices.", link: "/shop", buttonName: "Shop Now", image: "samples/landscapes/nature-mountains.jpg", order: 1 },
  { title: "New Offers Every Week", description: "See what is on discount today.", link: "/offers", buttonName: "See Offers", image: "samples/people/kitchen-bar.jpg", order: 2 },
  { title: "Fast Home Delivery Across Bangladesh", description: "Cash on delivery inside and outside Dhaka.", link: "/free-shipping", buttonName: "Order Today", image: "samples/bike.jpg", order: 3 },
];

const faqsData = [
  { title: "How do I place an order?", contents: ["Choose a product, add it to the cart and fill in your name, phone number and address. You do not need an account."] },
  { title: "Can I return or exchange a product?", contents: ["Yes. If the product is damaged or not what you ordered, tell us within 3 days after you received it."] },
  { title: "What payment options do you support?", contents: ["We accept Cash on Delivery (COD) all over Bangladesh, as well as bKash and Nagad mobile banking payments."] },
  { title: "How fast is the delivery service?", contents: ["Deliveries inside Dhaka typically take 24-48 hours. Deliveries outside Dhaka take 2-4 business days via courier."] },
];

/* -------------------------------------------------------------------------- */
/*                                    Seed                                    */
/* -------------------------------------------------------------------------- */

async function seed() {
  console.log("🌱 Starting the shop's database seed...");

  // 1. App settings — fill only what is missing or still the auto-created placeholder
  console.log("⚙️  App settings");
  const setting = await db.orm.app_settings.first();
  if (!setting) {
    await db.orm.app_settings.create(settingsData);
    console.log("   ✅ created");
  } else {
    const placeholders: Record<string, string> = {
      siteName: "My Ecommerce",
      contactEmail: "admin@yourstore.com",
    };
    const patch: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(settingsData)) {
      const current = setting[key];
      if (current === null || current === undefined || current === placeholders[key]) {
        patch[key] = value;
      }
    }
    if (Object.keys(patch).length > 0) {
      await db.orm.app_settings.where({ id: setting.id }).update(patch);
    }
    console.log(`   ✅ filled ${Object.keys(patch).length} missing field(s), kept the rest`);
  }

  // 2. Site content
  console.log("📝 Site content");
  const content = await db.orm.site_contents.first();
  if (!content) {
    await db.orm.site_contents.create(siteContentData);
    console.log("   ✅ created");
  } else {
    console.log("   ℹ️  already exists, left as is");
  }

  // 3. Users — never overwrite an existing account
  console.log("👤 Users");
  const passwordHash = await bcrypt.hash("password123", 10);
  const usersData = [
    { name: "Super Admin", phone: "01700000000", role: "Admin" },
    { name: "Mohin Rana", phone: "01800000000", role: "User" },
  ];
  let customerUser: any = null;
  for (const u of usersData) {
    let user = await db.orm.users.where({ phone: u.phone }).first();
    if (!user) {
      user = await db.orm.users.create({ ...u, password: passwordHash, status: "Active" });
      console.log(`   ✅ ${u.role} created (phone: ${u.phone}, pass: password123)`);
    } else {
      console.log(`   ℹ️  ${u.role} ${u.phone} already exists`);
    }
    if (u.role === "User") customerUser = user;
  }

  // 4. Brands
  console.log("🏷️  Brands");
  const brandMap = new Map<string, any>();
  let created = 0;
  for (const { slug, ...rest } of brandsData) {
    const res = await upsert("brands", { slug }, { ...rest, status: true, isDelete: false });
    brandMap.set(slug, res.row);
    if (res.created) created++;
  }
  report("brands", created, brandsData.length);

  // 5. Categories
  console.log("📂 Categories");
  const categoryMap = new Map<string, any>();
  created = 0;
  for (const [i, { slug, thumbnail, ...rest }] of categoriesData.entries()) {
    const res = await upsert("categories", { slug }, {
      ...rest,
      thumbnail: img(thumbnail),
      banner: banner(thumbnail),
      level: 0,
      path: [slug],
      priority: i + 1,
      status: true,
      isDelete: false,
    });
    categoryMap.set(slug, res.row);
    if (res.created) created++;
  }
  report("categories", created, categoriesData.length);

  // 6. Attributes
  console.log("🎨 Attributes");
  created = 0;
  for (const { name, ...rest } of attributesData) {
    const res = await upsert("attributes", { name }, { ...rest, status: true, isDelete: false });
    if (res.created) created++;
  }
  report("attributes", created, attributesData.length);

  // 7. Products (+ variations)
  console.log("📦 Products");
  const productMap = new Map<string, any>();
  created = 0;
  for (const p of productsData) {
    const isVariant = !!p.variations?.length;
    const res = await upsert("products", { slug: p.slug }, {
      name: p.name,
      shortDescription: p.short,
      description: `<p>${p.short}</p><p>Checked before it is sent. Cash on delivery all over Bangladesh.</p>`,
      thumbnail: img(p.image),
      gallery: [img(p.image), img("sample.jpg")],
      price: p.price,
      discountPrice: p.discount,
      // demo buying cost: 60% of the regular price
      costPrice: Math.round(p.price * 0.6),
      discountParcent: p.price ? Math.round((p.discount / p.price) * 100) : 0,
      productType: isVariant ? "variant" : "single",
      categoryId: categoryMap.get(p.category)?.id ?? null,
      brandId: brandMap.get(p.brand)?.id ?? null,
      stock: p.stock,
      trackStock: true,
      isFreeShipping: !!p.freeShipping,
      isFeatured: !!p.featured,
      ratingsAverage: p.rating,
      totalReviews: p.reviews,
      totalSold: p.sold,
      seoTitle: p.name,
      seoDescription: p.short,
      seoKeywords: [p.category],
      tags: [p.category],
      status: true,
      isDelete: false,
    });
    productMap.set(p.slug, res.row);
    if (res.created) created++;

    for (const v of p.variations ?? []) {
      await upsert("product_variations", { sku: v.sku }, {
        productId: res.row.id,
        name: v.name,
        price: v.price,
        offerPriceFixed: v.discount,
        costPrice: Math.round(v.price * 0.6),
        stock: v.stock,
        isDefault: v.isDefault,
        images: [img(p.image)],
      });
    }
  }
  report("products", created, productsData.length);

  // 8. Sliders
  console.log("🖼️  Sliders");
  created = 0;
  for (const { title, image, ...rest } of slidersData) {
    const res = await upsert("sliders", { title }, {
      ...rest,
      image: image.startsWith("http") ? image : banner(image),
      sliderType: "withImage",
      status: true,
      isDelete: false,
    });
    if (res.created) created++;
  }
  report("sliders", created, slidersData.length);

  // 9. FAQs
  console.log("❓ FAQs");
  created = 0;
  for (const [i, { title, contents }] of faqsData.entries()) {
    const res = await upsert("faqs", { title }, { contents, priority: i + 1, status: true });
    if (res.created) created++;
  }
  report("faqs", created, faqsData.length);

  // 10. Reviews
  console.log("💬 Reviews");
  const reviewsData = [
    { slug: "demo-wireless-headphone", rating: 5, comment: "Very clear sound, and the battery lasts for days." },
    { slug: "demo-cotton-t-shirt", rating: 5, comment: "Soft fabric and the size was right." },
    { slug: "demo-coffee-mug", rating: 4, comment: "Good quality and fast delivery." },
  ];
  created = 0;
  for (const r of reviewsData) {
    const product = productMap.get(r.slug);
    if (!product || !customerUser) continue;
    const existing = await db.orm.comments.where({ productId: product.id, userId: customerUser.id }).first();
    if (!existing) {
      await db.orm.comments.create({
        productId: product.id,
        userId: customerUser.id,
        comment: r.comment,
        rating: r.rating,
        isApproved: true,
        isFeature: true,
      });
      created++;
    }
  }
  console.log(`   ✅ reviews: ${created} created`);

  // 11. Sample order (so the admin dashboard is not empty)
  console.log("🛒 Sample order");
  const existingOrder = await db.orm.orders.where({ invoiceNumber: "INV-2026-0001" }).first();
  const orderProduct = productMap.get("demo-wireless-headphone");
  if (!existingOrder && orderProduct) {
    const order = await db.orm.orders.create({
      invoiceNumber: "INV-2026-0001",
      userId: customerUser?.id ?? null,
      totalItems: 1,
      totalQuantity: 2,
      subtotal: 4400,
      discount: 0,
      shippingCharge: 70,
      tax: 0,
      total: 4470,
      fullName: "Mohin Rana",
      phone: "01800000000",
      address: "House 12, Road 4, Dhanmondi, Dhaka",
      postalCode: "1205",
      paymentMethod: "COD",
      paymentStatus: "PAID",
      orderStatus: "DELIVERED",
      trackingNumber: "TRK-DEMO-1001",
      courierName: "Steadfast Courier",
      isDeleted: false,
    });
    await db.orm.order_items.create({
      orderId: order.id,
      productId: orderProduct.id,
      productName: orderProduct.name,
      productImage: orderProduct.thumbnail,
      productSlug: orderProduct.slug,
      quantity: 2,
      price: 2450,
      salePrice: 2200,
      subtotal: 4400,
    });
    console.log("   ✅ INV-2026-0001 created");
  } else {
    console.log("   ℹ️  already exists");
  }

  console.log("\n🎉 Database seeded successfully!");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Seeding error:", err);
    process.exit(1);
  });
