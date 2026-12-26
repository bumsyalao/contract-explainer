import type { SummaryItem, SummaryTarget } from "@/lib/ui/summary";

/** What was found, in one line. Each count takes you to its section. */
export function SummaryBar({ items, onGo }: { items: SummaryItem[]; onGo: (target: SummaryTarget) => void }) {
  if (items.length === 0) return null;
  return (
    <ul className="glance" aria-label="What we found">
      {items.map((i) => (
        <li key={i.target} className="glance__item">
          <button type="button" className="glance__link" onClick={() => onGo(i.target)}>
            {i.label}
          </button>
        </li>
      ))}
    </ul>
  );
}
