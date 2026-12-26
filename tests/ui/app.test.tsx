import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import {
  render,
  screen,
  fireEvent,
  act,
  cleanup,
  within,
} from '@testing-library/react';
import App from '../../src/App';
import { AxisResultBar } from '../../src/components/AxisResultBar';
import { ChallengesSection } from '../../src/components/ChallengesSection';
import { CrossAxisInsightsSection } from '../../src/components/CrossAxisInsightsSection';
import { ReportView } from '../../src/components/ReportView';
import axesData from '../../src/data/axes.json';
import personasData from '../../src/data/personas.json';
import questionsData from '../../src/data/questions.json';
import { matchPersona } from '../../src/lib/personaMatcher';
import { scoreAssessment } from '../../src/lib/scoring';
import {
  AXIS_IDS,
  type AssessmentReport,
  type AxisDefinition,
  type AxisScoreResult,
  type LikertValue,
  type Persona,
  type Question,
} from '../../src/types/assessment';

const questions = questionsData as Question[];
const axes = axesData as AxisDefinition[];
const personas = personasData as Persona[];

const LIKERT_VALUE_TO_KEY: Record<LikertValue, string> = {
  [-2]: '1',
  [-1]: '2',
  [0]: '3',
  [1]: '4',
  [2]: '5',
};

function startAndCompleteQuiz(
  getAnswerForQuestion: (q: Question) => LikertValue,
  mode: 'click' | 'keyboard' = 'click',
): void {
  const startBtn = document.getElementById('start-test-btn');
  expect(startBtn).not.toBeNull();
  fireEvent.click(startBtn!);

  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    const value = getAnswerForQuestion(q);

    if (mode === 'keyboard') {
      fireEvent.keyDown(window, { key: LIKERT_VALUE_TO_KEY[value] });
    } else {
      const btn = document.querySelector<HTMLButtonElement>(
        `[data-likert-value="${value}"]`,
      );
      expect(btn, `Missing Likert button ${value} on question ${i + 1}`).not.toBeNull();
      fireEvent.click(btn!);
    }

    act(() => {
      vi.advanceTimersByTime(260);
    });
  }
}

describe('BlossomUp Czech Intimate Values App — UI & Behavioral Suite', () => {
  let printMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    printMock = vi.fn();
    Object.defineProperty(window, 'print', {
      value: printMock,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.style.overflow = '';
  });

  it('1. Landing view renders complete DOM, single <h1>, 5 axes, privacy notice & disclaimer', () => {
    render(<App />);

    const landing = document.getElementById('landing-view');
    expect(landing).toBeInTheDocument();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(landing).toHaveTextContent(/cca 5 minut/i);

    for (const axisId of AXIS_IDS) {
      const preview = document.querySelector(`[data-axis-preview="${axisId}"]`);
      expect(preview, `Missing axis preview for ${axisId}`).toBeInTheDocument();
    }

    const privacyNotice = document.getElementById('landing-privacy-notice');
    expect(privacyNotice).toBeInTheDocument();
    expect(privacyNotice).toHaveTextContent(/lokálně/i);

    const disclaimer = document.getElementById('landing-disclaimer');
    expect(disclaimer).toBeInTheDocument();
    expect(disclaimer).toHaveTextContent(/sebereflexi/i);
    expect(disclaimer).toHaveTextContent(/nenahrazuje/i);

    const startBtn = screen.getByRole('button', { name: 'Spustit test' });
    expect(startBtn).toHaveAttribute('id', 'start-test-btn');
  });

  it('2. Starting quiz enters Q1 with accessible progressbar, 5 Czech Likert labels & disabled Back', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));

    expect(document.getElementById('landing-view')).not.toBeInTheDocument();
    expect(document.getElementById('quiz-view')).toBeInTheDocument();
    expect(document.querySelectorAll('h1')).toHaveLength(1);

    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuenow', '1');
    expect(progressbar).toHaveAttribute('aria-valuemin', '1');
    expect(progressbar).toHaveAttribute('aria-valuemax', '40');

    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 1 z 40',
    );
    expect(document.getElementById('question-text')).toHaveTextContent(
      questions[0].text,
    );

    const expectedOptions: Array<[LikertValue, string]> = [
      [-2, 'Rozhodně nesouhlasím'],
      [-1, 'Spíše nesouhlasím'],
      [0, 'Neutrální'],
      [1, 'Spíše souhlasím'],
      [2, 'Rozhodně souhlasím'],
    ];

    for (const [val, label] of expectedOptions) {
      const btn = screen.getByRole('button', { name: label });
      expect(btn).toHaveAttribute('data-likert-value', String(val));
      expect(btn).toHaveAttribute('aria-pressed', 'false');
    }

    const prevBtn = document.getElementById('prev-question-btn');
    expect(prevBtn).toBeDisabled();
    expect(prevBtn).toHaveTextContent('Zpět');
    expect(document.getElementById('next-question-btn')).not.toBeInTheDocument();
  });

  it('3. Selecting answer auto-advances smoothly; Back preserves answer & reveals #next-question-btn', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));

    const stronglyAgree = screen.getByRole('button', {
      name: 'Rozhodně souhlasím',
    });
    fireEvent.click(stronglyAgree);

    expect(stronglyAgree).toHaveAttribute('aria-pressed', 'true');
    const nextBeforeTimer = document.getElementById('next-question-btn');
    expect(nextBeforeTimer).toBeInTheDocument();
    expect(nextBeforeTimer).toHaveTextContent('Další');

    act(() => {
      vi.advanceTimersByTime(260);
    });

    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 2 z 40',
    );
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '2',
    );

    const prevBtn = document.getElementById('prev-question-btn')!;
    expect(prevBtn).not.toBeDisabled();
    fireEvent.click(prevBtn);

    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 1 z 40',
    );
    expect(
      screen.getByRole('button', { name: 'Rozhodně souhlasím' }),
    ).toHaveAttribute('aria-pressed', 'true');

    const nextBtn = document.getElementById('next-question-btn')!;
    expect(nextBtn).toBeInTheDocument();
    expect(nextBtn).toHaveTextContent('Další');
    fireEvent.click(nextBtn);

    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 2 z 40',
    );
  });

  it('4. Clicking Back cancels in-flight auto-advance timer without phantom forward jump', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));

    fireEvent.click(screen.getByRole('button', { name: 'Neutrální' }));
    act(() => {
      vi.advanceTimersByTime(260);
    });
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 2 z 40',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Spíše souhlasím' }));
    act(() => {
      vi.advanceTimersByTime(50);
    });
    fireEvent.click(document.getElementById('prev-question-btn')!);

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 1 z 40',
    );
  });

  it('5. Rapid repeat Likert click cancels prior timer without double-skipping', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));

    fireEvent.click(screen.getByRole('button', { name: 'Spíše nesouhlasím' }));
    act(() => {
      vi.advanceTimersByTime(50);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Rozhodně souhlasím' }));

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 2 z 40',
    );

    fireEvent.click(document.getElementById('prev-question-btn')!);
    expect(
      screen.getByRole('button', { name: 'Rozhodně souhlasím' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('6. Keyboard shortcuts (1–5, ArrowLeft, ArrowRight) respect modifier, repeat & unanswered guards', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));

    // Unanswered Q1: ArrowRight and modified/repeated keys must all be ignored
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: '1', ctrlKey: true });
    fireEvent.keyDown(window, { key: '5', metaKey: true });
    fireEvent.keyDown(window, { key: '3', altKey: true });
    fireEvent.keyDown(window, { key: '5', repeat: true });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 1 z 40',
    );

    // Valid key '5' selects +2 and auto-advances to Q2
    fireEvent.keyDown(window, { key: '5' });
    act(() => {
      vi.advanceTimersByTime(260);
    });
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 2 z 40',
    );

    // ArrowLeft returns to Q1; ArrowRight advances back to Q2 since Q1 is answered
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 1 z 40',
    );
    expect(
      screen.getByRole('button', { name: 'Rozhodně souhlasím' }),
    ).toHaveAttribute('aria-pressed', 'true');

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 2 z 40',
    );
  });

  it('7. Full neutral 40-question completion via key "3" produces Harmonický střed report', () => {
    render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');

    expect(document.getElementById('report-view')).toBeInTheDocument();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(document.getElementById('persona-name')).toHaveTextContent(
      'Harmonický střed',
    );
    expect(document.getElementById('persona-subtitle')!.textContent!.trim().length).toBeGreaterThan(10);
    expect(document.getElementById('persona-match-badge')).toHaveTextContent(
      '100 %',
    );

    const formula = screen.getByTestId('persona-formula');
    expect(formula).toHaveTextContent('Flexibilní / Vyvážená');
    expect(formula).toHaveTextContent('Střední / Proměnlivý');
    expect(formula).toHaveTextContent('Flexibilní (Switch)');

    const expectedBalancedBands: Record<string, string> = {
      attraction: 'Flexibilní / Vyvážená',
      drive: 'Střední / Proměnlivý',
      dominance: 'Flexibilní (Switch)',
      exploration: 'Vyvážený',
      affection: 'Vyvážený',
    };

    for (const axisId of AXIS_IDS) {
      const axisEl = document.getElementById(`axis-result-${axisId}`)!;
      expect(axisEl).toBeInTheDocument();
      const leftEls = axisEl.querySelectorAll('[data-left-percent]');
      const rightEls = axisEl.querySelectorAll('[data-right-percent]');
      expect(leftEls).toHaveLength(1);
      expect(rightEls).toHaveLength(1);
      expect(leftEls[0]).toHaveTextContent('50%');
      expect(rightEls[0]).toHaveTextContent('50%');
      expect(axisEl.querySelector('[data-band-label]')).toHaveTextContent(
        expectedBalancedBands[axisId],
      );
    }

    expect(document.getElementById('priorities-section')).toBeInTheDocument();
    const challenges = document.getElementById('challenges-section')!;
    expect(challenges).toBeInTheDocument();
    expect(within(challenges).getAllByText('Řešení:').length).toBeGreaterThanOrEqual(2);

    expect(document.getElementById('insights-section')).toBeInTheDocument();

    const disclaimer = document.getElementById('report-disclaimer')!;
    expect(disclaimer).toBeInTheDocument();
    expect(disclaimer).toHaveTextContent(/sebereflexi/i);
    expect(disclaimer).toHaveTextContent(/100 % lokálně/i);
  });

  it('8. Directional left-pole extreme (100%/0%) satisfies narrow-segment & L + R = 100 contract', () => {
    render(<App />);
    startAndCompleteQuiz((q) => (q.direction === 1 ? 2 : -2));

    const expectedLeftBands: Record<string, string> = {
      attraction: 'Výrazně maskulinní',
      drive: 'Velmi intenzivní',
      dominance: 'Vůdčí (Dominantní)',
      exploration: 'Odvážný objevitel',
      affection: 'Výhradně vztahový',
    };

    for (const axisId of AXIS_IDS) {
      const axisEl = document.getElementById(`axis-result-${axisId}`)!;
      const leftEls = axisEl.querySelectorAll('[data-left-percent]');
      const rightEls = axisEl.querySelectorAll('[data-right-percent]');
      expect(leftEls).toHaveLength(1);
      expect(rightEls).toHaveLength(1);

      const leftVal = parseInt(leftEls[0].textContent ?? '', 10);
      const rightVal = parseInt(rightEls[0].textContent ?? '', 10);
      expect(leftVal).toBe(100);
      expect(rightVal).toBe(0);
      expect(leftVal + rightVal).toBe(100);
      expect(axisEl.querySelector('[data-band-label]')).toHaveTextContent(
        expectedLeftBands[axisId],
      );
    }
  });

  it('9. Directional right-pole extreme (0%/100%) verifies opposite narrow-segment & right-extreme bands', () => {
    render(<App />);
    startAndCompleteQuiz((q) => (q.direction === 1 ? -2 : 2));

    const expectedRightBands: Record<string, string> = {
      attraction: 'Výrazně femininní',
      drive: 'Velmi klidný',
      dominance: 'Odevzdaný/á (Submisivní)',
      exploration: 'Pevně ukotvený',
      affection: 'Smyslový hedonista',
    };

    for (const axisId of AXIS_IDS) {
      const axisEl = document.getElementById(`axis-result-${axisId}`)!;
      const leftEls = axisEl.querySelectorAll('[data-left-percent]');
      const rightEls = axisEl.querySelectorAll('[data-right-percent]');
      expect(leftEls).toHaveLength(1);
      expect(rightEls).toHaveLength(1);

      const leftVal = parseInt(leftEls[0].textContent ?? '', 10);
      const rightVal = parseInt(rightEls[0].textContent ?? '', 10);
      expect(leftVal).toBe(0);
      expect(rightVal).toBe(100);
      expect(leftVal + rightVal).toBe(100);
      expect(axisEl.querySelector('[data-band-label]')).toHaveTextContent(
        expectedRightBands[axisId],
      );
    }
  });

  it('10. Q40 double-submit & rapid double-click guard prevents out-of-bounds errors', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));

    for (let i = 0; i < questions.length - 1; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Neutrální' }));
      act(() => {
        vi.advanceTimersByTime(260);
      });
    }

    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 40 z 40',
    );

    const agreeBtn = screen.getByRole('button', { name: 'Rozhodně souhlasím' });
    fireEvent.click(agreeBtn);
    fireEvent.click(agreeBtn);

    const submitBtn = document.getElementById('next-question-btn')!;
    expect(submitBtn).toBeInTheDocument();
    expect(submitBtn).toHaveTextContent('Zobrazit výsledky');

    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(document.getElementById('report-view')).toBeInTheDocument();
    expect(document.getElementById('quiz-view')).not.toBeInTheDocument();
  });

  it('11. Deep Dive section interactive band carousels default to matched band & cycle cleanly', () => {
    render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');

    const deepDiveSection = document.getElementById('deep-dive-section')!;
    expect(deepDiveSection).toBeInTheDocument();

    const cards = deepDiveSection.querySelectorAll('[data-deep-dive-axis]');
    expect(cards).toHaveLength(5);

    const dominanceCard = deepDiveSection.querySelector<HTMLElement>(
      '[data-deep-dive-axis="dominance"]',
    )!;
    const dominanceDotButtons = within(dominanceCard).getAllByRole('button', {
      name: /Zobrazit pásmo/i,
    });
    expect(dominanceDotButtons).toHaveLength(3);

    const attractionCard = deepDiveSection.querySelector<HTMLElement>(
      '[data-deep-dive-axis="attraction"]',
    )!;
    const attractionDotButtons = within(attractionCard).getAllByRole('button', {
      name: /Zobrazit pásmo/i,
    });
    expect(attractionDotButtons).toHaveLength(5);

    // Defaults to matched band ("Vaše pásmo" visible)
    expect(within(attractionCard).getByText('Vaše pásmo')).toBeInTheDocument();

    const nextBandBtn = within(attractionCard).getByRole('button', {
      name: /Další pásmo osy/i,
    });
    const prevBandBtn = within(attractionCard).getByRole('button', {
      name: /Předchozí pásmo osy/i,
    });

    // Advance to adjacent band (shows browsed band on screen + hidden print:block matched band)
    fireEvent.click(nextBandBtn);
    const attractionAxis = axes.find((a) => a.id === 'attraction')!;
    expect(attractionCard).toHaveTextContent(attractionAxis.bands[3].label);

    // Go back to matched band
    fireEvent.click(prevBandBtn);
    expect(within(attractionCard).getByText('Vaše pásmo')).toBeInTheDocument();
    expect(attractionCard).toHaveTextContent('Flexibilní / Vyvážená');

    // Click first dot directly
    fireEvent.click(attractionDotButtons[0]);
    expect(attractionCard).toHaveTextContent(attractionAxis.bands[0].label);
  });

  it('12. Print button (#print-report-btn) triggers window.print()', () => {
    render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');

    const printBtn = document.getElementById('print-report-btn')!;
    expect(printBtn).toBeInTheDocument();
    fireEvent.click(printBtn);

    expect(printMock).toHaveBeenCalledTimes(1);
  });

  it('13. All Personas Modal lists 12 personas, marks matched "true", locks scroll & restores focus', () => {
    render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');

    const showBtn = document.getElementById('show-personas-btn')!;
    showBtn.focus();
    fireEvent.click(showBtn);

    const modal = document.getElementById('personas-catalog-modal')!;
    expect(modal).toBeInTheDocument();
    expect(modal).toHaveAttribute('role', 'dialog');
    expect(modal).toHaveAttribute('aria-modal', 'true');
    expect(modal).toHaveAttribute('aria-labelledby', 'personas-catalog-title');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.querySelectorAll('h1')).toHaveLength(1);

    const personaCards = modal.querySelectorAll('[data-persona-card]');
    expect(personaCards).toHaveLength(12);

    const matchedCards = modal.querySelectorAll('[data-matched="true"]');
    const unmatchedCards = modal.querySelectorAll('[data-matched="false"]');
    expect(matchedCards).toHaveLength(1);
    expect(unmatchedCards).toHaveLength(11);
    expect(matchedCards[0]).toHaveAttribute(
      'data-persona-card',
      'harmonicky-pruvodce',
    );

    const closeBtn = document.getElementById('close-personas-modal-btn')!;
    fireEvent.click(closeBtn);

    expect(
      document.getElementById('personas-catalog-modal'),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(showBtn);
  });

  it('14. All Personas Modal closes on Escape and backdrop click, ignores inner dialog click', () => {
    render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');

    const showBtn = document.getElementById('show-personas-btn')!;
    fireEvent.click(showBtn);

    const modalTitle = document.getElementById('personas-catalog-title')!;
    fireEvent.click(modalTitle);
    expect(
      document.getElementById('personas-catalog-modal'),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      document.getElementById('personas-catalog-modal'),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(showBtn);

    fireEvent.click(showBtn);
    const backdrop = screen.getByTestId('personas-modal-backdrop');
    fireEvent.click(backdrop);
    expect(
      document.getElementById('personas-catalog-modal'),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
  });

  it('15. Clean restart resets all state & flagship Velitel rozkoše report renders anchor nav and all 3 challenges', () => {
    render(<App />);

    // Produce Velitel rozkoše: high drive, high dominance, high exploration, low affection, feminine attraction
    startAndCompleteQuiz((q) => {
      switch (q.axis) {
        case 'attraction':
          return q.direction === 1 ? -1 : 1;
        case 'drive':
        case 'dominance':
        case 'exploration':
          return q.direction === 1 ? 2 : -2;
        case 'affection':
          return q.direction === 1 ? -2 : 2;
      }
    });

    expect(document.getElementById('persona-name')).toHaveTextContent(
      'Velitel rozkoše',
    );

    const nav = document.getElementById('report-anchor-nav')!;
    expect(nav).toBeInTheDocument();
    expect(nav.querySelector('a[href="#persona-hero"]')).toBeInTheDocument();
    expect(nav.querySelector('a[href="#values-summary"]')).toBeInTheDocument();
    expect(
      nav.querySelector('a[href="#deep-dive-section"]'),
    ).toBeInTheDocument();
    expect(
      nav.querySelector('a[href="#priorities-section"]'),
    ).toBeInTheDocument();
    expect(
      nav.querySelector('a[href="#challenges-section"]'),
    ).toBeInTheDocument();

    const challenges = document.getElementById('challenges-section')!;
    expect(challenges).toHaveTextContent('Riziko zahlcujícího tempa');
    expect(challenges).toHaveTextContent('Zanedbávání jemnější stránky');
    expect(challenges).toHaveTextContent('Rozmazané hranice při objevování');
    expect(within(challenges).getAllByText('Řešení:')).toHaveLength(3);

    // Restart cleanly back to Landing
    fireEvent.click(document.getElementById('restart-test-btn')!);
    expect(document.getElementById('landing-view')).toBeInTheDocument();
    expect(document.getElementById('report-view')).not.toBeInTheDocument();

    // Start fresh quiz: Q1 cleanly reset with no stale answers
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 1 z 40',
    );
    expect(document.getElementById('prev-question-btn')).toBeDisabled();
    expect(document.getElementById('next-question-btn')).not.toBeInTheDocument();

    const likertButtons = document.querySelectorAll('[data-likert-value]');
    expect(likertButtons).toHaveLength(5);
    for (const btn of likertButtons) {
      expect(btn).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('16. Every #axis-result-<axisId> renders contextual Czech commentary matching its scored band (T1-26 regression)', () => {
    const assertAxisCommentsForRun = (expectedLeftScore: number) => {
      for (const axisId of AXIS_IDS) {
        const axisDef = axes.find((a) => a.id === axisId)!;
        const expectedBand = axisDef.bands.find(
          (b) =>
            expectedLeftScore >= b.minScore && expectedLeftScore <= b.maxScore,
        )!;
        const axisEl = document.getElementById(`axis-result-${axisId}`)!;
        expect(axisEl).toBeInTheDocument();

        // Exactly one left%, right%, band label, and commentary node per card
        expect(axisEl.querySelectorAll('[data-left-percent]')).toHaveLength(1);
        expect(axisEl.querySelectorAll('[data-right-percent]')).toHaveLength(1);
        expect(axisEl.querySelectorAll('[data-band-label]')).toHaveLength(1);
        expect(axisEl.querySelector('[data-band-label]')).toHaveTextContent(
          expectedBand.label,
        );

        const commentNodes = axisEl.querySelectorAll('[data-axis-comment]');
        expect(commentNodes).toHaveLength(1);
        expect(commentNodes[0]).toHaveAttribute('data-axis-comment', axisId);

        // Scoped within axisEl because AxisDeepDiveSection also renders band.comment
        const commentEl = within(axisEl).getByText(expectedBand.comment);
        expect(commentEl).toBeInTheDocument();
        expect(commentEl).toBe(commentNodes[0]);
        expect(commentEl).not.toHaveClass('no-print');
        expect(commentEl).not.toHaveClass('hidden');

        // Mirror E2E T1-26 structural length invariant
        const normalizedText = (axisEl.textContent ?? '')
          .replace(/\s+/g, ' ')
          .trim();
        const structuralLen =
          axisDef.name.length +
          axisDef.leftPole.label.length +
          axisDef.rightPole.label.length +
          expectedBand.label.length;
        expect(normalizedText.length).toBeGreaterThan(structuralLen + 20);
      }
    };

    // Run 1: Neutral profile (all 0 -> 50% / 50% center bands)
    render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');
    assertAxisCommentsForRun(50);

    // Restart & Run 2: Directional left-pole extreme (100% / 0% highest bands)
    fireEvent.click(document.getElementById('restart-test-btn')!);
    startAndCompleteQuiz((q) => (q.direction === 1 ? 2 : -2), 'click');
    assertAxisCommentsForRun(100);
  });

  it('17. Flagship Velitel rozkoše renders all 3 TTS challenge <h3> headings with uppercase Czech risk paragraphs', () => {
    render(<App />);

    // Exact flagship vector [50, 100, 100, 100, 0] -> Velitel rozkoše
    startAndCompleteQuiz((q) => {
      switch (q.axis) {
        case 'attraction':
          return 0;
        case 'drive':
        case 'dominance':
        case 'exploration':
          return q.direction === 1 ? 2 : -2;
        case 'affection':
          return q.direction === 1 ? -2 : 2;
      }
    });

    expect(document.getElementById('persona-name')).toHaveTextContent(
      'Velitel rozkoše',
    );

    const challenges = document.getElementById('challenges-section')!;
    expect(challenges).toBeInTheDocument();

    const articles = Array.from(challenges.querySelectorAll('article'));
    expect(articles).toHaveLength(3);

    const expectedHeadings = [
      'Riziko zahlcujícího tempa',
      'Zanedbávání jemnější stránky',
      'Rozmazané hranice při objevování',
    ];
    const expectedRiskPrefixes = ['Vaše ', 'Silná ', 'Chuť '];

    articles.forEach((article, index) => {
      const heading = article.querySelector('h3');
      expect(heading).not.toBeNull();
      expect(heading!.textContent?.trim()).toBe(expectedHeadings[index]);

      const paragraphs = Array.from(article.querySelectorAll('p'));
      expect(paragraphs.length).toBeGreaterThanOrEqual(2);

      const riskText = paragraphs[0].textContent?.trim() ?? '';
      expect(riskText).toMatch(/^[\p{Lu}]/u);
      expect(riskText.startsWith(expectedRiskPrefixes[index])).toBe(true);
      expect(riskText).not.toMatch(/^(vaše|silná|chuť)\b/u);

      expect(paragraphs[1]).toHaveTextContent('Řešení:');
    });
  });

  it('18. Quiz question transitions (auto-advance, Back, Next & keyboard) reset scroll to top (top: 0)', () => {
    const scrollToSpy = vi.mocked(window.scrollTo);
    render(<App />);

    // Initial landing mount must not spuriously scroll
    expect(scrollToSpy).not.toHaveBeenCalled();

    // Entering quiz resets scroll to top
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));
    expect(scrollToSpy).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0 }),
    );
    scrollToSpy.mockClear();

    // Answering Q1 and auto-advancing to Q2 resets scroll to top
    fireEvent.click(
      screen.getByRole('button', { name: 'Rozhodně souhlasím' }),
    );
    act(() => {
      vi.advanceTimersByTime(260);
    });
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 2 z 40',
    );
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0 }),
    );
    scrollToSpy.mockClear();

    // Clicking Back (Q2 -> Q1) resets scroll to top
    fireEvent.click(document.getElementById('prev-question-btn')!);
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 1 z 40',
    );
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0 }),
    );
    scrollToSpy.mockClear();

    // Clicking Next (Q1 -> Q2) resets scroll to top
    fireEvent.click(document.getElementById('next-question-btn')!);
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 2 z 40',
    );
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0 }),
    );
    scrollToSpy.mockClear();

    // Keyboard ArrowLeft (Q2 -> Q1) & ArrowRight (Q1 -> Q2) reset scroll to top
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 1 z 40',
    );
    expect(scrollToSpy).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0 }),
    );
    scrollToSpy.mockClear();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(document.getElementById('question-counter')).toHaveTextContent(
      'Otázka 2 z 40',
    );
    expect(scrollToSpy).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0 }),
    );
  });

  it('19. Floating Back-to-Top FAB in ReportView is hidden at scrollY === 0 and appears when scrolled past 300px', () => {
    const scrollToSpy = vi.mocked(window.scrollTo);
    const setScrollY = (y: number) => {
      Object.defineProperty(window, 'scrollY', {
        value: y,
        writable: true,
        configurable: true,
      });
    };

    setScrollY(0);
    render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');

    expect(
      screen.queryByRole('button', { name: 'Zpět na začátek reportu' }),
    ).not.toBeInTheDocument();

    setScrollY(360);
    fireEvent.scroll(window);

    const fab = screen.getByRole('button', { name: 'Zpět na začátek reportu' });
    expect(fab).toBeInTheDocument();
    expect(fab).toHaveClass('no-print');

    scrollToSpy.mockClear();
    fireEvent.click(fab);
    expect(scrollToSpy).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0 }),
    );

    setScrollY(0);
    fireEvent.scroll(window);
    expect(
      screen.queryByRole('button', { name: 'Zpět na začátek reportu' }),
    ).not.toBeInTheDocument();
  });

  it('20. PersonasCatalogModal focus trap cycles close button & scrollable region, recaptures escaped focus, and restores body overflow on unmount (BUG-01)', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');

    const showBtn = document.getElementById('show-personas-btn')!;
    fireEvent.click(showBtn);

    const modal = document.getElementById('personas-catalog-modal')!;
    const closeBtn = document.getElementById('close-personas-modal-btn')!;
    const catalogRegion = within(modal).getByRole('region', {
      name: 'Seznam všech 12 person',
    });

    expect(catalogRegion).toHaveAttribute('tabindex', '0');
    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab from first wraps to last (catalogRegion)
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(catalogRegion);

    // Tab from last wraps back to first (closeBtn)
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);

    // Escape focus outside modal -> Tab recaptures onto first (closeBtn)
    showBtn.focus();
    expect(modal.contains(document.activeElement)).toBe(false);
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);

    // Escape focus outside modal -> Shift+Tab recaptures onto last (catalogRegion)
    showBtn.focus();
    expect(modal.contains(document.activeElement)).toBe(false);
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(catalogRegion);

    // Unmounting while modal is open restores prior body overflow ('auto')
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('auto');
  });

  it('21. AxisResultBar falls back to band.comment on whitespace-only comment and enforces 16/17/83/84 narrow-segment thresholds (BUG-02)', () => {
    const driveAxis = axes.find((a) => a.id === 'drive')!;
    const centerBand = driveAxis.bands.find((b) => b.minScore === 40)!;

    const baseResult: AxisScoreResult = {
      axisId: 'drive',
      leftScore: 50,
      rightScore: 50,
      rawSum: 0,
      maxAbsSum: 16,
      band: centerBand,
      comment: '   \n\t  ',
    };

    const { rerender } = render(
      <AxisResultBar axis={driveAxis} result={baseResult} />,
    );
    const commentNode = document.querySelector('[data-axis-comment="drive"]');
    expect(commentNode).toBeInTheDocument();
    expect(commentNode).toHaveTextContent(centerBand.comment.trim());

    // 16% / 84%: left (<17) renders outside role="img", right (>=17) inside role="img"
    rerender(
      <AxisResultBar
        axis={driveAxis}
        result={{ ...baseResult, leftScore: 16, rightScore: 84, comment: centerBand.comment }}
      />,
    );
    let barImg = screen.getByRole('img');
    expect(barImg).toHaveAttribute(
      'aria-label',
      expect.stringContaining('16 %'),
    );
    expect(barImg.querySelector('[data-left-percent="16"]')).toBeNull();
    expect(barImg.querySelector('[data-right-percent="84"]')).not.toBeNull();
    expect(document.querySelector('[data-left-percent="16"]')).toBeInTheDocument();

    // 84% / 16%: left (>=17) inside, right (<17) outside
    rerender(
      <AxisResultBar
        axis={driveAxis}
        result={{ ...baseResult, leftScore: 84, rightScore: 16, comment: centerBand.comment }}
      />,
    );
    barImg = screen.getByRole('img');
    expect(barImg.querySelector('[data-left-percent="84"]')).not.toBeNull();
    expect(barImg.querySelector('[data-right-percent="16"]')).toBeNull();
    expect(document.querySelector('[data-right-percent="16"]')).toBeInTheDocument();

    // 17% / 83% and 83% / 17%: BOTH percentages render inside role="img"
    for (const [leftScore, rightScore] of [
      [17, 83],
      [83, 17],
    ] as const) {
      rerender(
        <AxisResultBar
          axis={driveAxis}
          result={{ ...baseResult, leftScore, rightScore, comment: centerBand.comment }}
        />,
      );
      barImg = screen.getByRole('img');
      expect(barImg.querySelector(`[data-left-percent="${leftScore}"]`)).not.toBeNull();
      expect(barImg.querySelector(`[data-right-percent="${rightScore}"]`)).not.toBeNull();
    }
  });

  it('22. QuizView moves focus cleanly to #question-text after Q1 -> Q2 transition and accepts immediate key "3" (BUG-03)', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));

    const likert2Btn = document.querySelector<HTMLButtonElement>('[data-likert-value="2"]')!;
    likert2Btn.focus();
    expect(document.activeElement).toBe(likert2Btn);

    fireEvent.click(likert2Btn);
    act(() => {
      vi.advanceTimersByTime(260);
    });

    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 2 z 40');
    const heading = document.getElementById('question-text')!;
    expect(heading).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toBe(heading);
    expect(document.activeElement).not.toBe(likert2Btn);

    // Pressing '3' with focus on #question-text answers Q2 and advances to Q3
    fireEvent.keyDown(window, { key: '3' });
    act(() => {
      vi.advanceTimersByTime(260);
    });
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 3 z 40');
    expect(document.activeElement).toBe(document.getElementById('question-text'));
  });

  it('23. useQuizState ignores IME composition & Shift+Arrow while supporting Czech Shift+4 and Numpad2 (BUG-04)', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));

    // IME isComposing & keyCode 229 must be ignored
    fireEvent.keyDown(window, { key: '5', isComposing: true });
    fireEvent.keyDown(window, { key: '5', keyCode: 229 });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 1 z 40');
    expect(document.getElementById('next-question-btn')).not.toBeInTheDocument();

    // Czech keyboard Shift+4 answers +1 and auto-advances to Q2
    fireEvent.keyDown(window, { key: '4', shiftKey: true });
    act(() => {
      vi.advanceTimersByTime(260);
    });
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 2 z 40');

    // Shift+ArrowLeft is ignored (stays on Q2)
    fireEvent.keyDown(window, { key: 'ArrowLeft', shiftKey: true });
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 2 z 40');

    // Plain ArrowLeft returns to Q1; Shift+ArrowRight is ignored (stays on Q1)
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 1 z 40');
    expect(document.querySelector('[data-likert-value="1"]')).toHaveAttribute('aria-pressed', 'true');

    fireEvent.keyDown(window, { key: 'ArrowRight', shiftKey: true });
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 1 z 40');

    // Numpad2 ('2') selects -1 and advances cleanly to Q2
    fireEvent.keyDown(window, { key: '2', code: 'Numpad2' });
    act(() => {
      vi.advanceTimersByTime(260);
    });
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 2 z 40');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(document.querySelector('[data-likert-value="-1"]')).toHaveAttribute('aria-pressed', 'true');
  });

  it('24. useQuizState cancels auto-advance timers cleanly across Likert->Next, Q40->Back->revise Q39, and unmount (GAP-01)', () => {
    // Race 1: Likert click followed immediately (<220ms) by #next-question-btn advances ONCE to Q2 (never Q3)
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));
    fireEvent.click(document.querySelector('[data-likert-value="0"]')!);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    fireEvent.click(document.getElementById('next-question-btn')!);
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 2 z 40');
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 2 z 40');

    // Unmount with in-flight timer causes zero errors
    fireEvent.click(document.querySelector('[data-likert-value="1"]')!);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    unmount();
    expect(() => {
      act(() => {
        vi.advanceTimersByTime(500);
      });
    }).not.toThrow();

    // Race 2: Q40 Likert click -> immediate Back (<220ms) -> revise Q39 -> resubmit reflects updated Q39 score
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Spustit test' }));
    for (let i = 0; i < questions.length - 1; i += 1) {
      fireEvent.click(document.querySelector('[data-likert-value="0"]')!);
      act(() => {
        vi.advanceTimersByTime(260);
      });
    }
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 40 z 40');

    // Click Q40 with 0, then immediately go Back before 220ms
    fireEvent.click(document.querySelector('[data-likert-value="0"]')!);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    fireEvent.click(document.getElementById('prev-question-btn')!);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(document.getElementById('quiz-view')).toBeInTheDocument();
    expect(document.getElementById('report-view')).not.toBeInTheDocument();
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 39 z 40');

    // Revise Q39 to push its axis left pole up (+2 if direction 1, -2 if direction -1)
    const q39 = questions[38];
    const revisedVal: LikertValue = q39.direction === 1 ? 2 : -2;
    fireEvent.click(document.querySelector(`[data-likert-value="${revisedVal}"]`)!);
    act(() => {
      vi.advanceTimersByTime(260);
    });

    // Q40 answer must still be preserved ('0' pressed) and clicking Next finalizes report
    expect(document.getElementById('question-counter')).toHaveTextContent('Otázka 40 z 40');
    expect(document.querySelector('[data-likert-value="0"]')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(document.getElementById('next-question-btn')!);

    expect(document.getElementById('report-view')).toBeInTheDocument();
    // Q39's axis now has rawSum = +2 -> round(100 * 18 / 32) = 56%
    const revisedAxisEl = document.getElementById(`axis-result-${q39.axis}`)!;
    expect(revisedAxisEl.querySelector('[data-left-percent]')).toHaveTextContent('56%');
  });

  it('25. ReportView guards throwing window.print/scrollTo, respects prefers-reduced-motion, and exposes aria-current="location" (BUG-05)', () => {
    const setScrollY = (y: number) => {
      Object.defineProperty(window, 'scrollY', {
        value: y,
        writable: true,
        configurable: true,
      });
    };

    render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');

    // Throwing window.print must not throw
    Object.defineProperty(window, 'print', {
      value: () => {
        throw new Error('Blocked print');
      },
      writable: true,
      configurable: true,
    });
    expect(() =>
      fireEvent.click(document.getElementById('print-report-btn')!),
    ).not.toThrow();

    // Undefined window.print must not throw
    Object.defineProperty(window, 'print', {
      value: undefined,
      writable: true,
      configurable: true,
    });
    expect(() =>
      fireEvent.click(document.getElementById('print-report-btn')!),
    ).not.toThrow();

    // Anchor nav aria-current="location" updates on click
    const nav = document.getElementById('report-anchor-nav')!;
    const heroLink = nav.querySelector('a[href="#persona-hero"]')!;
    const prioritiesLink = nav.querySelector('a[href="#priorities-section"]')!;
    expect(heroLink).toHaveAttribute('aria-current', 'location');
    expect(prioritiesLink).not.toHaveAttribute('aria-current');

    fireEvent.click(prioritiesLink);
    expect(prioritiesLink).toHaveAttribute('aria-current', 'location');
    expect(heroLink).not.toHaveAttribute('aria-current');

    // Back-to-Top FAB respects prefers-reduced-motion: reduce -> behavior: 'auto'
    setScrollY(400);
    fireEvent.scroll(window);
    const fab = screen.getByRole('button', { name: 'Zpět na začátek reportu' });

    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
      writable: true,
      configurable: true,
    });

    const scrollToSpy = vi.mocked(window.scrollTo);
    scrollToSpy.mockClear();
    fireEvent.click(fab);
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });

    // Unconditionally throwing window.scrollTo on both signatures must not throw
    scrollToSpy.mockImplementation(() => {
      throw new Error('Scroll blocked');
    });
    expect(() => fireEvent.click(fab)).not.toThrow();

    Object.defineProperty(window, 'matchMedia', {
      value: originalMatchMedia,
      writable: true,
      configurable: true,
    });
  });

  it('26. AxisDeepDiveSection exposes aria-live="polite", wraps cleanly both ways, renders print fallback boxes, and resets on Restart (BUG-06 & GAP-02)', () => {
    render(<App />);
    startAndCompleteQuiz(() => 0, 'keyboard');

    const attractionAxis = axes.find((a) => a.id === 'attraction')!;
    const dominanceAxis = axes.find((a) => a.id === 'dominance')!;
    const attractionCard = document.querySelector<HTMLElement>(
      '[data-deep-dive-axis="attraction"]',
    )!;
    const dominanceCard = document.querySelector<HTMLElement>(
      '[data-deep-dive-axis="dominance"]',
    )!;

    // BUG-06: aria-live="polite" on band detail panel
    expect(attractionCard.querySelector('[aria-live="polite"]')).toBeInTheDocument();

    // Wrap-around on 5-band axis: index 0 -> Prev -> index 4 -> Next -> index 0
    const attrDots = within(attractionCard).getAllByRole('button', { name: /Zobrazit pásmo/i });
    const attrPrev = within(attractionCard).getByRole('button', { name: /Předchozí pásmo osy/i });
    const attrNext = within(attractionCard).getByRole('button', { name: /Další pásmo osy/i });

    fireEvent.click(attrDots[0]);
    expect(attractionCard).toHaveTextContent(attractionAxis.bands[0].label);

    // When browsed away from matched band (index 2), screen box is print:hidden and matched box is hidden print:block
    const liveRegion = attractionCard.querySelector('[aria-live="polite"]')!;
    expect(liveRegion.querySelector('.print\\:hidden')).toHaveTextContent(
      attractionAxis.bands[0].label,
    );
    const printFallbackBox = liveRegion.querySelector('.hidden.print\\:block');
    expect(printFallbackBox).not.toBeNull();
    expect(printFallbackBox).toHaveTextContent('Flexibilní / Vyvážená');
    expect(printFallbackBox).toHaveTextContent('Vaše pásmo');

    fireEvent.click(attrPrev);
    expect(liveRegion.querySelector('.print\\:hidden')).toHaveTextContent(
      attractionAxis.bands[4].label,
    );

    fireEvent.click(attrNext);
    expect(liveRegion.querySelector('.print\\:hidden')).toHaveTextContent(
      attractionAxis.bands[0].label,
    );

    // Wrap-around on 3-band dominance axis: index 0 -> Prev -> index 2 -> Next -> index 0
    const domDots = within(dominanceCard).getAllByRole('button', { name: /Zobrazit pásmo/i });
    const domPrev = within(dominanceCard).getByRole('button', { name: /Předchozí pásmo osy/i });
    const domNext = within(dominanceCard).getByRole('button', { name: /Další pásmo osy/i });
    fireEvent.click(domDots[0]);
    fireEvent.click(domPrev);
    expect(dominanceCard.querySelector('[aria-live="polite"] .print\\:hidden')).toHaveTextContent(
      dominanceAxis.bands[2].label,
    );
    fireEvent.click(domNext);
    expect(dominanceCard.querySelector('[aria-live="polite"] .print\\:hidden')).toHaveTextContent(
      dominanceAxis.bands[0].label,
    );

    // Restart & Run 2 (left extreme -> index 0 matched band) resets active band cleanly
    fireEvent.click(document.getElementById('restart-test-btn')!);
    startAndCompleteQuiz((q) => (q.direction === 1 ? 2 : -2), 'click');
    const attrCardRun2 = document.querySelector<HTMLElement>(
      '[data-deep-dive-axis="attraction"]',
    )!;
    const liveRegionRun2 = attrCardRun2.querySelector('[aria-live="polite"]')!;
    expect(liveRegionRun2.querySelector('.hidden.print\\:block')).toBeNull();
    expect(liveRegionRun2).toHaveTextContent(attractionAxis.bands[0].label);
    expect(liveRegionRun2).toHaveTextContent('Vaše pásmo');
  });

  it('27. ChallengesSection handles non-colon & boundary colon lengths safely and CrossAxisInsightsSection returns null when empty (GAP-03)', () => {
    const longPrefix = `${'A'.repeat(61)}: příliš dlouhý nadpis se nemá rozdělit.`;
    const { container: challengesContainer } = render(
      <ChallengesSection
        challengesAndSolutions={[
          {
            challenge: 'Běžný popis výzvy bez dvojtečky.',
            solution: 'Praktické řešení jedna.',
          },
          {
            challenge: 'Tip: krátký prefix pod 4 znaky zůstane pohromadě.',
            solution: 'Praktické řešení dvě.',
          },
          {
            challenge: longPrefix,
            solution: 'Praktické řešení tři.',
          },
          {
            challenge: 'Čtyř: platný čtyřznakový nadpis se rozdělí.',
            solution: 'Praktické řešení čtyři.',
          },
        ]}
      />,
    );

    const articles = Array.from(challengesContainer.querySelectorAll('article'));
    expect(articles).toHaveLength(4);

    // Non-colon -> Výzva 1, no <h3>, exact unaltered risk text
    expect(articles[0].querySelector('h3')).toBeNull();
    expect(articles[0]).toHaveTextContent('Výzva 1');
    expect(articles[0]).toHaveTextContent('Běžný popis výzvy bez dvojtečky.');

    // Prefix < 4 chars ("Tip") -> fallback Výzva 2, no <h3>
    expect(articles[1].querySelector('h3')).toBeNull();
    expect(articles[1]).toHaveTextContent('Výzva 2');
    expect(articles[1]).toHaveTextContent(
      'Tip: krátký prefix pod 4 znaky zůstane pohromadě.',
    );

    // Prefix > 60 chars -> fallback Výzva 3, no <h3>
    expect(articles[2].querySelector('h3')).toBeNull();
    expect(articles[2]).toHaveTextContent('Výzva 3');
    expect(articles[2]).toHaveTextContent(longPrefix);

    // Exact 4-char prefix -> parsed <h3> + capitalized risk paragraph
    expect(articles[3].querySelector('h3')).toHaveTextContent('Čtyř');
    expect(articles[3]).toHaveTextContent('Platný čtyřznakový nadpis se rozdělí.');

    // CrossAxisInsightsSection empty array renders null cleanly
    const { container: insightsContainer } = render(
      <CrossAxisInsightsSection insights={[]} />,
    );
    expect(insightsContainer.firstChild).toBeNull();
  });

  it('28. ReportView IntersectionObserver uses threshold: 0, tracks tall sections & scroll-up cleanly, reveals active link horizontally, and disconnects on unmount (BUG-R2-1, BUG-R2-2, GAP-R2-1)', () => {
    const originalIO = window.IntersectionObserver;
    const originalMatchMedia = window.matchMedia;

    let capturedCallback: IntersectionObserverCallback | null = null;
    let capturedOptions: IntersectionObserverInit | undefined;
    const observedElements: Element[] = [];
    const disconnectMock = vi.fn();

    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin: string;
      readonly thresholds: readonly number[];

      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        capturedCallback = callback;
        capturedOptions = options;
        this.rootMargin = options?.rootMargin ?? '0px';
        const t = options?.threshold ?? 0;
        this.thresholds = Array.isArray(t) ? t : [t];
      }

      observe(target: Element): void {
        observedElements.push(target);
      }

      unobserve(): void {}

      disconnect(): void {
        disconnectMock();
      }

      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }

    const triggerEntries = (
      items: Array<{ id: string; isIntersecting: boolean }>,
    ) => {
      expect(capturedCallback).not.toBeNull();
      const entries = items.map(({ id, isIntersecting }) => {
        const el = document.getElementById(id);
        expect(el, `Expected section #${id} in DOM`).not.toBeNull();
        return {
          target: el!,
          isIntersecting,
          intersectionRatio: isIntersecting ? 0.02 : 0,
        } as unknown as IntersectionObserverEntry;
      });
      act(() => {
        capturedCallback!(
          entries,
          {} as unknown as IntersectionObserver,
        );
      });
    };

    Object.defineProperty(window, 'IntersectionObserver', {
      value: MockIntersectionObserver,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, 'matchMedia', {
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
      writable: true,
      configurable: true,
    });

    try {
      const { unmount } = render(<App />);
      startAndCompleteQuiz(() => 0, 'keyboard');

      // BUG-R2-1: threshold MUST be 0 (not 0.05) with the '-20% 0px -65% 0px' observation band
      expect(capturedOptions).toEqual({
        rootMargin: '-20% 0px -65% 0px',
        threshold: 0,
      });

      const observedIds = observedElements.map((el) => el.id);
      expect(observedIds).toEqual([
        'persona-hero',
        'values-summary',
        'deep-dive-section',
        'priorities-section',
        'challenges-section',
        'insights-section',
      ]);

      // Configure narrow mobile nav dimensions to verify BUG-R2-2 horizontal auto-reveal
      const nav = document.getElementById('report-anchor-nav')!;
      const scroller = nav.firstElementChild as HTMLDivElement;
      const scrollerScrollTo = vi.fn();
      Object.defineProperty(scroller, 'clientWidth', {
        value: 375,
        configurable: true,
      });
      Object.defineProperty(scroller, 'scrollWidth', {
        value: 620,
        configurable: true,
      });
      Object.defineProperty(scroller, 'scrollTo', {
        value: scrollerScrollTo,
        writable: true,
        configurable: true,
      });

      const deepDiveLink = nav.querySelector<HTMLAnchorElement>(
        'a[href="#deep-dive-section"]',
      )!;
      const challengesLink = nav.querySelector<HTMLAnchorElement>(
        'a[href="#challenges-section"]',
      )!;
      const insightsLink = nav.querySelector<HTMLAnchorElement>(
        'a[href="#insights-section"]',
      )!;

      Object.defineProperty(deepDiveLink, 'offsetLeft', {
        value: 220,
        configurable: true,
      });
      Object.defineProperty(deepDiveLink, 'offsetWidth', {
        value: 140,
        configurable: true,
      });
      Object.defineProperty(challengesLink, 'offsetLeft', {
        value: 410,
        configurable: true,
      });
      Object.defineProperty(challengesLink, 'offsetWidth', {
        value: 110,
        configurable: true,
      });
      Object.defineProperty(insightsLink, 'offsetLeft', {
        value: 530,
        configurable: true,
      });
      Object.defineProperty(insightsLink, 'offsetWidth', {
        value: 80,
        configurable: true,
      });

      // Scroll down into tall #deep-dive-section (ratio 0.02 < 0.05 still activates because threshold: 0)
      triggerEntries([
        { id: 'persona-hero', isIntersecting: false },
        { id: 'deep-dive-section', isIntersecting: true },
      ]);
      expect(deepDiveLink).toHaveAttribute('aria-current', 'location');
      expect(scrollerScrollTo).toHaveBeenLastCalledWith({
        left: 102.5,
        behavior: 'smooth',
      });

      // Scroll down to #insights-section -> horizontal scrollTo clamps to maxScrollLeft (245)
      triggerEntries([
        { id: 'deep-dive-section', isIntersecting: false },
        { id: 'challenges-section', isIntersecting: true },
        { id: 'insights-section', isIntersecting: true },
      ]);
      // When both challenges and insights intersect, upper section in nav order is active
      expect(challengesLink).toHaveAttribute('aria-current', 'location');

      // Click #insights-section while both challenges & insights are in intersectingIds
      fireEvent.click(insightsLink);
      expect(insightsLink).toHaveAttribute('aria-current', 'location');
      expect(scrollerScrollTo).toHaveBeenLastCalledWith({
        left: 245,
        behavior: 'smooth',
      });

      // BUG-R2-1 scroll-up: lower #insights-section exits (isIntersecting: false) while upper
      // #challenges-section stays in intersectingIds -> cleanly reverts to #challenges-section!
      // Also verify catch fallback sets scrollLeft directly when scroller.scrollTo throws.
      scrollerScrollTo.mockImplementationOnce(() => {
        throw new Error('scrollTo unsupported');
      });
      triggerEntries([{ id: 'insights-section', isIntersecting: false }]);
      expect(challengesLink).toHaveAttribute('aria-current', 'location');
      expect(insightsLink).not.toHaveAttribute('aria-current');
      expect(scroller.scrollLeft).toBe(245);

      // Unmount disconnects the IntersectionObserver cleanly
      unmount();
      expect(disconnectMock).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(window, 'IntersectionObserver', {
        value: originalIO,
        writable: true,
        configurable: true,
      });
      Object.defineProperty(window, 'matchMedia', {
        value: originalMatchMedia,
        writable: true,
        configurable: true,
      });
    }
  });

  it('29. ReportView with empty axes omits #insights-section from #report-anchor-nav and does not observe it (GAP-R2-1)', () => {
    const originalIO = window.IntersectionObserver;
    const observedIds: string[] = [];
    const disconnectMock = vi.fn();

    class SpyIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = '';
      readonly thresholds: readonly number[] = [0];

      observe(target: Element): void {
        observedIds.push(target.id);
      }

      unobserve(): void {}

      disconnect(): void {
        disconnectMock();
      }

      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }

    Object.defineProperty(window, 'IntersectionObserver', {
      value: SpyIntersectionObserver,
      writable: true,
      configurable: true,
    });

    try {
      const neutralAnswers = Object.fromEntries(
        questions.map((q) => [q.id, 0 as LikertValue]),
      );
      const scored = scoreAssessment(neutralAnswers, axes, questions);
      const personaMatch = matchPersona(scored.profileVector, personas);
      const report: AssessmentReport = {
        axes: scored.axes,
        profileVector: scored.profileVector,
        personaMatch,
        completedAtIso: '2026-12-26T00:00:00.000Z',
      };

      const { unmount } = render(
        <ReportView
          report={report}
          axes={[]}
          personas={personas}
          isPersonasModalOpen={false}
          onOpenPersonasModal={vi.fn()}
          onClosePersonasModal={vi.fn()}
          onRestartTest={vi.fn()}
        />,
      );

      expect(document.getElementById('insights-section')).toBeNull();

      const nav = document.getElementById('report-anchor-nav')!;
      expect(nav.querySelector('a[href="#insights-section"]')).toBeNull();

      const remainingHrefs = Array.from(nav.querySelectorAll('a')).map((a) =>
        a.getAttribute('href'),
      );
      expect(remainingHrefs).toEqual([
        '#persona-hero',
        '#values-summary',
        '#deep-dive-section',
        '#priorities-section',
        '#challenges-section',
      ]);

      expect(observedIds).not.toContain('insights-section');
      expect(observedIds).toEqual([
        'persona-hero',
        'values-summary',
        'deep-dive-section',
        'priorities-section',
        'challenges-section',
      ]);

      unmount();
      expect(disconnectMock).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(window, 'IntersectionObserver', {
        value: originalIO,
        writable: true,
        configurable: true,
      });
    }
  });
});
