import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, CircleCheck } from 'lucide-react';
import type {
  LikertOption,
  LikertValue,
  Question,
} from '../types/assessment';
import { ProgressBar } from './ProgressBar';

export const LIKERT_OPTIONS: readonly LikertOption[] = [
  {
    value: -2,
    keyHint: '1',
    label: 'Rozhodně nesouhlasím',
    shortLabel: 'Rozhodně ne',
  },
  {
    value: -1,
    keyHint: '2',
    label: 'Spíše nesouhlasím',
    shortLabel: 'Spíše ne',
  },
  {
    value: 0,
    keyHint: '3',
    label: 'Neutrální',
    shortLabel: 'Neutrální',
  },
  {
    value: 1,
    keyHint: '4',
    label: 'Spíše souhlasím',
    shortLabel: 'Spíše ano',
  },
  {
    value: 2,
    keyHint: '5',
    label: 'Rozhodně souhlasím',
    shortLabel: 'Rozhodně ano',
  },
] as const;

export interface QuizViewProps {
  currentQuestion: Question;
  currentIndex: number;
  totalQuestions: number;
  selectedValue: LikertValue | undefined;
  onSelectAnswer: (value: LikertValue) => void;
  onPrev: () => void;
  onNext: () => void;
}

export function QuizView({
  currentQuestion,
  currentIndex,
  totalQuestions,
  selectedValue,
  onSelectAnswer,
  onPrev,
  onNext,
}: QuizViewProps) {
  const isFirstQuestion = currentIndex === 0;
  const isLastQuestion = currentIndex === totalQuestions - 1;
  const hasAnswer = selectedValue !== undefined;

  const questionHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const prevQuestionIdRef = useRef<string>(currentQuestion.id);

  useEffect(() => {
    if (prevQuestionIdRef.current !== currentQuestion.id) {
      prevQuestionIdRef.current = currentQuestion.id;
      questionHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [currentQuestion.id]);

  return (
    <main id="quiz-view" className="bg-canvas text-ink">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-6 space-y-4">
          <h1 className="text-xl font-bold text-ink sm:text-2xl">
            Test intimních hodnot
          </h1>
          <ProgressBar
            currentStep={currentIndex + 1}
            totalSteps={totalQuestions}
          />
        </div>

        <section className="rounded-2xl border border-border-nested bg-surface-blush p-5 sm:p-8">
          <p className="text-sm font-bold text-ink-muted">
            Vyberte, nakolik s následujícím tvrzením souhlasíte.
          </p>

          <h2
            ref={questionHeadingRef}
            id="question-text"
            tabIndex={-1}
            aria-live="polite"
            className="mt-3 min-h-[4.5rem] text-xl font-bold leading-snug text-ink focus:outline-none sm:text-2xl"
          >
            {currentQuestion.text}
          </h2>

          <div
            role="group"
            aria-labelledby="question-text"
            className="mt-6 flex flex-col gap-2.5"
          >
            {LIKERT_OPTIONS.map((option) => {
              const isSelected = selectedValue === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  data-likert-value={option.value}
                  aria-pressed={isSelected ? 'true' : 'false'}
                  onClick={() => onSelectAnswer(option.value)}
                  className={`flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors ${
                    isSelected
                      ? 'border-brand bg-surface-mint font-bold text-ink'
                      : 'border-border-nested bg-white font-normal text-ink hover:border-brand/60 hover:bg-surface-nested'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold tabular-nums ${
                        isSelected
                          ? 'bg-brand text-white'
                          : 'bg-surface-mint-strong text-brand-dark'
                      }`}
                    >
                      {option.keyHint}
                    </span>
                    <span className="text-base leading-snug text-ink">
                      {option.label}
                    </span>
                  </span>
                  {isSelected && (
                    <CircleCheck
                      className="h-5 w-5 shrink-0 text-brand"
                      aria-hidden="true"
                      focusable="false"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border-nested pt-5">
            <button
              id="prev-question-btn"
              type="button"
              disabled={isFirstQuestion}
              onClick={onPrev}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-border-nested bg-white px-4 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-surface-nested disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ArrowLeft
                className="h-4 w-4"
                aria-hidden="true"
                focusable="false"
              />
              <span>Zpět</span>
            </button>

            {hasAnswer && (
              <button
                id="next-question-btn"
                type="button"
                onClick={onNext}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-cta px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-cta-hover"
              >
                <span>{isLastQuestion ? 'Zobrazit výsledky' : 'Další'}</span>
                <ArrowRight
                  className="h-4 w-4"
                  aria-hidden="true"
                  focusable="false"
                />
              </button>
            )}
          </div>
        </section>

        <p className="mt-4 text-center text-xs text-ink-muted">
          Tip: Odpovídat můžete také klávesami 1–5 a šipkami ← / →.
        </p>
      </div>
    </main>
  );
}
