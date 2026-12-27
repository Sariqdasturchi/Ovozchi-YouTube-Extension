import { Check } from "lucide-react";
import type { PlanFeature } from "@/lib/billing/plan-cards";

/** Tarif kartasidagi imkoniyatlar ro'yxati. */
export function Features({ items }: { items: PlanFeature[] }) {
  return (
    <ul className="relative flex flex-1 flex-col gap-4">
      {items.map((item) => (
        <li key={item.title} className="flex gap-3">
          <Check
            aria-hidden="true"
            strokeWidth={3}
            className="mt-0.5 size-[22px] shrink-0"
          />
          <div>
            <p className="font-extrabold">{item.title}</p>
            {item.note && (
              <p className="mt-1 text-base leading-snug opacity-80">{item.note}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
