import type {
  AxisDefinition,
  AxisId,
  AxisScoreResult,
} from '../types/assessment';
import { AXIS_POLE_ICONS } from './BrandIllustrations';

/**
 * Narrow-segment threshold (%): segments below 17% place their percentage as a
 * framed-pastel pill beside the pole label in Row 3 so labels never clip or collide
 * across 320px, 375px, 1280px, or A4 print.
 */
export const NARROW_SEGMENT_THRESHOLD = 17;

interface AxisBarColorTokens {
  leftFill: string;
  leftBorder: string;
  rightFill: string;
  rightBorder: string;
}

const AXIS_BAR_TOKENS: Readonly<Record<AxisId, AxisBarColorTokens>> = {
  attraction: {
    leftFill: '#ADD6FF',
    leftBorder: '#3B6E9C',
    rightFill: '#FFADB0',
    rightBorder: '#AE3E60',
  },
  drive: {
    leftFill: '#FFD6AD',
    leftBorder: '#B8422C',
    rightFill: '#ACE5DC',
    rightBorder: '#297467',
  },
  dominance: {
    leftFill: '#FCE1A6',
    leftBorder: '#9E5C11',
    rightFill: '#C9D4FA',
    rightBorder: '#5B63A6',
  },
  exploration: {
    leftFill: '#DECFF7',
    leftBorder: '#854D92',
    rightFill: '#BFE8D4',
    rightBorder: '#2E7D5B',
  },
  affection: {
    leftFill: '#F9B8C8',
    leftBorder: '#B84357',
    rightFill: '#B3E2EE',
    rightBorder: '#2A7288',
  },
};

export interface AxisResultBarProps {
  axis: AxisDefinition;
  result: AxisScoreResult;
}

export function AxisResultBar({ axis, result }: AxisResultBarProps) {
  const { leftScore, rightScore, band, comment } = result;
  const commentText = comment.trim() || band.comment.trim();
  const barTokens = AXIS_BAR_TOKENS[axis.id];
  const { left: LeftIcon, right: RightIcon } = AXIS_POLE_ICONS[axis.id];

  const isLeftNarrow = leftScore < NARROW_SEGMENT_THRESHOLD;
  const isRightNarrow = rightScore < NARROW_SEGMENT_THRESHOLD;

  return (
    <div
      id={`axis-result-${axis.id}`}
      className="print-avoid-break py-5 first:pt-0 last:pb-0"
    >
      {/* Row 1 — Centered Axis Name & Band Label */}
      <p className="mb-2 text-center text-sm text-ink sm:text-[15px]">
        <span className="font-normal">{axis.name}: </span>
        <strong data-band-label={band.label} className="font-bold text-ink">
          {band.label}
        </strong>
      </p>

      {/* Row 2 — Square Saturated Icon Tiles + Framed-Pastel Bipolar Bar */}
      <div className="grid grid-cols-[32px_minmax(0,1fr)_32px] items-center gap-1.5 sm:grid-cols-[36px_minmax(0,1fr)_36px] sm:gap-2.5">
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white sm:h-9 sm:w-9"
          style={{ backgroundColor: barTokens.leftBorder }}
          aria-hidden="true"
        >
          <LeftIcon className="h-[18px] w-[18px]" aria-hidden="true" focusable="false" />
        </div>

        <div
          className="flex h-6 w-full min-w-0 overflow-hidden rounded-md bg-white/50 sm:h-7"
          role="img"
          aria-label={`${axis.name}: ${leftScore} % ${axis.leftPole.label}, ${rightScore} % ${axis.rightPole.label}`}
        >
          {leftScore > 0 && (
            <div
              className={`flex h-full items-center justify-start px-1 sm:px-2 ${
                leftScore === 100
                  ? 'rounded-md border-2'
                  : 'rounded-l-md border-2 border-r'
              }`}
              style={{
                width: `${leftScore}%`,
                backgroundColor: barTokens.leftFill,
                borderColor: barTokens.leftBorder,
              }}
            >
              {!isLeftNarrow && (
                <span
                  data-left-percent={leftScore}
                  className="whitespace-nowrap text-[11px] font-bold tabular-nums text-ink sm:text-xs"
                >
                  {leftScore}%
                </span>
              )}
            </div>
          )}

          {rightScore > 0 && (
            <div
              className={`flex h-full items-center justify-end px-1 sm:px-2 ${
                rightScore === 100
                  ? 'rounded-md border-2'
                  : 'rounded-r-md border-2 border-l'
              }`}
              style={{
                width: `${rightScore}%`,
                backgroundColor: barTokens.rightFill,
                borderColor: barTokens.rightBorder,
              }}
            >
              {!isRightNarrow && (
                <span
                  data-right-percent={rightScore}
                  className="whitespace-nowrap text-[11px] font-bold tabular-nums text-ink sm:text-xs"
                >
                  {rightScore}%
                </span>
              )}
            </div>
          )}
        </div>

        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white sm:h-9 sm:w-9"
          style={{ backgroundColor: barTokens.rightBorder }}
          aria-hidden="true"
        >
          <RightIcon className="h-[18px] w-[18px]" aria-hidden="true" focusable="false" />
        </div>
      </div>

      {/* Row 3 — Pole Labels + External Narrow-Segment Framed-Pastel Badge */}
      <div className="mt-1.5 flex items-start justify-between gap-3 px-0 sm:px-[46px]">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-left">
          <span className="text-xs font-bold text-ink">
            {axis.leftPole.label}
          </span>
          {isLeftNarrow && (
            <span
              data-left-percent={leftScore}
              className="inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-ink"
              style={{
                backgroundColor: barTokens.leftFill,
                borderColor: barTokens.leftBorder,
              }}
            >
              {leftScore}%
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 text-right">
          {isRightNarrow && (
            <span
              data-right-percent={rightScore}
              className="inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-bold leading-none tabular-nums text-ink"
              style={{
                backgroundColor: barTokens.rightFill,
                borderColor: barTokens.rightBorder,
              }}
            >
              {rightScore}%
            </span>
          )}
          <span className="text-xs font-bold text-ink">
            {axis.rightPole.label}
          </span>
        </div>
      </div>

      {/* Row 4 — Contextual Band Commentary */}
      {commentText && (
        <p
          data-axis-comment={axis.id}
          className="mt-2.5 px-0 text-left text-[13px] leading-relaxed text-ink-banner sm:px-[46px] sm:text-sm print:mt-1.5 print:text-xs print:leading-snug"
        >
          {commentText}
        </p>
      )}
    </div>
  );
}
