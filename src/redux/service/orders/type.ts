
import { IMetaPagination } from "@/types/common.type";
import { TProductType } from "../products/type"
import { TCheckoutForm } from "@/components/validations/checkout"


export type TOrderStatus = "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "RETURNED";
export interface ICartItem {
  productId: string
  productName: string
  productImage: string
  productSlug: string
  sku: string
  quantity: number;
  price: number
  salePrice: number;
  productType: TProductType
  selectedVariants?: Record<string, string>;
  variationId?: string | null;
  freeShipping?: boolean;
  maxStock?: number | null;
  trackStock?: boolean | null;
  categoryName?: string;
  brandName?: string;
}




/* -------------------------------------------------------------------------- */
/*                               ORDER ITEM TYPE                              */
/* -------------------------------------------------------------------------- */

export interface IOrderItem extends Omit<ICartItem, "productType"> {
  id: string;
  categoryName?: string;
  brandName?: string;

  /** Admin responses only: never sent to customers */
  costPrice?: number | null;
  reseller?: { id: string; name: string; phone?: string | null } | null;
  resellerCode?: string | null;
}

/* -------------------------------------------------------------------------- */
/*                           SHIPPING ADDRESS TYPE                            */
/* -------------------------------------------------------------------------- */

export interface IShippingAddress {
  fullName: string;
  phone: string;
  address: string;
  postalCode?: string;
}

/* -------------------------------------------------------------------------- */
/*                              PAYMENT TYPE                                  */
/* -------------------------------------------------------------------------- */

export type TPaymentMethod =  "COD" | "BKASH" | "NAGAD";
export type TPaymentStatus =  "PENDING" | "PAID" | "FAILED" | "REFUNDED";
export interface IPayment {
  method: TPaymentMethod;
  status: TPaymentStatus;
  transactionId?: string;
  paidAt?: Date | null;
}

/* -------------------------------------------------------------------------- */
/*                                COUPON TYPE                                 */
/* -------------------------------------------------------------------------- */

export interface ICoupon {
  code?: string;

  discountAmount?: number;
}

/* -------------------------------------------------------------------------- */
/*                               PRICING TYPE                                 */
/* -------------------------------------------------------------------------- */

export interface IOrderPricing {
  subtotal: number;

  discount: number;

  shippingCharge: number;

  tax: number;

  total: number;
}

/* -------------------------------------------------------------------------- */
/*                               ORDER TYPE                                   */
/* -------------------------------------------------------------------------- */

export interface IOrder {
  id: string;

  userId?: string | null;

  /** The customer, when the order was placed by a logged-in user */
  user?: { id: string; name: string; phone: string } | null;

  items: IOrderItem[];

  totalItems: number;

  totalQuantity: number;

  pricing: IOrderPricing;

  coupon?: ICoupon;

  /** The part of the discount that comes from the offer for customers with an account */
  memberDiscount?: number | null;

  shippingAddress: IShippingAddress;

  payment: IPayment;

  orderStatus: TOrderStatus;

  invoiceNumber: string;

  trackingNumber?: string;

  courierName?: string;

  estimatedDeliveryDate?: Date | null;

  customerNote?: string;

  adminNote?: string;

  deliveredAt?: Date | null;

  cancelledAt?: Date | null;

  isDeleted?: boolean;

  createdAt: Date;

  updatedAt: Date;
}



export interface ICehckoutForm extends TCheckoutForm {
  items: ICartItem[];
  trackingCity?: string;
  eventSourceUrl?: string;
  /** The total shown to the customer: the server refuses to charge more than this */
  expectedTotal?: number;
  /** The discount for customers with an account, as the customer saw it */
  memberDiscount?: number;
}

/** What an ordered product costs right now */
export interface ICurrentItemPrice {
  productId: string;
  variationId: string | null;
  price: number;
  salePrice: number;
  freeShipping: boolean;
  maxStock: number;
  trackStock: boolean;
}

/** Answer to an order whose real total is higher than `expectedTotal` (HTTP 409) */
export interface IPriceChangedResponse {
  success: false;
  code: "PRICE_CHANGED";
  message: string;
  items: ICurrentItemPrice[];
  /** What the coupon of the order is worth at the current prices, when that is known */
  couponDiscount?: number;
  /** The same for the offer for customers with an account */
  memberDiscount?: number;
}

/** Answer to an order for more pieces than there are (HTTP 409) */
export interface IOutOfStockResponse {
  success: false;
  code: "OUT_OF_STOCK";
  message: string;
  productId: string;
  variationId: string | null;
  available: number;
}

export interface IOrderSummary {
  all: number;
  pending: number;
  confirmed: number;
  processing: number;
  shipped: number;
  delivered: number;
  cancelled: number;
  returned: number;
  totalRevenue: number;
}

// Order list response
export interface IOrderListResponse {
  data: IOrder[];
  meta: IMetaPagination & {
    summary?: IOrderSummary;
  };
}

// Order details response
export interface IOrderDetailsResponse {
  data: IOrder;
}