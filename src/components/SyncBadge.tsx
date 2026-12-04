import type { SyncStatus } from "../lib/store";

const LABEL: Record<SyncStatus, string> = {
  carregando: "Sincronizando…",
  salvando: "Salvando…",
  salvo: "Salvo na nuvem",
  erro: "Não salvo",
};

export function SyncBadge({ status }: { status: SyncStatus }) {
  return (
    <span className={`sync sync-${status}`} role="status" aria-live="polite">
      <i aria-hidden="true" />
      {LABEL[status]}
    </span>
  );
}
