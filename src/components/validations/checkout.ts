import z from "zod";
import { PHONE_MESSAGE, normalizePhone } from "@/lib/phone";
import { isTransactionId, TRANSACTION_ID_MESSAGE } from "@/lib/transaction-id";

export const checkoutSchema = z.object({
  shippingAddress: z.object({
    fullName: z.string().min(1, "Name is required"),
    phone: z.string().refine((value) => normalizePhone(value) !== null, PHONE_MESSAGE),
    address: z.string().min(1, "Address is required"),
    postalCode: z.string().optional().nullable()
  }),
  payment: z.object({
    method: z.enum(['COD', "BKASH","NAGAD"]).default("COD"),
    status: z.enum(["PENDING", "PAID", "FAILED", "REFUNDED"]).default("PENDING"),
    transactionId: z.string().optional().nullable(),
  }),

  coupon: z.object({
    code: z.string().optional().nullable(),
    discountAmount: z.coerce.number().optional().nullable(),
  }).optional(),
  deliveryCharge: z.coerce.number().optional().nullable(),
  customerNote: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.payment.method !== "COD" && !isTransactionId(data.payment.transactionId)) {
    ctx.addIssue({
      path: ["payment", "transactionId"],
      code: "custom",
      message: TRANSACTION_ID_MESSAGE,
    });
  }
});

export type TCheckoutForm = z.infer<typeof checkoutSchema>;