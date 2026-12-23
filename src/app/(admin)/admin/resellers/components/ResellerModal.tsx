"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { resellerSchema, TResellerForm } from "@/components/validations/reseller";
import { useCreateResellerMutation, useUpdateResellerMutation } from "@/redux/service/resellers";
import { IReseller } from "@/redux/service/resellers/type";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The reseller to edit, or null to add a new one */
  reseller?: IReseller | null;
  onSaved?: (reseller: IReseller) => void;
};

const ResellerModal = ({ open, onOpenChange, reseller = null, onSaved }: Props) => {
  const [createReseller, { isLoading: isCreating }] = useCreateResellerMutation();
  const [updateReseller, { isLoading: isUpdating }] = useUpdateResellerMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TResellerForm>({ resolver: zodResolver(resellerSchema) });

  useEffect(() => {
    if (!open) return;
    reset({
      name: reseller?.name || "",
      phone: reseller?.phone || "",
      address: reseller?.address || "",
      note: reseller?.note || "",
    });
  }, [open, reseller, reset]);

  const onSubmit = async (values: TResellerForm) => {
    try {
      const { data } = reseller
        ? await updateReseller({ id: reseller.id, payload: values }).unwrap()
        : await createReseller(values).unwrap();
      toast.success(reseller ? "Reseller updated" : "Reseller added");
      onSaved?.(data);
      onOpenChange(false);
    } catch (error: unknown) {
      const message = (error as { data?: { message?: string } })?.data?.message;
      toast.error(message || "Could not save the reseller");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{reseller ? "Edit reseller" : "Add reseller"}</DialogTitle>
          <DialogDescription>
            Who you buy the product from. Only visible in the admin panel.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reseller-name">Name</Label>
            <Input id="reseller-name" placeholder="e.g. Rahim Traders" {...register("name")} />
            {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="reseller-phone">Phone (optional)</Label>
            <Input id="reseller-phone" placeholder="01XXXXXXXXX" {...register("phone")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="reseller-address">Address (optional)</Label>
            <Input id="reseller-address" {...register("address")} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="reseller-note">Note (optional)</Label>
            <Textarea id="reseller-note" rows={2} {...register("note")} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isCreating || isUpdating}>
              {reseller ? "Save changes" : "Add reseller"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ResellerModal;
