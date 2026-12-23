import { AlertTriangle, ShieldCheck } from "lucide-react";
import type { SafetySummary } from "@/lib/api/types";

interface SafetyPanelProps {
  safety: SafetySummary;
  testIdPrefix?: string;
  compact?: boolean;
}

export function SafetyPanel({ safety, testIdPrefix = "safety", compact = false }: SafetyPanelProps) {
  const injuries = safety.applied_injuries ?? [];
  const flags = safety.blocked_flags ?? [];

  return (
    <div
      className={`safety-panel${compact ? " safety-panel--compact" : ""}`}
      role="group"
      aria-label="Сводка безопасности плана"
      data-testid={`${testIdPrefix}-panel`}
    >
      <div className="safety-panel__header">
        <span className="safety-panel__icon" aria-hidden="true">
          <ShieldCheck size={22} />
        </span>
        <div>
          <p className="safety-panel__title">Безопасность плана</p>
          <p className="safety-panel__guarantee" data-testid={`${testIdPrefix}-guarantee`}>
            {safety.safety_guarantee || "0% противопоказанных упражнений в плане"}
          </p>
        </div>
      </div>

      <dl className="safety-panel__grid">
        <div className="safety-panel__item">
          <dt>Учтённые ограничения</dt>
          <dd data-testid={`${testIdPrefix}-injuries`}>
            {injuries.length > 0 ? (
              <span className="badge-list">
                {injuries.map((injury) => (
                  <span key={injury} className="badge badge--danger">
                    <AlertTriangle size={12} aria-hidden="true" />
                    {injury}
                  </span>
                ))}
              </span>
            ) : (
              <span className="muted">Ограничения не применялись</span>
            )}
          </dd>
        </div>
        <div className="safety-panel__item">
          <dt>Заблокированные флаги</dt>
          <dd data-testid={`${testIdPrefix}-flags`}>
            {flags.length > 0 ? (
              <span className="badge-list">
                {flags.map((flag) => (
                  <code key={flag} className="flag-code">
                    {flag}
                  </code>
                ))}
              </span>
            ) : (
              <span className="muted">Нет</span>
            )}
          </dd>
        </div>
        <div className="safety-panel__item">
          <dt>Исключено упражнений</dt>
          <dd className="safety-panel__number" data-testid={`${testIdPrefix}-excluded`}>
            {safety.excluded_count ?? 0}
          </dd>
        </div>
      </dl>
    </div>
  );
}
