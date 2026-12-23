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

const round = (value: number) => Number(value.toFixed(2));

/**
 * Where the product comes from and what it earns. Admin-only: the storefront
 * data layer strips every one of these fields (see src/lib/private-fields.ts).
 */
const ResellerSection = ({ form }: Props) => {
  const { control, register, watch, setValue } = form;
  const { data, isLoading } = useGetResellersQuery();
  const resellers = data?.data || [];
  const [modalOpen, setModalOpen] = useState(false);

  // While the profit is being typed its raw text is kept here; otherwise the
  // field shows the profit that follows from the prices.
  const [profitDraft, setProfitDraft] = useState<string | null>(null);

  const isSingle = watch("productType") === "single";
  const price = Number(watch("price") || 0);
  const discount = Number(watch("discountPrice") || 0);
  const purchase = Number(watch("costPrice") || 0);
  const profit = price > 0 ? round(Math.max(0, price - discount) - purchase) : null;

  /** Purchase price + profit is what the customer pays, so the regular price follows. */
  const handleProfitChange = (text: string) => {
    setProfitDraft(text);
    if (text === "" || !Number.isFinite(Number(text))) return;

    const nextPrice = Math.max(0, round(purchase + Number(text) + discount));
    setValue("price", nextPrice, { shouldValidate: true, shouldDirty: true });
    if (discount > 0 && nextPrice > 0) {
      setValue("discountParcent", Math.min(100, round((discount / nextPrice) * 100)), {
        shouldValidate: true,
      });
    }
  };

  return (
    <SectionCard
      icon={<Handshake size={16} />}
      title="Reseller & Purchase"
      description="Who you source this product from, their code and your profit"
      badge={
        <Badge variant="outline" className="text-[10px] gap-1">
          <Lock size={10} /> Admin only
        </Badge>
      }
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Reseller</Label>
          <div className="flex gap-2">
            <Controller
              control={control}
              name="resellerId"
              render={({ field }) => (
                <Select
                  // The options arrive after the product: remount so the saved one shows
                  key={resellers.length}
                  value={field.value || "none"}
                  onValueChange={(val) => field.onChange(val === "none" ? "" : val)}
                  disabled={isLoading}
                >
                  <SelectTrigger aria-label="Reseller" className="h-9 text-xs rounded-md flex-1 min-w-0 bg-white dark:bg-slate-900">
                    <SelectValue placeholder="Select reseller..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none" className="text-xs text-slate-400">
                      — None —
                    </SelectItem>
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

        {isSingle ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="costPrice" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Purchase Price (৳)
              </Label>
              <Input
                id="costPrice"
                type="number"
                min={0}
                step="0.01"
                placeholder="0.00"
                className="h-9 text-xs rounded-md"
                {...register("costPrice")}
              />
              <p className="text-[10px] text-slate-400">What you pay the reseller for one unit</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profit" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                My Profit (৳)
              </Label>
              <Input
                id="profit"
                type="number"
                step="0.01"
                placeholder="0.00"
                className="h-9 text-xs rounded-md"
                value={profitDraft ?? profit ?? ""}
                onChange={(e) => handleProfitChange(e.target.value)}
                onBlur={() => setProfitDraft(null)}
              />
              <p className="text-[10px] text-slate-400">
                Changing this sets the selling price: purchase price + profit
              </p>
            </div>
          </>
        ) : (
          <p className="col-span-full text-xs text-slate-500">
            For a variant product, enter the purchase price of each variation in the &ldquo;Cost&rdquo;
            column of the variations table.
          </p>
        )}
      </div>

      <ResellerModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        onSaved={(reseller) => setValue("resellerId", reseller.id, { shouldDirty: true })}
      />
    </SectionCard>
  );
};

export default ResellerSection;
