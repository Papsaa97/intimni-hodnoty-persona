import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type {
  AxisBand,
  AxisDefinition,
  AxisScoreResult,
} from '../types/assessment';
import { DynamicIcon } from './BrandIllustrations';

export interface AxisDeepDiveSectionProps {
  axes: readonly AxisDefinition[];
  axisResults: readonly AxisScoreResult[];
  completedAtIso: string;
}

interface AxisDeepDiveCardProps {
  axis: AxisDefinition;
  result: AxisScoreResult;
  index: number;
  completedAtIso: string;
}

function BandDetailBox({
  band,
  isUserBand,
  className = '',
}: {
  band: AxisBand;
  isUserBand: boolean;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border border-border-nested bg-surface-nested p-4 sm:p-5 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h4 className="text-base font-bold text-ink">{band.label}</h4>
          <span className="text-xs font-bold tabular-nums text-ink-muted">
            ({band.minScore}–{band.maxScore} %)
          </span>
        </div>
        {isUserBand && (
          <span className="inline-flex items-center rounded-full bg-pill-active px-2.5 py-0.5 text-xs font-bold text-brand-dark">
            Vaše pásmo
          </span>
        )}
      </div>
      <p className="mt-2.5 text-sm leading-relaxed text-ink-body sm:text-[15px]">
        {band.comment}
      </p>
    </div>
  );
}

function AxisDeepDiveCard({
  axis,
  result,
  index,
  completedAtIso,
}: AxisDeepDiveCardProps) {
  const matchedIndex = Math.max(
    0,
    axis.bands.findIndex((b) => b.id === result.band.id),
  );
  const [activeBandIndex, setActiveBandIndex] = useState<number>(matchedIndex);

  useEffect(() => {
    setActiveBandIndex(matchedIndex);
  }, [matchedIndex, result.band.id, completedAtIso]);

  const totalBands = axis.bands.length;
  const safeIndex = Math.min(Math.max(0, activeBandIndex), totalBands - 1);
  const activeBand = axis.bands[safeIndex] ?? result.band;
  const isViewingMatched = activeBand.id === result.band.id;

  const handlePrev = () => {
    setActiveBandIndex((prev) => (prev - 1 + totalBands) % totalBands);
  };

  const handleNext = () => {
    setActiveBandIndex((prev) => (prev + 1) % totalBands);
  };

  return (
    <article
      id={`deep-dive-${axis.id}`}
      data-deep-dive-axis={axis.id}
      className={`print-avoid-break rounded-xl p-5 sm:p-6 ${
        index % 2 === 0 ? 'bg-surface-blush' : 'bg-surface-rose'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
            style={{ backgroundColor: axis.leftPole.colorHex }}
          >
            <DynamicIcon name={axis.icon} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-ink">{axis.name}</h3>
            <p className="text-xs font-bold text-ink-muted sm:text-sm">
              {axis.leftPole.label} ↔ {axis.rightPole.label}
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold tabular-nums text-ink">
          {result.leftScore}% / {result.rightScore}%
        </span>
      </div>

      <p className="mt-3.5 text-sm leading-relaxed text-ink-body sm:text-[15px]">
        {axis.summary}
      </p>

      {/* Interactive nested band box (if user browsed away from matched band, hide browsed view in print) */}
      <div className="mt-4" aria-live="polite">
        <BandDetailBox
          band={activeBand}
          isUserBand={isViewingMatched}
          className={isViewingMatched ? '' : 'print:hidden'}
        />
        {!isViewingMatched && (
          <BandDetailBox
            band={result.band}
            isUserBand={true}
            className="hidden print:block"
          />
        )}
      </div>

      {/* Screen-only interactive spectrum explorer controls */}
      <div className="no-print mt-3.5 flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex items-center gap-2"
          role="group"
          aria-label={`Pásma osy ${axis.shortName}`}
        >
          {axis.bands.map((band, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={band.id}
                type="button"
                aria-label={`Zobrazit pásmo ${band.label}`}
                aria-pressed={isActive ? 'true' : 'false'}
                onClick={() => setActiveBandIndex(idx)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/70"
              >
                <span
                  aria-hidden="true"
                  className={`block rounded-full transition-all ${
                    isActive
                      ? 'h-2.5 w-6 bg-dot-active'
                      : 'h-2.5 w-2.5 bg-dot-inactive'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={`Předchozí pásmo osy ${axis.shortName}`}
            onClick={handlePrev}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-nested bg-white text-ink transition-colors hover:bg-surface-nested"
          >
            <ChevronLeft
              className="h-4 w-4"
              aria-hidden="true"
              focusable="false"
            />
          </button>
          <button
            type="button"
            aria-label={`Další pásmo osy ${axis.shortName}`}
            onClick={handleNext}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border-nested bg-white text-ink transition-colors hover:bg-surface-nested"
          >
            <ChevronRight
              className="h-4 w-4"
              aria-hidden="true"
              focusable="false"
            />
          </button>
        </div>
      </div>
    </article>
  );
}

export function AxisDeepDiveSection({
  axes,
  axisResults,
  completedAtIso,
}: AxisDeepDiveSectionProps) {
  const resultMap = new Map(axisResults.map((r) => [r.axisId, r]));

  return (
    <section
      id="deep-dive-section"
      aria-labelledby="deep-dive-heading"
      className="space-y-4"
    >
      <div className="space-y-1">
        <h2
          id="deep-dive-heading"
          className="text-xl font-bold text-ink sm:text-2xl"
        >
          Hlubší pohled na osy
        </h2>
        <p className="no-print text-sm text-ink-muted">
          Prohlédněte si své pásmo i celé spektrum každé z pěti os.
        </p>
      </div>

      <div className="space-y-4">
        {axes.map((axis, idx) => {
          const result = resultMap.get(axis.id);
          if (!result) {
            return null;
          }
          return (
            <AxisDeepDiveCard
              key={axis.id}
              axis={axis}
              result={result}
              index={idx}
              completedAtIso={completedAtIso}
            />
          );
        })}
      </div>
    </section>
  );
}
