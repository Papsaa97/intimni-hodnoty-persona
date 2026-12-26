import { CircleCheck } from 'lucide-react';
import { PrioritiesIllustration } from './BrandIllustrations';

export interface PrioritiesSectionProps {
  priorities: readonly string[];
}

export function PrioritiesSection({ priorities }: PrioritiesSectionProps) {
  return (
    <section
      id="priorities-section"
      aria-labelledby="priorities-heading"
      className="print-avoid-break space-y-4"
    >
      <h2
        id="priorities-heading"
        className="text-xl font-bold text-ink sm:text-2xl"
      >
        Hlavní priority v intimitě
      </h2>

      <div className="rounded-xl bg-surface-mint p-5 sm:p-7">
        <div className="rounded-lg border border-border-mint bg-surface-mint-inner p-4 sm:p-6">
          <ul className="space-y-3">
            {priorities.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3 text-ink">
                <CircleCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-brand-dark"
                  aria-hidden="true"
                  focusable="false"
                />
                <span className="text-sm font-bold leading-relaxed sm:text-base">
                  {item}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <PrioritiesIllustration />
      </div>
    </section>
  );
}
