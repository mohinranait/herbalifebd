import { z } from "zod";

export const resellerSchema = z.object({
  name: z.string().trim().min(2, "Reseller name is required"),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  note: z.string().trim().optional(),
});

export type TResellerForm = z.infer<typeof resellerSchema>;
