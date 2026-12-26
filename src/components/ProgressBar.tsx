export interface ProgressBarProps {
  currentStep: number;
  totalSteps: number;
}

export function ProgressBar({ currentStep, totalSteps }: ProgressBarProps) {
  const safeTotal = Math.max(1, totalSteps);
  const safeCurrent = Math.min(Math.max(1, currentStep), safeTotal);
  const percent = Math.round((safeCurrent / safeTotal) * 100);

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between gap-2 text-sm">
        <span id="question-counter" className="font-bold text-ink">
          Otázka {safeCurrent} z {safeTotal}
        </span>
        <span className="font-bold tabular-nums text-ink-muted">
          {percent} %
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={safeCurrent}
        aria-valuemin={1}
        aria-valuemax={safeTotal}
        aria-label="Průběh testu"
        aria-valuetext={`Otázka ${safeCurrent} z ${safeTotal}`}
        className="h-2.5 w-full overflow-hidden rounded-full bg-surface-mint"
      >
        <div
          className="h-full rounded-full bg-brand transition-[width] duration-200 ease-out"
          style={{ width: `${(safeCurrent / safeTotal) * 100}%` }}
        />
      </div>
    </div>
  );
}
