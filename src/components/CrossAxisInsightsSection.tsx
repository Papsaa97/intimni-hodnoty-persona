import { Lightbulb } from 'lucide-react';
import type { CrossAxisInsight } from '../lib/insights';

export interface CrossAxisInsightsSectionProps {
  insights: readonly CrossAxisInsight[];
}

export function CrossAxisInsightsSection({
  insights,
}: CrossAxisInsightsSectionProps) {
  if (insights.length === 0) {
    return null;
  }

  return (
    <section
      id="insights-section"
      aria-labelledby="insights-heading"
      className="space-y-4"
    >
      <h2
        id="insights-heading"
        className="text-xl font-bold text-ink sm:text-2xl"
      >
        Osobní postřehy z kombinace os
      </h2>

      <div className="space-y-3.5">
        {insights.map((insight) => (
          <article
            key={insight.id}
            data-insight-id={insight.id}
            className="print-avoid-break rounded-xl border border-border-nested bg-surface-nested p-5 sm:p-6"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pill-active text-brand-dark">
                <Lightbulb
                  className="h-4 w-4"
                  aria-hidden="true"
                  focusable="false"
                />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-ink sm:text-lg">
                  {insight.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-body sm:text-[15px]">
                  {insight.body}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
