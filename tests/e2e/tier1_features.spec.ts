import { expect, test } from '@playwright/test';
import {
  AXIS_IDS,
  AXIS_POLES_CS,
  AXIS_TITLES_CS,
  DISCLAIMER_KEYWORDS_RE,
  FORBIDDEN_DEV_JARGON_RE,
  LIKERT_KEYS,
  LIKERT_LABELS,
  LIKERT_VALUES,
  PRIVACY_KEYWORDS_RE,
  TOTAL_QUESTIONS,
  answerCurrentQuestion,
  assertReportInvariants,
  attachPrivacyAndRuntimeMonitor,
  completeQuiz,
  expectedBandForScore,
  getPrintCallCount,
  goBackQuestion,
  gotoLanding,
  installPrintSpy,
  prefixSplitAnswers,
  questionCounterPattern,
  readSectionItems,
  restartFromReport,
  seededAnswers,
  startQuiz,
  uniformAnswers,
} from './helpers';

test.describe('Tier 1 — Isolated Feature & Happy-Path Verification', () => {
  test('T1-01: document declares lang="cs" and non-empty Czech title', async ({ page }) => {
    await gotoLanding(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
    const title = (await page.title()).trim();
    expect(title.length).toBeGreaterThan(5);
    expect(title).not.toMatch(FORBIDDEN_DEV_JARGON_RE);
  });

  test('T1-02: landing screen renders #landing-view with semantic <main> and single visible <h1>', async ({
    page,
  }) => {
    await gotoLanding(page);
    await expect(page.locator('#landing-view')).toBeVisible();
    await expect(page.locator('#quiz-view')).toHaveCount(0);
    await expect(page.locator('#report-view')).toHaveCount(0);

    const mainCount = await page.locator('main').count();
    expect(mainCount).toBeGreaterThanOrEqual(1);
    await expect(page.locator('main').first()).toBeVisible();

    const visibleH1s = page.locator('h1:visible');
    await expect(visibleH1s).toHaveCount(1);
    const h1Text = (await visibleH1s.first().innerText()).trim();
    expect(h1Text.length).toBeGreaterThan(3);
  });

  test('T1-03: landing screen displays estimated duration (cca 5 minut)', async ({ page }) => {
    await gotoLanding(page);
    await expect(page.locator('#landing-view')).toContainText(/cca\s*5\s*minut|5\s*minut/i);
  });

  test('T1-04: landing screen displays #landing-privacy-notice confirming 100% local processing', async ({
    page,
  }) => {
    await gotoLanding(page);
    const notice = page.locator('#landing-privacy-notice');
    await expect(notice).toBeVisible();
    const text = (await notice.innerText()).trim();
    expect(text.length).toBeGreaterThan(15);
    expect(text).toMatch(PRIVACY_KEYWORDS_RE);
  });

  test('T1-05: landing screen displays mandatory non-diagnostic #landing-disclaimer', async ({
    page,
  }) => {
    await gotoLanding(page);
    const disclaimer = page.locator('#landing-disclaimer');
    await expect(disclaimer).toBeVisible();
    const text = (await disclaimer.innerText()).trim();
    expect(text.length).toBeGreaterThan(20);
    expect(text).toMatch(DISCLAIMER_KEYWORDS_RE);
  });

  test('T1-06: landing screen renders all 5 axis preview cards [data-axis-preview="<axisId>"]', async ({
    page,
  }) => {
    await gotoLanding(page);
    const allPreviews = page.locator('[data-axis-preview]');
    await expect(allPreviews).toHaveCount(AXIS_IDS.length);

    for (const axisId of AXIS_IDS) {
      await expect(page.locator(`[data-axis-preview="${axisId}"]`)).toBeVisible();
    }
  });

  test('T1-07: all 5 landing axis preview cards display an SVG icon and distinct non-empty Czech copy', async ({
    page,
  }) => {
    await gotoLanding(page);
    const seenTexts = new Set<string>();

    for (const axisId of AXIS_IDS) {
      const card = page.locator(`[data-axis-preview="${axisId}"]`);
      await expect(card).toBeVisible();
      await expect(card.locator('svg').first()).toBeVisible();

      const text = (await card.innerText()).replace(/\s+/g, ' ').trim();
      expect(text.length, `Axis preview "${axisId}" must contain descriptive Czech text`).toBeGreaterThan(4);
      expect(text).not.toMatch(FORBIDDEN_DEV_JARGON_RE);
      seenTexts.add(text);
    }

    expect(seenTexts.size).toBe(AXIS_IDS.length);
  });

  test('T1-08: #start-test-btn is visible, enabled, and labeled "Spustit test"', async ({
    page,
  }) => {
    await gotoLanding(page);
    const startBtn = page.locator('#start-test-btn');
    await expect(startBtn).toBeVisible();
    await expect(startBtn).toBeEnabled();
    await expect(startBtn).toContainText(/Spustit test/i);
  });

  test('T1-09: clicking #start-test-btn transitions cleanly to #quiz-view at Otázka 1 z 40', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);
    await expect(page.locator('#landing-view')).toBeHidden();
    await expect(page.locator('#quiz-view')).toBeVisible();
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(1));
  });

  test('T1-10: initial quiz screen renders Otázka 1 z 40 and complete Czech statement ending with a period', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(1));

    const statementEl = page.locator('#question-text');
    await expect(statementEl).toBeVisible();
    const statement = (await statementEl.innerText()).replace(/\s+/g, ' ').trim();
    expect(statement.length).toBeGreaterThan(10);
    expect(statement.endsWith('.')).toBe(true);
    expect(statement).not.toContain('/');
  });

  test('T1-11: [role="progressbar"] exposes valid ARIA attributes that increase monotonically', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    const bar = page.locator('[role="progressbar"]');
    await expect(bar).toBeVisible();

    const readProgress = async (): Promise<{
      min: number | null;
      max: number | null;
      now: number | null;
    }> => {
      const parseAttr = async (name: string): Promise<number | null> => {
        const raw = await bar.getAttribute(name);
        if (raw === null || raw.trim() === '') return null;
        const num = Number(raw);
        return Number.isFinite(num) ? num : null;
      };
      return {
        min: await parseAttr('aria-valuemin'),
        max: await parseAttr('aria-valuemax'),
        now: await parseAttr('aria-valuenow'),
      };
    };

    const p1 = await readProgress();
    expect(p1.min, 'progressbar must expose finite numeric aria-valuemin').not.toBeNull();
    expect(p1.max, 'progressbar must expose finite numeric aria-valuemax').not.toBeNull();
    expect(p1.now, 'progressbar must expose finite numeric aria-valuenow on Q1').not.toBeNull();
    expect(p1.max!).toBeGreaterThan(p1.min!);
    expect(p1.now!).toBeGreaterThanOrEqual(p1.min!);
    expect(p1.now!).toBeLessThanOrEqual(p1.max!);

    await answerCurrentQuestion(page, 1, 0, 'click');
    await answerCurrentQuestion(page, 2, 1, 'click');
    await answerCurrentQuestion(page, 3, -1, 'click');
    await answerCurrentQuestion(page, 4, 2, 'click');
    const p5 = await readProgress();
    expect(p5.min, 'progressbar must expose finite numeric aria-valuemin on Q5').not.toBeNull();
    expect(p5.max, 'progressbar must expose finite numeric aria-valuemax on Q5').not.toBeNull();
    expect(p5.now, 'progressbar must expose finite numeric aria-valuenow on Q5').not.toBeNull();
    expect(p5.now!).toBeGreaterThanOrEqual(p5.min!);
    expect(p5.now!).toBeLessThanOrEqual(p5.max!);

    await answerCurrentQuestion(page, 5, -2, 'click');
    await answerCurrentQuestion(page, 6, 0, 'click');
    await answerCurrentQuestion(page, 7, 1, 'click');
    await answerCurrentQuestion(page, 8, -1, 'click');
    await answerCurrentQuestion(page, 9, 2, 'click');
    const p10 = await readProgress();
    expect(p10.min, 'progressbar must expose finite numeric aria-valuemin on Q10').not.toBeNull();
    expect(p10.max, 'progressbar must expose finite numeric aria-valuemax on Q10').not.toBeNull();
    expect(p10.now, 'progressbar must expose finite numeric aria-valuenow on Q10').not.toBeNull();
    expect(p10.now!).toBeGreaterThanOrEqual(p10.min!);
    expect(p10.now!).toBeLessThanOrEqual(p10.max!);

    expect(p5.now!).toBeGreaterThan(p1.now!);
    expect(p10.now!).toBeGreaterThan(p5.now!);
  });

  test('T1-12: all 5 Likert buttons (-2..+2) appear in order with exact Czech labels', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    const buttons = page.locator('[data-likert-value]');
    await expect(buttons).toHaveCount(LIKERT_VALUES.length);

    for (let i = 0; i < LIKERT_VALUES.length; i += 1) {
      const expectedValue = LIKERT_VALUES[i];
      const nthButton = buttons.nth(i);
      await expect(nthButton).toBeVisible();
      await expect(nthButton).toBeEnabled();
      await expect(nthButton).toHaveAttribute('data-likert-value', String(expectedValue));
      await expect(nthButton).toContainText(LIKERT_LABELS[expectedValue]);
    }
  });

  test('T1-13: clicking a Likert option smoothly auto-advances Q1 -> Q2 with a new statement', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    const q1Text = (await page.locator('#question-text').innerText()).trim();
    await answerCurrentQuestion(page, 1, 1, 'click');
    const q2Text = (await page.locator('#question-text').innerText()).trim();

    expect(q2Text.length).toBeGreaterThan(5);
    expect(q2Text).not.toBe(q1Text);
  });

  test('T1-14: every Likert option (-2, -1, 0, +1, +2) is clickable and advances cleanly (Q1 -> Q6)', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    for (let i = 0; i < LIKERT_VALUES.length; i += 1) {
      await answerCurrentQuestion(page, i + 1, LIKERT_VALUES[i], 'click');
    }

    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(6));
  });

  test('T1-15: #prev-question-btn ("Zpět") works on Q2 and returns to Q1 with original Q1 text', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    const q1Text = (await page.locator('#question-text').innerText()).trim();
    await answerCurrentQuestion(page, 1, 2, 'click');

    const prevBtn = page.locator('#prev-question-btn');
    await expect(prevBtn).toBeVisible();
    await expect(prevBtn).toBeEnabled();
    await expect(prevBtn).toContainText(/Zpět/i);

    await goBackQuestion(page, 1, 'click');
    await expect(page.locator('#question-text')).toHaveText(q1Text);
  });

  test('T1-16: returning via Back preserves prior answer and enables advancing forward again', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    await answerCurrentQuestion(page, 1, 2, 'click');
    const q2Text = (await page.locator('#question-text').innerText()).trim();
    await goBackQuestion(page, 1, 'click');

    // Either #next-question-btn is visible and enabled, or ArrowRight advances cleanly
    const nextBtn = page.locator('#next-question-btn');
    if (await nextBtn.isVisible()) {
      await expect(nextBtn).toBeEnabled();
      await nextBtn.click();
    } else {
      await page.keyboard.press('ArrowRight');
    }

    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(2));
    await expect(page.locator('#question-text')).toHaveText(q2Text);
  });

  test('T1-17: all 40 displayed statements are unique, non-empty, <= 20 words, end with ".", and have no slashes', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const seen = new Set<string>();
    for (let q = 1; q <= TOTAL_QUESTIONS; q += 1) {
      await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(q));
      const text = (await page.locator('#question-text').innerText()).replace(/\s+/g, ' ').trim();
      const words = text.split(/\s+/).filter(Boolean);

      expect(text.length, `Q${q} must be non-empty`).toBeGreaterThan(5);
      expect(words.length, `Q${q} ("${text}") must have <= 20 words`).toBeLessThanOrEqual(20);
      expect(words.length, `Q${q} must have at least 3 words`).toBeGreaterThanOrEqual(3);
      expect(text.endsWith('.'), `Q${q} ("${text}") must end with a period`).toBe(true);
      expect(text, `Q${q} ("${text}") must not contain slashes`).not.toContain('/');
      expect(text, `Q${q} must not contain dev jargon`).not.toMatch(FORBIDDEN_DEV_JARGON_RE);
      expect(seen.has(text), `Duplicate statement detected at Q${q}: "${text}"`).toBe(false);
      seen.add(text);

      await answerCurrentQuestion(page, q, 0, 'click');
    }

    expect(seen.size).toBe(TOTAL_QUESTIONS);
    await expect(page.locator('#report-view')).toBeVisible();
  });

  test('T1-18: answering Q40 transitions cleanly from #quiz-view to #report-view', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, uniformAnswers(0), 'click');
    await expect(page.locator('#quiz-view')).toBeHidden();
    await expect(page.locator('#report-view')).toBeVisible();
    assertReportInvariants(report);
  });

  test('T1-19: keyboard keys 1-5 map to Likert options -2..+2 and auto-advance Q1 -> Q6', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    for (let i = 0; i < LIKERT_VALUES.length; i += 1) {
      const value = LIKERT_VALUES[i];
      await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(i + 1));
      await page.keyboard.press(LIKERT_KEYS[value]);
      await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(i + 2));
    }
  });

  test('T1-20: keyboard ArrowLeft on Q2 navigates back to Q1', async ({ page }) => {
    await gotoLanding(page);
    await startQuiz(page);

    const q1Text = (await page.locator('#question-text').innerText()).trim();
    await answerCurrentQuestion(page, 1, -1, 'keyboard');
    await goBackQuestion(page, 1, 'keyboard');

    await expect(page.locator('#question-text')).toHaveText(q1Text);
  });

  test('T1-21: keyboard ArrowRight on already-answered Q1 advances forward to Q2', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    await answerCurrentQuestion(page, 1, 1, 'keyboard');
    const q2Text = (await page.locator('#question-text').innerText()).trim();
    await goBackQuestion(page, 1, 'keyboard');
    await page.keyboard.press('ArrowRight');

    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(2));
    await expect(page.locator('#question-text')).toHaveText(q2Text);
  });

  test('T1-22: full 40-question quiz is completable 100% via keyboard (1-5) to #report-view', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, seededAnswers(42), 'keyboard');
    await expect(page.locator('#report-view')).toBeVisible();
    assertReportInvariants(report);
  });

  test('T1-23: #persona-hero displays non-empty name, subtitle, match badge (0-100%), and descriptive copy', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, seededAnswers(7), 'click');
    await expect(page.locator('#persona-hero')).toBeVisible();
    await expect(page.locator('#persona-name')).toBeVisible();
    await expect(page.locator('#persona-subtitle')).toBeVisible();
    await expect(page.locator('#persona-match-badge')).toBeVisible();

    expect(report.personaName.length).toBeGreaterThan(2);
    expect(report.personaSubtitle.length).toBeGreaterThan(4);
    expect(report.matchPercent).toBeGreaterThanOrEqual(0);
    expect(report.matchPercent).toBeLessThanOrEqual(100);
    expect(report.heroText.length).toBeGreaterThan(
      report.personaName.length + report.personaSubtitle.length + 25,
    );
  });

  test('T1-24: all 5 axis result cards (#axis-result-*) render visibly with exact Czech axis titles', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'click');
    for (const axisId of AXIS_IDS) {
      const card = page.locator(`#axis-result-${axisId}`);
      await expect(card).toBeVisible();
      expect(report.axes[axisId].cardText).toContain(AXIS_TITLES_CS[axisId]);
    }
  });

  test('T1-25: each axis displays [data-left-percent] and [data-right-percent] integers summing to 100', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'click');
    assertReportInvariants(report);
    for (const axisId of AXIS_IDS) {
      const { leftScore, rightScore } = report.axes[axisId];
      expect(leftScore + rightScore).toBe(100);
    }
  });

  test('T1-26: each axis displays exact Czech [data-band-label] matching its L score plus contextual commentary', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, seededAnswers(19), 'click');
    for (const axisId of AXIS_IDS) {
      const axis = report.axes[axisId];
      expect(axis.bandLabel).toBe(expectedBandForScore(axisId, axis.leftScore));

      // Verify contextual comment prose exists beyond title, poles, band, and percentages
      const structuralLen =
        AXIS_TITLES_CS[axisId].length +
        AXIS_POLES_CS[axisId].left.length +
        AXIS_POLES_CS[axisId].right.length +
        axis.bandLabel.length;
      expect(
        axis.cardText.length,
        `Axis "${axisId}" card should include contextual Czech commentary`,
      ).toBeGreaterThan(structuralLen + 20);
    }
  });

  test('T1-27: each axis result card displays both exact Czech pole names alongside its bipolar bar', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, uniformAnswers(0), 'click');
    for (const axisId of AXIS_IDS) {
      const cardText = report.axes[axisId].cardText;
      expect(cardText, `${axisId} missing left pole`).toContain(AXIS_POLES_CS[axisId].left);
      expect(cardText, `${axisId} missing right pole`).toContain(AXIS_POLES_CS[axisId].right);
    }
  });

  test('T1-28: #priorities-section renders 3-4 non-empty Czech intimacy priority items', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, seededAnswers(23), 'click');

    const section = page.locator('#priorities-section');
    await expect(section).toBeVisible();
    await expect(section).toContainText(/priorit/i);

    const items = await readSectionItems(section);
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(items.length).toBeLessThanOrEqual(4);
    for (const item of items) {
      expect(item.length).toBeGreaterThan(8);
    }
  });

  test('T1-29: #challenges-section renders 2-3 Challenge -> Practical Tip pairs', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, seededAnswers(29), 'click');

    const section = page.locator('#challenges-section');
    await expect(section).toBeVisible();
    await expect(section).toContainText(/výzv/i);

    const items = await readSectionItems(section);
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(items.length).toBeLessThanOrEqual(3);
    for (const item of items) {
      expect(item.length).toBeGreaterThan(15);
    }
  });

  test('T1-30: #report-disclaimer is visible in report footer with non-diagnostic Czech statement', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'click');

    const disclaimer = page.locator('#report-disclaimer');
    await expect(disclaimer).toBeVisible();
    const text = (await disclaimer.innerText()).trim();
    expect(text.length).toBeGreaterThan(20);
    expect(text).toMatch(DISCLAIMER_KEYWORDS_RE);
  });

  test('T1-31: #print-report-btn triggers window.print() exactly once', async ({ page }) => {
    test.setTimeout(60_000);
    await installPrintSpy(page);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'click');

    const printBtn = page.locator('#print-report-btn');
    await expect(printBtn).toBeVisible();
    await expect(printBtn).toBeEnabled();
    expect(await getPrintCallCount(page)).toBe(0);

    await printBtn.click();
    await expect.poll(() => getPrintCallCount(page)).toBe(1);
  });

  test('T1-32: #show-personas-btn opens #personas-catalog-modal with role="dialog" and aria-modal="true"', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'click');

    const openBtn = page.locator('#show-personas-btn');
    await expect(openBtn).toBeVisible();
    await openBtn.click();

    const modal = page.locator('#personas-catalog-modal');
    await expect(modal).toBeVisible();
    await expect(modal).toHaveAttribute('role', 'dialog');
    await expect(modal).toHaveAttribute('aria-modal', 'true');
  });

  test('T1-33: personas catalog modal lists 12 unique personas with exactly 1 [data-matched="true"] matching hero', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    const report = await completeQuiz(page, seededAnswers(31), 'click');

    await page.locator('#show-personas-btn').click();
    const modal = page.locator('#personas-catalog-modal');
    await expect(modal).toBeVisible();

    const cards = modal.locator('[data-persona-card]');
    const cardCount = await cards.count();
    expect(cardCount).toBe(12);

    const ids = new Set<string>();
    for (let i = 0; i < cardCount; i += 1) {
      const card = cards.nth(i);
      const id = (await card.getAttribute('data-persona-card'))?.trim() ?? '';
      expect(id.length).toBeGreaterThan(0);
      ids.add(id);
      const text = (await card.innerText()).trim();
      expect(text.length).toBeGreaterThan(10);
    }
    expect(ids.size).toBe(12);

    const matchedCards = modal.locator('[data-persona-card][data-matched="true"]');
    await expect(matchedCards).toHaveCount(1);
    await expect(matchedCards.first()).toContainText(report.personaName);
  });

  test('T1-34: #close-personas-modal-btn closes catalog modal while keeping #report-view intact', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    const report = await completeQuiz(page, uniformAnswers(0), 'click');

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();

    const closeBtn = page.locator('#close-personas-modal-btn');
    await expect(closeBtn).toBeVisible();
    await closeBtn.click();

    await expect(page.locator('#personas-catalog-modal')).toBeHidden();
    await expect(page.locator('#report-view')).toBeVisible();
    await expect(page.locator('#persona-name')).toHaveText(report.personaName);
  });

  test('T1-35: #restart-test-btn cleanly resets assessment to landing or fresh Q1', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'click');

    const destination = await restartFromReport(page);
    if (destination === 'landing') {
      await expect(page.locator('#landing-view')).toBeVisible();
      await startQuiz(page);
    }
    await expect(page.locator('#quiz-view')).toBeVisible();
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(1));
  });

  test('T1-36: local bundled @fontsource fonts load cleanly with Czech diacritics and 0 external requests', async ({
    page,
  }) => {
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);

    const fontCheck = await page.evaluate(async () => {
      await document.fonts.ready;
      const sample = 'Příliš žluťoučký kůň úpěl ďábelské ódy';
      const loadedLatoFaces = Array.from(document.fonts)
        .filter(
          (f) =>
            f.status === 'loaded' &&
            f.family.replace(/["']/g, '').trim().toLowerCase() === 'lato',
        )
        .map((f) => ({
          family: f.family,
          weight: f.weight,
          unicodeRange: f.unicodeRange,
        }));

      const h1 = document.querySelector('h1');
      return {
        loadedLatoFaces,
        lato400Ready: document.fonts.check('400 16px "Lato"', sample),
        lato700Ready: document.fonts.check('700 16px "Lato"', sample),
        bodyFontFamily: window.getComputedStyle(document.body).fontFamily.toLowerCase(),
        h1FontFamily: h1 ? window.getComputedStyle(h1).fontFamily.toLowerCase() : '',
      };
    });

    expect(
      fontCheck.loadedLatoFaces.length,
      `Expected >= 2 loaded local Lato FontFace entries; got ${JSON.stringify(fontCheck.loadedLatoFaces)}`,
    ).toBeGreaterThanOrEqual(2);
    expect(
      fontCheck.loadedLatoFaces.some((f) => f.weight === '400' || f.weight === 'normal'),
      `Expected loaded Lato weight 400; got ${JSON.stringify(fontCheck.loadedLatoFaces)}`,
    ).toBe(true);
    expect(
      fontCheck.loadedLatoFaces.some((f) => f.weight === '700' || f.weight === 'bold'),
      `Expected loaded Lato weight 700; got ${JSON.stringify(fontCheck.loadedLatoFaces)}`,
    ).toBe(true);
    expect(
      fontCheck.loadedLatoFaces.some((f) => /U\+0?100/i.test(f.unicodeRange)),
      `Expected loaded Lato latin-ext Czech coverage (U+0100); got ${JSON.stringify(fontCheck.loadedLatoFaces)}`,
    ).toBe(true);
    expect(fontCheck.lato400Ready).toBe(true);
    expect(fontCheck.lato700Ready).toBe(true);
    expect(fontCheck.bodyFontFamily).toContain('lato');
    expect(fontCheck.h1FontFamily).toContain('lato');

    monitor.assertClean();
    monitor.detach();
  });

  test('T1-37: zero developer or tech-stack jargon across Landing, Quiz, Report, and Modal', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    const landingText = await page.locator('#landing-view').innerText();
    expect(landingText).not.toMatch(FORBIDDEN_DEV_JARGON_RE);

    await startQuiz(page);
    const quizText = await page.locator('#quiz-view').innerText();
    expect(quizText).not.toMatch(FORBIDDEN_DEV_JARGON_RE);

    await completeQuiz(page, seededAnswers(55), 'click');
    const reportText = await page.locator('#report-view').innerText();
    expect(reportText).not.toMatch(FORBIDDEN_DEV_JARGON_RE);

    await page.locator('#show-personas-btn').click();
    const modalText = await page.locator('#personas-catalog-modal').innerText();
    expect(modalText).not.toMatch(FORBIDDEN_DEV_JARGON_RE);
  });

  test('T1-38: full Landing -> Quiz -> Report flow produces 0 console errors, 0 pageerrors, 0 HTTP >= 400, 0 external requests', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);

    await gotoLanding(page);
    await startQuiz(page);
    const report = await completeQuiz(page, seededAnswers(77), 'click');
    assertReportInvariants(report);

    monitor.assertClean();
    monitor.detach();
  });
});
