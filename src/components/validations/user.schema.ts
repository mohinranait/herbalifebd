import { z } from "zod";

export const userSchema = z.object({
  name: z.string().min(2, "Name name must be at least 2 characters"),
  phone: z
    .string({ message: "Phone field is required" })
    .min(11, "Must be exactly 11 digits")
    .max(11, "Must be exactly 11 digits")
    .regex(/^[0-9]+$/, "Phone number must contain only digits")
    // An account made with Google or Facebook has none until the customer adds it
    .optional()
    .or(z.literal("")),

  role: z.enum(['Admin', 'User',]).default('User'),
  status: z.enum(['Active', 'Pending', "Banned"]).default('Active'),
  password: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || val.length >= 6, {
      message: "Password must be at least 6 characters",
    }),
});

export const adminChangePasswordSchema = z
  .object({
    password: z
      .string({ message: "Password is required" })
      .trim()
      .min(6, "Password must be at least 6 characters"),
    confirmPassword: z
      .string({ message: "Confirm password is required" })
      .trim()
      .min(1, "Please confirm the password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type TUserInput = z.infer<typeof userSchema>;
export type TAdminChangePasswordInput = z.infer<typeof adminChangePasswordSchema>;