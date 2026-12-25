import { UseFormReturn } from "react-hook-form";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TProductFormType } from "@/components/validations/product";

type Props = {
  form: UseFormReturn<TProductFormType>;
};

/** Counted stock (the shop's own goods) or always available (the reseller has it). */
const StockTracking = ({ form }: Props) => {
  const unlimited = form.watch("trackStock") === false;

  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5">
      <div>
        <Label htmlFor="unlimitedStock" className="text-xs font-bold text-slate-800 dark:text-slate-200">
          Unlimited stock
        </Label>
        <p className="text-[11px] text-slate-400">
          {unlimited
            ? "Customers can always order this product. The stock numbers are ignored."
            : "Off: every order lowers the stock, and at 0 the product is out of stock. Turn on when a reseller keeps the stock."}
        </p>
      </div>
      <Switch
        id="unlimitedStock"
        checked={unlimited}
        onCheckedChange={(on) => form.setValue("trackStock", !on, { shouldDirty: true })}
      />
    </div>
  );
};

export default StockTracking;
