import { ReactNode } from "react";

type Props = {
  icon: ReactNode;
  title: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
};

/** One of a few big buttons of which exactly one is chosen. */
const OptionCard = ({ icon, title, description, selected, onSelect }: Props) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onSelect}
    className={`p-3.5 rounded-lg border text-left transition-all flex items-start gap-3 ${
      selected
        ? "border-primary bg-primary/10 text-primary ring-1 ring-primary/30"
        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900"
    }`}
  >
    <div
      className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
        selected ? "bg-primary text-primary-foreground" : "bg-slate-100 dark:bg-slate-800 text-slate-500"
      }`}
    >
      {icon}
    </div>
    <div>
      <p className="text-xs font-bold">{title}</p>
      <p className="text-[11px] text-slate-400 mt-0.5">{description}</p>
    </div>
  </button>
);

export default OptionCard;
