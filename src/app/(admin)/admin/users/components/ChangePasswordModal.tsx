"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { GlobalModal } from "@/components/shared/GlobalModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  adminChangePasswordSchema,
  TAdminChangePasswordInput,
} from "@/components/validations/user.schema";
import handleErrors, { ErrorResponse } from "@/lib/handle-error";
import { useUpdateUserMutation } from "@/redux/service/users";
import { IUser } from "@/redux/service/users/type";

type Props = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  user: IUser;
};

export default function ChangePasswordModal({ isOpen, setIsOpen, user }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [updateUser, { isLoading }] = useUpdateUserMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TAdminChangePasswordInput>({
    resolver: zodResolver(adminChangePasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      reset({ password: "", confirmPassword: "" });
      setShowPassword(false);
      setShowConfirm(false);
    }
    setIsOpen(open);
  };

  const onSubmit = async (values: TAdminChangePasswordInput) => {
    try {
      await updateUser({
        id: user.id,
        payload: { password: values.password.trim() },
      }).unwrap();
      toast.success(`Password updated for ${user.name}`);
      handleOpenChange(false);
    } catch (error) {
      handleErrors(error as ErrorResponse);
    }
  };

  return (
    <GlobalModal
      open={isOpen}
      onOpenChange={handleOpenChange}
      title="Change User Password"
      description={`Set a new password for ${user.name} (${user.phone || user.email || 'Google / Facebook account'})`}
      icon={<KeyRound className="h-5 w-5" />}
      className="sm:max-w-md"
      footer={
        <div className="flex justify-end gap-2 w-full">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={isLoading}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update Password
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="admin-new-password">New Password</Label>
          <div className="relative">
            <Input
              id="admin-new-password"
              type={showPassword ? "text" : "password"}
              placeholder="Minimum 6 characters"
              autoComplete="new-password"
              className="pr-10"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.password && (
            <p className="text-sm text-red-500">{errors.password.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-confirm-password">Confirm Password</Label>
          <div className="relative">
            <Input
              id="admin-confirm-password"
              type={showConfirm ? "text" : "password"}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              className="pr-10"
              {...register("confirmPassword")}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
            >
              {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-sm text-red-500">{errors.confirmPassword.message}</p>
          )}
        </div>
      </form>
    </GlobalModal>
  );
}
