import { useStore } from "../lib/store";
import { activeAccounts } from "../lib/accounts";

/** Campo "Conta" dos formulários; some quando o usuário ainda não cadastrou contas */
export function AccountSelect({
  value,
  onChange,
  label = "Conta",
  allowEmpty,
  emptyLabel = "Conta padrão",
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
}) {
  const { data } = useStore();
  const list = activeAccounts(data);
  if (!list.length) return null;
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {allowEmpty && <option value="">{emptyLabel}</option>}
        {list.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </label>
  );
}
