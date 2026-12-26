"use client";

import { BadgeCheck, Gift } from "lucide-react";
import { useAppDispatch } from "@/hooks/hooks";
import { useRegisterOffer } from "@/hooks/useRegisterOffer";
import { CURRENCY } from "@/lib/envSecret";
import { setLoginModalOpen, setLoginModalTab } from "@/redux/features/uiSlice";

type Props = {
  /** What the products cost: the note says how much less it will be */
  amount: number;
  /** Tell a customer who gets the discount about it too (where no sum shows it) */
  showEligible?: boolean;
};

/** Above an order button: what a visitor saves by making an account. Nothing while the offer is off. */
export default function RegisterOfferNote({ amount, showEligible = false }: Props) {
  const dispatch = useAppDispatch();
  const { percent, firstOrderOnly, forGuest, eligible, worth } = useRegisterOffer();
  const off = `${percent.toLocaleString("bn-BD")}%`;
  const saving = worth(amount);

  if (eligible && showEligible) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800 sm:text-sm">
        <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          আপনি {off} ছাড় পাচ্ছেন{saving > 0 && `: চেকআউটে ${CURRENCY} ${saving.toLocaleString("en-IN")} কমে যাবে`}
        </span>
      </p>
    );
  }
  if (!forGuest) return null;

  const openRegister = () => {
    dispatch(setLoginModalTab({ tabValue: "register" }));
    dispatch(setLoginModalOpen({ isOpen: true }));
  };

  return (
    <div className="flex items-center gap-3 rounded-lg border border-dashed border-brand bg-brand-light px-3 py-2.5">
      <Gift className="h-5 w-5 shrink-0 text-brand" />
      <div className="min-w-0 flex-1 text-xs leading-snug text-slate-700 sm:text-sm">
        <p className="font-bold text-slate-900">
          {firstOrderOnly ? `রেজিস্ট্রেশন করলে প্রথম অর্ডারে ${off} ছাড়` : `রেজিস্ট্রেশন করে অর্ডার করলে ${off} ছাড়`}
        </p>
        {saving > 0 && (
          <p>
            এই অর্ডারে {CURRENCY} {saving.toLocaleString("en-IN")} কম লাগবে
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={openRegister}
        className="shrink-0 cursor-pointer rounded-md bg-brand px-3 py-2 text-xs font-bold text-brand-foreground transition-colors hover:bg-brand-hover"
      >
        ছাড় নিন
      </button>
    </div>
  );
}
