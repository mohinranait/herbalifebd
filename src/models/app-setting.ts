import mongoose, { Schema, Document, Model } from 'mongoose';



export interface ITrackingEventsConfig {
  pageView?: boolean;
  viewContent?: boolean;
  addToCart?: boolean;
  removeFromCart?: boolean;
  viewCart?: boolean;
  initiateCheckout?: boolean;
  addPaymentInfo?: boolean;
  purchase?: boolean;
  search?: boolean;
  lead?: boolean;
  completeRegistration?: boolean;
}

export interface ITrackingSettings {
  metaPixelEnabled?: boolean;
  metaPixelId?: string;
  metaCapiEnabled?: boolean;
  metaCapiAccessToken?: string;
  metaTestEventCode?: string;
  metaDomainVerification?: string;
  /** The code of Google Search Console ("HTML tag") */
  googleSiteVerification?: string;

  gtmEnabled?: boolean;
  gtmContainerId?: string;
  gtmServerUrl?: string;

  ga4Enabled?: boolean;
  ga4MeasurementId?: string;
  ga4ApiSecret?: string;

  events?: ITrackingEventsConfig;
}

export interface IAppSettings extends Document {
  siteName: string;
  siteDescription: string;
  logo: string;
  footerLogo: string;
  favicon: string;
  themeColor?: string;

  contactEmail: string;
  contactPhone: string;
  address: {
    street: string;
    city: string;
    state: string;
    country: string;
    zipCode: string;
  };

  // SEO
  metaTitle: string;
  metaDescription: string;
  metaKeyword: string;
  ogImage: string;



  marque: string;

  // Currency & Localization
  currency: {
    code: string;
    symbol: string;
  };
  language: string;
  timezone: string;

  // Payment
  paymentMethods: {
    cod: boolean;
    stripe: {
      enabled: boolean;
      publishableKey: string;
    };
    sslcommerz: {
      enabled: boolean;
      storeId: string;
    };
    bKash: {
      enabled: boolean;
      merchantNumber?: string;
    };
    nagad: {
      enabled: boolean;
      merchantNumber?: string;
    };
  };

  // Shipping
  shipping: {
    freeShippingThreshold: number;
    defaultShippingFee: number;
    shippingZones: Array<{
      areaName: string;
      fee: number;
    }>;
  };

  // Tax
  tax: {
    enabled: boolean;
    rate: number;
  };

  // Features
  features: {
    wishlist: boolean;
    productReview: boolean;
    couponSystem: boolean;
    flashSale: boolean;
    bannerSlider: boolean;
    guestOrder: boolean;
    latestSection: boolean;
    offerSection: boolean;
    featureSection: boolean;
    bestSelling: boolean;
    faq: boolean,
    review: boolean,
    contact: boolean,
    whyChooseUs: boolean,
    aboutCompany: boolean,
  };


  layouts: {
    categorySection: number;
    header: number;
  },

  // Social
  socialLinks?: {
    facebook?: string;
    instagram?: string;
    youtube?: string;
    tiktok?: string;
  };

  maintenanceMode: boolean;
  maintenanceMessage: string;

  tracking?: ITrackingSettings;

  // The discount for customers with an account
  registerOffer?: {
    enabled?: boolean;
    percent?: number;
    firstOrderOnly?: boolean;
  } | null;

  updatedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const appSettingsSchema = new Schema<IAppSettings>(
  {
    siteName: { type: String, required: true, default: "My Ecommerce" },
    siteDescription: { type: String, default: "" },
    logo: { type: String, default: "" },
    footerLogo: { type: String, default: "" },
    favicon: { type: String, default: "" },
    themeColor: { type: String, default: "#ff7a00" },

    contactEmail: { type: String, required: true },
    contactPhone: { type: String, default: "" },
    address: {
      street: String,
      city: String,
      state: String,
      country: { type: String, default: "Bangladesh" },
      zipCode: String,
    },

    metaTitle: String,
    metaDescription: String,
    metaKeyword: String,
    ogImage: String,


    marque: String,

    currency: {
      code: { type: String, default: "BDT" },
      symbol: { type: String, default: "৳" },
    },
    language: { type: String, default: "bn" },
    timezone: { type: String, default: "Asia/Dhaka" },

    paymentMethods: {
      cod: { type: Boolean, default: true },
      stripe: {
        enabled: { type: Boolean, default: false },
        publishableKey: String,
      },
      sslcommerz: {
        enabled: { type: Boolean, default: false },
        storeId: String,
      },
      bKash: {
        enabled: { type: Boolean, default: false },
        merchantNumber: String,
      },
      nagad: {
        enabled: { type: Boolean, default: false },
        merchantNumber: String,
      },
    },

    layouts: {
      categorySection: {
        type: Number,
        default: 1,
      },
      header: {
        type: Number,
        default: 1,
      }
    },

    shipping: {
      freeShippingThreshold: { type: Number, default: 0 },
      defaultShippingFee: { type: Number, default: 60 },
      shippingZones: [
        {
          areaName: String,
          fee: Number,
        },
      ],
    },

    tax: {
      enabled: { type: Boolean, default: false },
      rate: { type: Number, default: 0 },
    },

    features: {
      wishlist: { type: Boolean, default: true },
      productReview: { type: Boolean, default: true },
      couponSystem: { type: Boolean, default: true },
      flashSale: { type: Boolean, default: true },
      bannerSlider: { type: Boolean, default: true },
      guestOrder: { type: Boolean, default: true },
      latestSection: { type: Boolean, default: true },
      offerSection: { type: Boolean, default: true },
      featureSection: { type: Boolean, default: true },
      bestSelling: { type: Boolean, default: true },
      faq: { type: Boolean, default: true },
      review: { type: Boolean, default: true },
      contact: { type: Boolean, default: true },
      whyChooseUs: { type: Boolean, default: true },
      aboutCompany: { type: Boolean, default: true },

    },

    socialLinks: {
      facebook: String,
      instagram: String,
      youtube: String,
      tiktok: String,
    },

    maintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: { type: String, default: "Website is under maintenance." },

    tracking: {
      metaPixelEnabled: { type: Boolean, default: false },
      metaPixelId: { type: String, default: "" },
      metaCapiEnabled: { type: Boolean, default: false },
      metaCapiAccessToken: { type: String, default: "" },
      metaTestEventCode: { type: String, default: "" },
      metaDomainVerification: { type: String, default: "" },
      gtmEnabled: { type: Boolean, default: false },
      gtmContainerId: { type: String, default: "" },
      gtmServerUrl: { type: String, default: "" },
      ga4Enabled: { type: Boolean, default: false },
      ga4MeasurementId: { type: String, default: "" },
      ga4ApiSecret: { type: String, default: "" },
      events: {
        pageView: { type: Boolean, default: true },
        viewContent: { type: Boolean, default: true },
        addToCart: { type: Boolean, default: true },
        removeFromCart: { type: Boolean, default: true },
        viewCart: { type: Boolean, default: true },
        initiateCheckout: { type: Boolean, default: true },
        addPaymentInfo: { type: Boolean, default: true },
        purchase: { type: Boolean, default: true },
        search: { type: Boolean, default: true },
        lead: { type: Boolean, default: true },
        completeRegistration: { type: Boolean, default: true },
      },
    },

    registerOffer: {
      enabled: { type: Boolean, default: false },
      percent: { type: Number, default: 10 },
      firstOrderOnly: { type: Boolean, default: true },
    },

    updatedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
  },
  { timestamps: true }
);


const AppSetting: Model<IAppSettings> =
  mongoose.models.AppSetting || mongoose.model("AppSetting", appSettingsSchema);

export default AppSetting;