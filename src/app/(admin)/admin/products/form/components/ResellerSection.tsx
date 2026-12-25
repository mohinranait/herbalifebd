"use client";

import { useState } from "react";
import { Controller, UseFormReturn } from "react-hook-form";
import { Handshake, Lock, Plus } from "lucide-react";

import ResellerModal from "@/app/(admin)/admin/resellers/components/ResellerModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TProductFormType } from "@/components/validations/product";
import { useGetResellersQuery } from "@/redux/service/resellers";
import SectionCard from "./SectionCard";

type Props = {
  form: UseFormReturn<TProductFormType>;
};

/**
 * Who a dropshipping product is bought from. Admin-only: the storefront data layer
 * strips these fields (see src/lib/private-fields.ts).
 */
const ResellerSection = ({ form }: Props) => {
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = form;
  const { data, isLoading } = useGetResellersQuery();
  const resellers = data?.data || [];
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <SectionCard
      icon={<Handshake size={16} />}
      title="Reseller"
      description="Who you buy this product from, and their code for it"
      badge={
        <Badge variant="outline" className="text-[10px] gap-1">
          <Lock size={10} /> Admin only
        </Badge>
      }
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Reseller <span className="text-rose-500">*</span>
          </Label>
          <div className="flex gap-2">
            <Controller
              control={control}
              name="resellerId"
              render={({ field }) => (
                <Select
                  // The options arrive after the product: remount so the saved one shows
                  key={resellers.length}
                  value={field.value || ""}
                  // The select itself reports "" when its options change
                  onValueChange={(id) => id && field.onChange(id)}
                  disabled={isLoading}
                >
                  <SelectTrigger
                    ref={field.ref}
                    aria-label="Reseller"
                    aria-invalid={Boolean(errors.resellerId)}
                    className="h-9 text-xs rounded-md flex-1 min-w-0 bg-white dark:bg-slate-900"
                  >
                    <SelectValue placeholder="Select reseller..." />
                  </SelectTrigger>
                  <SelectContent>
                    {resellers.map((r) => (
                      <SelectItem key={r.id} value={r.id} className="text-xs">
                        {r.name}
                        {r.phone ? ` (${r.phone})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(true)}
              className="h-9 px-3 text-xs gap-1 shrink-0"
            >
              <Plus size={13} /> New
            </Button>
          </div>
          {errors.resellerId && (
            <p className="text-[11px] text-rose-500 font-medium">{errors.resellerId.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="resellerCode" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Reseller Product Code
          </Label>
          <Input
            id="resellerCode"
            placeholder="e.g. RT-1045"
            className="h-9 text-xs rounded-md"
            {...register("resellerCode")}
          />
        </div>
      </div>

      <ResellerModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        onSaved={(reseller) =>
          setValue("resellerId", reseller.id, { shouldDirty: true, shouldValidate: true })
        }
      />
    </SectionCard>
  );
};

export default ResellerSection;
