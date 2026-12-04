import { addMonths, capitalize, monthLabel } from "../lib/format";

export function MonthPicker({ value, onChange }: { value: string; onChange: (m: string) => void }) {
  return (
    <div className="month-picker">
      <button className="icon-btn" onClick={() => onChange(addMonths(value, -1))} aria-label="Mês anterior">
        ‹
      </button>
      <span>{capitalize(monthLabel(value, true))}</span>
      <button className="icon-btn" onClick={() => onChange(addMonths(value, 1))} aria-label="Próximo mês">
        ›
      </button>
    </div>
  );
}
