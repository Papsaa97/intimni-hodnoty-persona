import { expect } from '@playwright/test';
import type { ConsoleMessage, Locator, Page, Request, Response } from '@playwright/test';

// ---------------------------------------------------------------------------
// Opaque-Box Czech Domain Specification (ORIGINAL_REQUEST.md §3A-B & PROJECT.md)
// Strictly opaque-box: derived solely from public requirements & DOM contract.
// ---------------------------------------------------------------------------

export const AXIS_IDS = [
  'attraction',
  'drive',
  'dominance',
  'exploration',
  'affection',
] as const;

export type AxisId = (typeof AXIS_IDS)[number];

export type LikertValue = -2 | -1 | 0 | 1 | 2;

export const TOTAL_QUESTIONS = 40;

export const LIKERT_VALUES: readonly LikertValue[] = [-2, -1, 0, 1, 2];

export const LIKERT_LABELS: Record<LikertValue, string> = {
  [-2]: 'Rozhodně nesouhlasím',
  [-1]: 'Spíše nesouhlasím',
  [0]: 'Neutrální',
  [1]: 'Spíše souhlasím',
  [2]: 'Rozhodně souhlasím',
};

export const LIKERT_KEYS: Record<LikertValue, string> = {
  [-2]: '1',
  [-1]: '2',
  [0]: '3',
  [1]: '4',
  [2]: '5',
};

export const AXIS_TITLES_CS: Record<AxisId, string> = {
  attraction: 'Přitažlivost a energie partnera',
  drive: 'Rytmus touhy a vzrušivosti',
  dominance: 'Dynamika vedení a odevzdání',
  exploration: 'Míra objevování a hranic',
  affection: 'Emoční propojení a prožitek',
};

export const AXIS_POLES_CS: Record<AxisId, { left: string; right: string }> = {
  attraction: {
    left: 'Maskulinní energie',
    right: 'Femininní energie',
  },
  drive: {
    left: 'Vysoký drive',
    right: 'Klidný rytmus',
  },
  dominance: {
    left: 'Vedení / Dominance',
    right: 'Odevzdání / Submise',
  },
  exploration: {
    left: 'Experimentální / Objevitelský',
    right: 'Tradiční / Ukotvený',
  },
  affection: {
    left: 'Vztahovost',
    right: 'Požitkářství / Hedonismus',
  },
};

export const CENTER_BANDS_CS: Record<AxisId, string> = {
  attraction: 'Flexibilní / Vyvážená',
  drive: 'Střední / Proměnlivý',
  dominance: 'Flexibilní (Switch)',
  exploration: 'Vyvážený',
  affection: 'Vyvážený',
};

export interface BandSpec {
  min: number;
  max: number;
  label: string;
}

export const AXIS_BANDS_CS: Record<AxisId, readonly BandSpec[]> = {
  attraction: [
    { min: 81, max: 100, label: 'Výrazně maskulinní' },
    { min: 61, max: 80, label: 'Spíše maskulinní' },
    { min: 40, max: 60, label: 'Flexibilní / Vyvážená' },
    { min: 20, max: 39, label: 'Spíše femininní' },
    { min: 0, max: 19, label: 'Výrazně femininní' },
  ],
  drive: [
    { min: 81, max: 100, label: 'Velmi intenzivní' },
    { min: 61, max: 80, label: 'Zvýšený' },
    { min: 40, max: 60, label: 'Střední / Proměnlivý' },
    { min: 20, max: 39, label: 'Pozvolný' },
    { min: 0, max: 19, label: 'Velmi klidný' },
  ],
  dominance: [
    { min: 61, max: 100, label: 'Vůdčí (Dominantní)' },
    { min: 40, max: 60, label: 'Flexibilní (Switch)' },
    { min: 0, max: 39, label: 'Odevzdaný/á (Submisivní)' },
  ],
  exploration: [
    { min: 81, max: 100, label: 'Odvážný objevitel' },
    { min: 61, max: 80, label: 'Hravě zvídavý' },
    { min: 40, max: 60, label: 'Vyvážený' },
    { min: 20, max: 39, label: 'Klasický' },
    { min: 0, max: 19, label: 'Pevně ukotvený' },
  ],
  affection: [
    { min: 81, max: 100, label: 'Výhradně vztahový' },
    { min: 61, max: 80, label: 'Emočně orientovaný' },
    { min: 40, max: 60, label: 'Vyvážený' },
    { min: 20, max: 39, label: 'Otevřený prožitkům' },
    { min: 0, max: 19, label: 'Smyslový hedonista' },
  ],
};

export const FORBIDDEN_DEV_JARGON_RE =
  /\b(React|Vite|Tailwind|Playwright|Vitest|TypeScript|Lorem ipsum|TODO|FIXME|undefined|NaN)\b/i;

export const PRIVACY_KEYWORDS_RE =
  /(lokáln|prohlížeč|soukrom|server|zařízení|neodesíl)/i;

export const DISCLAIMER_KEYWORDS_RE =
  /(sebereflex|edukac|ne-?diagnost|není diagnost|psycholog|lékař|odborn)/i;

export function expectedBandForScore(axisId: AxisId, leftScore: number): string {
  if (!Number.isInteger(leftScore) || leftScore < 0 || leftScore > 100) {
    throw new Error(`Score ${leftScore} must be an integer in [0, 100] for axis "${axisId}"`);
  }
  const bands = AXIS_BANDS_CS[axisId];
  const matched = bands.find((b) => leftScore >= b.min && leftScore <= b.max);
  if (!matched) {
    throw new Error(`No band matched score ${leftScore} for axis "${axisId}"`);
  }
  return matched.label;
}

// ---------------------------------------------------------------------------
// Privacy & Runtime Hygiene Monitor
// ---------------------------------------------------------------------------

export interface RuntimeMonitorSnapshot {
  externalRequests: string[];
  writeMethodRequests: string[];
  failedResponses: string[];
  requestFailures: string[];
  consoleErrors: string[];
  pageErrors: string[];
}

export interface RuntimeMonitorAssertOptions {
  allowOfflineLocalFonts?: boolean;
}

export interface RuntimeMonitor {
  snapshot(): RuntimeMonitorSnapshot;
  assertClean(options?: RuntimeMonitorAssertOptions): void;
  detach(): void;
}

const ALLOWED_LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);
const ALLOWED_NON_HTTP_SCHEMES = ['data:', 'blob:', 'about:'];
const WRITE_HTTP_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const LOCAL_FONT_PATH_RE = /\.(woff2?|ttf|otf)(\?|$)/i;
const CHROMIUM_OFFLINE_RESOURCE_CONSOLE_RE =
  /Failed to load resource:.*ERR_INTERNET_DISCONNECTED/i;

function isOfflineLocalFontFailure(url: string, reason: string): boolean {
  if (!reason.includes('ERR_INTERNET_DISCONNECTED')) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      ALLOWED_LOCAL_HOSTS.has(parsed.hostname) &&
      LOCAL_FONT_PATH_RE.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export function attachPrivacyAndRuntimeMonitor(page: Page): RuntimeMonitor {
  const externalRequests: string[] = [];
  const writeMethodRequests: string[] = [];
  const failedResponses: string[] = [];
  const requestFailures: string[] = [];
  const requestFailureRecords: Array<{ entry: string; isOfflineLocalFont: boolean }> = [];
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  const onRequest = (req: Request): void => {
    const url = req.url();
    const method = req.method().toUpperCase();

    if (WRITE_HTTP_METHODS.has(method)) {
      writeMethodRequests.push(`${method} ${url}`);
    }

    if (ALLOWED_NON_HTTP_SCHEMES.some((scheme) => url.startsWith(scheme))) {
      return;
    }

    try {
      const parsed = new URL(url);
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        ALLOWED_LOCAL_HOSTS.has(parsed.hostname)
      ) {
        return;
      }
      externalRequests.push(`${method} ${url}`);
    } catch {
      externalRequests.push(`${method} ${url}`);
    }
  };

  const onResponse = (res: Response): void => {
    if (res.status() >= 400) {
      failedResponses.push(`${res.status()} ${res.url()}`);
    }
  };

  const onRequestFailed = (req: Request): void => {
    const reason = req.failure()?.errorText ?? 'unknown';
    const entry = `${req.method()} ${req.url()} (${reason})`;
    requestFailures.push(entry);
    requestFailureRecords.push({
      entry,
      isOfflineLocalFont: isOfflineLocalFontFailure(req.url(), reason),
    });
  };

  const onConsole = (msg: ConsoleMessage): void => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  };

  const onPageError = (err: Error): void => {
    pageErrors.push(err.stack ?? err.message);
  };

  page.on('request', onRequest);
  page.on('response', onResponse);
  page.on('requestfailed', onRequestFailed);
  page.on('console', onConsole);
  page.on('pageerror', onPageError);

  return {
    snapshot(): RuntimeMonitorSnapshot {
      return {
        externalRequests: [...externalRequests],
        writeMethodRequests: [...writeMethodRequests],
        failedResponses: [...failedResponses],
        requestFailures: [...requestFailures],
        consoleErrors: [...consoleErrors],
        pageErrors: [...pageErrors],
      };
    },
    assertClean(options?: RuntimeMonitorAssertOptions): void {
      expect(externalRequests, 'External outbound requests detected').toEqual([]);
      expect(writeMethodRequests, 'Unexpected write-method HTTP requests detected').toEqual([]);
      expect(failedResponses, 'HTTP >= 400 responses detected').toEqual([]);

      if (options?.allowOfflineLocalFonts) {
        const nonFontFailures = requestFailureRecords
          .filter((record) => !record.isOfflineLocalFont)
          .map((record) => record.entry);
        const offlineLocalFontCount = requestFailureRecords.length - nonFontFailures.length;

        expect(nonFontFailures, 'Failed non-font network requests detected').toEqual([]);

        const unexpectedConsoleErrors =
          offlineLocalFontCount > 0 && nonFontFailures.length === 0
            ? consoleErrors.filter((text) => !CHROMIUM_OFFLINE_RESOURCE_CONSOLE_RE.test(text))
            : consoleErrors;
        expect(unexpectedConsoleErrors, 'Browser console errors detected').toEqual([]);
      } else {
        expect(requestFailures, 'Failed network requests detected').toEqual([]);
        expect(consoleErrors, 'Browser console errors detected').toEqual([]);
      }

      expect(pageErrors, 'Uncaught page errors detected').toEqual([]);
    },
    detach(): void {
      page.off('request', onRequest);
      page.off('response', onResponse);
      page.off('requestfailed', onRequestFailed);
      page.off('console', onConsole);
      page.off('pageerror', onPageError);
    },
  };
}

// ---------------------------------------------------------------------------
// Print Spy & Storage-Blocked Environment Injectors
// ---------------------------------------------------------------------------

interface PrintSpyWindow extends Window {
  __e2ePrintCalls?: number;
}

export async function installPrintSpy(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const win = window as unknown as { __e2ePrintCalls?: number; print: () => void };
    win.__e2ePrintCalls = 0;
    win.print = () => {
      win.__e2ePrintCalls = (win.__e2ePrintCalls ?? 0) + 1;
    };
  });
}

export async function getPrintCallCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const win = window as unknown as PrintSpyWindow;
    return win.__e2ePrintCalls ?? 0;
  });
}

export async function installStorageBlockedEnv(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const blockedGetter = (): never => {
      throw new DOMException('Storage is disabled in private mode', 'SecurityError');
    };
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get: blockedGetter,
    });
    Object.defineProperty(window, 'sessionStorage', {
      configurable: true,
      get: blockedGetter,
    });
  });
}

// ---------------------------------------------------------------------------
// Layout & Overflow Checks (Guards Against html { overflow-x: clip })
// ---------------------------------------------------------------------------

const KEY_LAYOUT_SELECTORS = [
  '#landing-view',
  '#start-test-btn',
  '#landing-privacy-notice',
  '#landing-disclaimer',
  '[data-axis-preview]',
  '#quiz-view',
  '#question-counter',
  '#question-text',
  '[data-likert-value]',
  '#prev-question-btn',
  '#next-question-btn',
  '#report-view',
  '#persona-hero',
  '#persona-name',
  '#axis-result-attraction',
  '#axis-result-drive',
  '#axis-result-dominance',
  '#axis-result-exploration',
  '#axis-result-affection',
  '#priorities-section',
  '#challenges-section',
  '#print-report-btn',
  '#show-personas-btn',
  '#restart-test-btn',
  '#report-disclaimer',
  '#personas-catalog-modal',
  '#close-personas-modal-btn',
] as const;

export async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const expectedViewportWidth = page.viewportSize()?.width ?? null;
  const result = await page.evaluate(
    ({
      selectors,
      expectedWidth,
    }: {
      selectors: readonly string[];
      expectedWidth: number | null;
    }) => {
      const visualWidth = window.visualViewport
        ? Math.round(window.visualViewport.width)
        : Number.POSITIVE_INFINITY;
      const targetWidth = Math.min(
        expectedWidth ?? Number.POSITIVE_INFINITY,
        document.documentElement.clientWidth,
        visualWidth,
      );
      const innerWidth = window.innerWidth;
      const docScrollWidth = document.documentElement.scrollWidth;
      const bodyScrollWidth = document.body.scrollWidth;
      const clippedViolations: string[] = [];

      for (const sel of selectors) {
        const elements = document.querySelectorAll<HTMLElement>(sel);
        for (const el of elements) {
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') {
            continue;
          }
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 && rect.height === 0) {
            continue;
          }
          if (rect.right > targetWidth + 1 || rect.left < -1) {
            clippedViolations.push(
              `${sel} [left=${Math.round(rect.left)}, right=${Math.round(rect.right)}, targetWidth=${targetWidth}]`,
            );
          }
        }
      }

      return {
        targetWidth,
        innerWidth,
        docScrollWidth,
        bodyScrollWidth,
        clippedViolations,
      };
    },
    { selectors: KEY_LAYOUT_SELECTORS, expectedWidth: expectedViewportWidth },
  );

  expect(
    Number.isFinite(result.targetWidth) && result.targetWidth > 0,
    `Expected finite positive target viewport width, received ${result.targetWidth}`,
  ).toBe(true);
  expect(
    result.innerWidth,
    `window.innerWidth (${result.innerWidth}) exceeds target viewport width (${result.targetWidth})`,
  ).toBeLessThanOrEqual(result.targetWidth + 1);
  expect(
    result.docScrollWidth,
    `documentElement.scrollWidth (${result.docScrollWidth}) exceeds target viewport width (${result.targetWidth})`,
  ).toBeLessThanOrEqual(result.targetWidth + 1);
  expect(
    result.bodyScrollWidth,
    `body.scrollWidth (${result.bodyScrollWidth}) exceeds target viewport width (${result.targetWidth})`,
  ).toBeLessThanOrEqual(result.targetWidth + 1);
  expect(
    result.clippedViolations,
    `Visible UI elements overflow target viewport width (${result.targetWidth}px)`,
  ).toEqual([]);
}

/**
 * Waits two browser animation frames to synchronize state cleanly without fixed sleeps.
 */
export async function waitTwoAnimationFrames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      }),
  );
}

// ---------------------------------------------------------------------------
// Deterministic Quiz Navigation Helpers (Web-First Assertions Only)
// ---------------------------------------------------------------------------

export function questionCounterPattern(questionNumber: number): RegExp {
  return new RegExp(`Otázka\\s+${questionNumber}\\s+z\\s+${TOTAL_QUESTIONS}`);
}

export async function gotoLanding(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('#landing-view')).toBeVisible();
}

export async function startQuiz(page: Page): Promise<void> {
  await expect(page.locator('#landing-view')).toBeVisible();
  const startBtn = page.locator('#start-test-btn');
  await expect(startBtn).toBeVisible();
  await expect(startBtn).toBeEnabled();
  await startBtn.click();
  await expect(page.locator('#quiz-view')).toBeVisible();
  await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(1));
}

export async function answerCurrentQuestion(
  page: Page,
  currentNum: number,
  value: LikertValue,
  input: 'click' | 'keyboard' = 'click',
): Promise<void> {
  const counter = page.locator('#question-counter');
  await expect(counter).toContainText(questionCounterPattern(currentNum));

  if (input === 'keyboard') {
    await page.keyboard.press(LIKERT_KEYS[value]);
  } else {
    const button = page.locator(`[data-likert-value="${value}"]`);
    await expect(button).toBeVisible();
    await button.click();
  }

  if (currentNum < TOTAL_QUESTIONS) {
    await expect(counter).toContainText(questionCounterPattern(currentNum + 1));
  } else {
    await expect(page.locator('#report-view')).toBeVisible();
  }
}

export async function goBackQuestion(
  page: Page,
  expectedPrevNum: number,
  input: 'click' | 'keyboard' = 'click',
): Promise<void> {
  if (input === 'keyboard') {
    await page.keyboard.press('ArrowLeft');
  } else {
    const prevBtn = page.locator('#prev-question-btn');
    await expect(prevBtn).toBeVisible();
    await expect(prevBtn).toBeEnabled();
    await prevBtn.click();
  }
  await expect(page.locator('#question-counter')).toContainText(
    questionCounterPattern(expectedPrevNum),
  );
}

export async function goForwardQuestion(
  page: Page,
  expectedNextNum: number,
  input: 'click' | 'keyboard' = 'click',
): Promise<void> {
  if (input === 'keyboard') {
    await page.keyboard.press('ArrowRight');
  } else {
    const nextBtn = page.locator('#next-question-btn');
    await expect(nextBtn).toBeVisible();
    await expect(nextBtn).toBeEnabled();
    await nextBtn.click();
  }
  await expect(page.locator('#question-counter')).toContainText(
    questionCounterPattern(expectedNextNum),
  );
}

export async function completeQuizUpTo(
  page: Page,
  answers: readonly LikertValue[],
  stopAtQuestion: number,
  mode: 'click' | 'keyboard' | 'mixed' = 'click',
): Promise<void> {
  if (answers.length !== TOTAL_QUESTIONS) {
    throw new Error(`Expected ${TOTAL_QUESTIONS} answers, received ${answers.length}`);
  }
  if (stopAtQuestion < 1 || stopAtQuestion > TOTAL_QUESTIONS) {
    throw new Error(`stopAtQuestion must be in [1, ${TOTAL_QUESTIONS}], got ${stopAtQuestion}`);
  }

  for (let q = 1; q < stopAtQuestion; q += 1) {
    const input: 'click' | 'keyboard' =
      mode === 'mixed' ? (q % 2 === 0 ? 'keyboard' : 'click') : mode;
    await answerCurrentQuestion(page, q, answers[q - 1], input);
  }
  await expect(page.locator('#question-counter')).toContainText(
    questionCounterPattern(stopAtQuestion),
  );
}

export async function completeQuiz(
  page: Page,
  answers: readonly LikertValue[],
  mode: 'click' | 'keyboard' | 'mixed' = 'click',
): Promise<ReportSnapshot> {
  if (answers.length !== TOTAL_QUESTIONS) {
    throw new Error(`Expected ${TOTAL_QUESTIONS} answers, received ${answers.length}`);
  }

  for (let q = 1; q <= TOTAL_QUESTIONS; q += 1) {
    const input: 'click' | 'keyboard' =
      mode === 'mixed' ? (q % 2 === 0 ? 'keyboard' : 'click') : mode;
    await answerCurrentQuestion(page, q, answers[q - 1], input);
  }

  await expect(page.locator('#report-view')).toBeVisible();
  return readReportResults(page);
}

export async function restartFromReport(page: Page): Promise<'landing' | 'quiz'> {
  const restartBtn = page.locator('#restart-test-btn');
  await expect(restartBtn).toBeVisible();
  await expect(restartBtn).toBeEnabled();
  await restartBtn.click();

  await expect(page.locator('#report-view')).toBeHidden();
  await expect(page.locator('#landing-view, #quiz-view').first()).toBeVisible();

  if (await page.locator('#landing-view').isVisible()) {
    return 'landing';
  }
  await expect(page.locator('#quiz-view')).toBeVisible();
  await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(1));
  return 'quiz';
}

export async function restartToQuestionOne(page: Page): Promise<void> {
  const destination = await restartFromReport(page);
  if (destination === 'landing') {
    await startQuiz(page);
  }
}

// ---------------------------------------------------------------------------
// Resilient Report Parsers & Invariant Assertions
// ---------------------------------------------------------------------------

export interface AxisReportSnapshot {
  axisId: AxisId;
  leftScore: number;
  rightScore: number;
  bandLabel: string;
  cardText: string;
}

export interface ReportSnapshot {
  personaName: string;
  personaSubtitle: string;
  matchPercent: number;
  heroText: string;
  axes: Record<AxisId, AxisReportSnapshot>;
  profileVector: Record<AxisId, number>;
}

export function parsePercent(raw: string): number {
  const normalized = raw.replace(/\u00A0/g, ' ').trim();
  const match = normalized.match(/^(\d{1,3})\s*%$/);
  if (!match) {
    throw new Error(`Expected strict percentage string like "50 %", received "${raw}"`);
  }
  const value = Number.parseInt(match[1], 10);
  if (!Number.isInteger(value) || value < 0 || value > 100) {
    throw new Error(`Percentage value out of [0, 100] bounds: ${value}`);
  }
  return value;
}

export function parseEmbeddedPercent(raw: string): number {
  const normalized = raw.replace(/\u00A0|\u202F/g, ' ').trim();
  const match = normalized.match(/([+\-\u2212]?\d+(?:[.,]\d+)?)\s*%/);
  if (!match) {
    throw new Error(`Could not find percentage in "${raw}"`);
  }
  const token = match[1];
  if (!/^\d{1,3}$/.test(token)) {
    throw new Error(`Invalid non-integer or signed percentage "${token}%" in "${raw}"`);
  }
  const value = Number.parseInt(token, 10);
  if (!Number.isInteger(value) || value < 0 || value > 100) {
    throw new Error(`Embedded percentage out of [0, 100] bounds: ${value}`);
  }
  return value;
}

async function readAxisPercentElement(
  el: Locator,
  attrName: 'data-left-percent' | 'data-right-percent',
): Promise<number> {
  await expect(el).toBeVisible();
  const visibleText = (await el.innerText()).replace(/\u00A0|\u202F/g, ' ').trim();
  const attrVal = await el.getAttribute(attrName);

  if (attrVal !== null && /^\d{1,3}$/.test(attrVal.trim())) {
    const parsedAttr = Number.parseInt(attrVal.trim(), 10);
    expect(parsedAttr).toBeGreaterThanOrEqual(0);
    expect(parsedAttr).toBeLessThanOrEqual(100);
    expect(
      parseEmbeddedPercent(visibleText),
      `Visible text "${visibleText}" should reflect ${attrName}="${parsedAttr}"`,
    ).toBe(parsedAttr);
    return parsedAttr;
  }

  return parseEmbeddedPercent(visibleText);
}

export async function readReportResults(page: Page): Promise<ReportSnapshot> {
  await expect(page.locator('#report-view')).toBeVisible();
  await expect(page.locator('#persona-hero')).toBeVisible();

  const personaName = (await page.locator('#persona-name').innerText()).trim();
  const personaSubtitle = (await page.locator('#persona-subtitle').innerText()).trim();
  const matchBadgeText = (await page.locator('#persona-match-badge').innerText()).trim();
  const matchPercent = parseEmbeddedPercent(matchBadgeText);
  const heroText = (await page.locator('#persona-hero').innerText()).trim();

  const axesPartial = {} as Record<AxisId, AxisReportSnapshot>;
  const vectorPartial = {} as Record<AxisId, number>;

  for (const axisId of AXIS_IDS) {
    const card = page.locator(`#axis-result-${axisId}`);
    await expect(card).toBeVisible();

    const leftScore = await readAxisPercentElement(
      card.locator('[data-left-percent]'),
      'data-left-percent',
    );
    const rightScore = await readAxisPercentElement(
      card.locator('[data-right-percent]'),
      'data-right-percent',
    );
    const bandEl = card.locator('[data-band-label]');
    await expect(bandEl).toBeVisible();
    const bandLabel = (await bandEl.innerText()).replace(/\s+/g, ' ').trim();
    const cardText = (await card.innerText()).replace(/\s+/g, ' ').trim();

    axesPartial[axisId] = {
      axisId,
      leftScore,
      rightScore,
      bandLabel,
      cardText,
    };
    vectorPartial[axisId] = leftScore;
  }

  return {
    personaName,
    personaSubtitle,
    matchPercent,
    heroText,
    axes: axesPartial,
    profileVector: vectorPartial,
  };
}

export function assertReportInvariants(report: ReportSnapshot): void {
  expect(report.personaName.length, 'Persona name must be non-empty').toBeGreaterThan(0);
  expect(report.personaSubtitle.length, 'Persona subtitle must be non-empty').toBeGreaterThan(0);
  expect(Number.isInteger(report.matchPercent)).toBe(true);
  expect(report.matchPercent).toBeGreaterThanOrEqual(0);
  expect(report.matchPercent).toBeLessThanOrEqual(100);

  for (const axisId of AXIS_IDS) {
    const axis = report.axes[axisId];
    expect(Number.isInteger(axis.leftScore), `${axisId} leftScore integer`).toBe(true);
    expect(Number.isInteger(axis.rightScore), `${axisId} rightScore integer`).toBe(true);
    expect(axis.leftScore).toBeGreaterThanOrEqual(0);
    expect(axis.leftScore).toBeLessThanOrEqual(100);
    expect(axis.rightScore).toBeGreaterThanOrEqual(0);
    expect(axis.rightScore).toBeLessThanOrEqual(100);
    expect(
      axis.leftScore + axis.rightScore,
      `${axisId} complement invariant L + R === 100`,
    ).toBe(100);
    expect(
      axis.bandLabel,
      `${axisId} band label must match exact Czech interval for L=${axis.leftScore}`,
    ).toBe(expectedBandForScore(axisId, axis.leftScore));
  }
}

export function assertCenter50Report(report: ReportSnapshot): void {
  assertReportInvariants(report);
  for (const axisId of AXIS_IDS) {
    expect(report.axes[axisId].leftScore, `${axisId} leftScore`).toBe(50);
    expect(report.axes[axisId].rightScore, `${axisId} rightScore`).toBe(50);
    expect(report.axes[axisId].bandLabel, `${axisId} center band`).toBe(
      CENTER_BANDS_CS[axisId],
    );
  }
}

export async function readSectionItems(section: Locator): Promise<string[]> {
  await expect(section).toBeVisible();
  return section.evaluate((root) => {
    const extractTexts = (els: Element[]): string[] =>
      els
        .map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim())
        .filter((t) => t.length > 0);

    const listItems = Array.from(root.querySelectorAll('li'));
    if (listItems.length > 0) {
      return extractTexts(listItems);
    }

    const articles = Array.from(root.querySelectorAll('article'));
    if (articles.length > 0) {
      return extractTexts(articles);
    }

    const dts = Array.from(root.querySelectorAll('dt'));
    if (dts.length > 0) {
      return extractTexts(dts);
    }

    const containers = Array.from(root.children).filter(
      (el) =>
        !/^(H[1-6]|HEADER)$/.test(el.tagName) &&
        !el.querySelector('h1, h2, h3, h4, h5, h6') &&
        el.children.length >= 2,
    );
    if (containers.length > 0) {
      return extractTexts(Array.from(containers[0].children));
    }

    const cardGrids = Array.from(root.children).filter(
      (el) =>
        !/^(H[1-6]|HEADER)$/.test(el.tagName) &&
        el.children.length >= 2 &&
        !Array.from(el.children).some((child) => /^H[1-6]$/.test(child.tagName)),
    );
    if (cardGrids.length > 0) {
      return extractTexts(Array.from(cardGrids[0].children));
    }

    return extractTexts(
      Array.from(root.children).filter((el) => !/^(H[1-6]|HEADER)$/.test(el.tagName)),
    );
  });
}

// ---------------------------------------------------------------------------
// Opaque-Box Mathematical Pattern Generators (40-Item Answer Vectors)
// ---------------------------------------------------------------------------

export function uniformAnswers(value: LikertValue): LikertValue[] {
  return Array.from({ length: TOTAL_QUESTIONS }, () => value);
}

export function singlePerturbationAnswers(
  index0Based: number,
  value: LikertValue,
  base: LikertValue = 0,
): LikertValue[] {
  if (!Number.isInteger(index0Based) || index0Based < 0 || index0Based >= TOTAL_QUESTIONS) {
    throw new Error(
      `index0Based must be an integer in [0, ${TOTAL_QUESTIONS - 1}], got ${index0Based}`,
    );
  }
  const answers = uniformAnswers(base);
  answers[index0Based] = value;
  return answers;
}

export function prefixSplitAnswers(
  prefixCount: number,
  firstValue: LikertValue,
  restValue: LikertValue,
): LikertValue[] {
  return Array.from({ length: TOTAL_QUESTIONS }, (_, idx) =>
    idx < prefixCount ? firstValue : restValue,
  );
}

export function negateAnswers(answers: readonly LikertValue[]): LikertValue[] {
  return answers.map((v) => (v === 0 ? 0 : ((-v) as LikertValue)));
}

export function seededAnswers(seed: number): LikertValue[] {
  let state = seed >>> 0;
  const nextRand = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return Array.from({ length: TOTAL_QUESTIONS }, () => {
    const idx = Math.floor(nextRand() * LIKERT_VALUES.length);
    return LIKERT_VALUES[idx];
  });
}
