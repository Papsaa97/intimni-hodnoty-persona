import { Fragment } from 'react';
import type {
  AxisScoreResult,
  PersonaMatchResult,
} from '../types/assessment';
import { DynamicIcon, PersonaHeroIllustration } from './BrandIllustrations';

export interface PersonaHeroCardProps {
  personaMatch: PersonaMatchResult;
  axisResults: readonly AxisScoreResult[];
}

export function PersonaHeroCard({
  personaMatch,
  axisResults,
}: PersonaHeroCardProps) {
  const { primary, matchPercent, secondary } = personaMatch;
  const showSecondary = secondary && secondary.persona.id !== primary.id;

  return (
    <section
      id="persona-hero"
      aria-labelledby="persona-name"
      className="print-avoid-break rounded-xl bg-surface-hero px-5 py-8 text-center sm:px-10 sm:py-10"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl text-white" style={{ backgroundColor: primary.accentColor }}>
        <DynamicIcon name={primary.icon} className="h-6 w-6" />
      </div>

      <p className="mt-4 text-sm font-bold text-ink">
        Vaše intimní persona je:
      </p>

      <h1
        id="persona-name"
        className="mt-1.5 text-3xl font-bold text-ink sm:text-4xl"
      >
        {primary.name}
      </h1>

      <p
        id="persona-subtitle"
        className="mx-auto mt-2 max-w-xl text-base font-bold text-ink-body"
      >
        {primary.subtitle}
      </p>

      <div className="mt-3.5 flex justify-center">
        <span
          id="persona-match-badge"
          className="inline-flex items-center rounded-full bg-pill-active px-3.5 py-1 text-xs font-bold tabular-nums text-brand-dark sm:text-sm"
        >
          Shoda profilu {matchPercent} %
        </span>
      </div>

      <p
        data-testid="persona-formula"
        className="mx-auto mt-4 flex max-w-2xl flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-sm text-ink"
      >
        {axisResults.map((result, idx) => (
          <Fragment key={result.axisId}>
            {idx > 0 && (
              <span aria-hidden="true" className="font-bold text-brand">
                +
              </span>
            )}
            <span className="font-bold">{result.band.label}</span>
          </Fragment>
        ))}
      </p>

      <PersonaHeroIllustration />

      <p className="mx-auto mt-6 max-w-2xl text-left text-base leading-relaxed text-ink-body sm:text-center">
        {primary.description}
      </p>

      {showSecondary && (
        <p className="mx-auto mt-5 inline-block rounded-lg border border-border-nested bg-surface-nested px-4 py-2 text-xs text-ink-body sm:text-sm">
          Blízká druhá afinita:{' '}
          <strong className="font-bold text-ink">
            {secondary.persona.name}
          </strong>{' '}
          ({secondary.matchPercent} % shody)
        </p>
      )}
    </section>
  );
}
