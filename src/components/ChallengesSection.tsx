import type { PersonaChallengeSolution } from '../types/assessment';

export interface ChallengesSectionProps {
  challengesAndSolutions: readonly PersonaChallengeSolution[];
}

const COLON_HEADING_RE = /^([^:]{4,60}):\s+(.+)$/u;

export function ChallengesSection({
  challengesAndSolutions,
}: ChallengesSectionProps) {
  return (
    <section
      id="challenges-section"
      aria-labelledby="challenges-heading"
      className="space-y-4"
    >
      <h2
        id="challenges-heading"
        className="text-xl font-bold text-ink sm:text-2xl"
      >
        Potenciální výzvy a praktické tipy
      </h2>

      <div className="space-y-3.5">
        {challengesAndSolutions.map((pair, idx) => {
          const match = pair.challenge.match(COLON_HEADING_RE);
          const parsedTitle = match ? match[1].trim() : null;
          const rawRisk = match ? match[2].trim() : pair.challenge;
          const parsedRisk =
            match && rawRisk.length > 0
              ? rawRisk.charAt(0).toLocaleUpperCase('cs-CZ') + rawRisk.slice(1)
              : rawRisk;

          return (
            <article
              key={idx}
              className="print-avoid-break rounded-xl border border-border-warm bg-surface-challenges p-5 sm:p-6"
            >
              {parsedTitle ? (
                <>
                  <h3 className="text-base font-bold text-ink sm:text-lg">
                    {parsedTitle}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-body sm:text-[15px]">
                    {parsedRisk}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
                    Výzva {idx + 1}
                  </p>
                  <p className="mt-1.5 text-base font-bold leading-snug text-ink">
                    {parsedRisk}
                  </p>
                </>
              )}

              <p className="mt-3 text-sm leading-relaxed text-ink-body sm:text-[15px]">
                <strong className="font-bold text-ink">Řešení:</strong>{' '}
                {pair.solution}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
