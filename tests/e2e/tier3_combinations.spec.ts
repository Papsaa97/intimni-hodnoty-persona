import { expect, test } from '@playwright/test';
import {
  AXIS_IDS,
  AXIS_POLES_CS,
  CENTER_BANDS_CS,
  DISCLAIMER_KEYWORDS_RE,
  TOTAL_QUESTIONS,
  answerCurrentQuestion,
  assertCenter50Report,
  assertNoHorizontalOverflow,
  assertReportInvariants,
  attachPrivacyAndRuntimeMonitor,
  completeQuiz,
  completeQuizUpTo,
  getPrintCallCount,
  goBackQuestion,
  goForwardQuestion,
  gotoLanding,
  installPrintSpy,
  installStorageBlockedEnv,
  negateAnswers,
  prefixSplitAnswers,
  questionCounterPattern,
  readReportResults,
  restartToQuestionOne,
  seededAnswers,
  singlePerturbationAnswers,
  startQuiz,
  uniformAnswers,
} from './helpers';

test.describe('Tier 3 — Cross-Feature Pairwise Combinations', () => {
  test('T3-01: mixed Mouse + Keyboard 1-5 + ArrowLeft/ArrowRight + Back button revisions -> valid report', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    // Q1 via click, Q2 via keyboard, Back via button, forward via ArrowRight, then revise Q2
    await answerCurrentQuestion(page, 1, 2, 'click');
    await answerCurrentQuestion(page, 2, -2, 'keyboard');
    await goBackQuestion(page, 2, 'click');
    await goBackQuestion(page, 1, 'keyboard');
    await goForwardQuestion(page, 2, 'keyboard');
    await answerCurrentQuestion(page, 2, 1, 'click');

    // Finish Q3..Q40 alternating click & keyboard
    const rest = seededAnswers(301);
    for (let q = 3; q <= TOTAL_QUESTIONS; q += 1) {
      await answerCurrentQuestion(page, q, rest[q - 1], q % 2 === 0 ? 'keyboard' : 'click');
    }

    const report = await readReportResults(page);
    assertReportInvariants(report);
  });

  test('T3-02: Report -> Modal -> Matched Badge -> Escape -> Print Spy -> Restart -> 2nd Quiz (all 0 vs prefixSplit)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await installPrintSpy(page);
    await gotoLanding(page);
    await startQuiz(page);

    // Run 1: uniform all 0 -> guaranteed [50, 50, 50, 50, 50]
    const report1 = await completeQuiz(page, uniformAnswers(0), 'keyboard');
    assertCenter50Report(report1);

    // Inspect modal & matched badge, close with Escape
    await page.locator('#show-personas-btn').click();
    const modal = page.locator('#personas-catalog-modal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('[data-persona-card][data-matched="true"]')).toHaveCount(1);
    await expect(modal.locator('[data-persona-card][data-matched="true"]').first()).toContainText(
      report1.personaName,
    );
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    // Trigger print spy once
    await page.locator('#print-report-btn').click();
    await expect.poll(() => getPrintCallCount(page)).toBe(1);

    // Restart & Run 2: prefixSplit(15, +2, -2) -> mathematically guaranteed non-50/50 & band change
    await restartToQuestionOne(page);
    const report2 = await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'keyboard');
    assertReportInvariants(report2);

    const changedAxes = AXIS_IDS.filter(
      (id) => report2.axes[id].leftScore !== report1.axes[id].leftScore,
    );
    const changedBands = AXIS_IDS.filter(
      (id) => report2.axes[id].bandLabel !== report1.axes[id].bandLabel,
    );
    expect(changedAxes.length).toBeGreaterThanOrEqual(1);
    expect(changedBands.length).toBeGreaterThanOrEqual(1);
    expect(
      report2.personaName !== report1.personaName ||
        report2.matchPercent !== report1.matchPercent,
      'Persona name or match percentage must reflect the shifted 5D profile',
    ).toBe(true);

    // Confirm modal matched badge updated to Run 2's persona
    await page.locator('#show-personas-btn').click();
    await expect(modal).toBeVisible();
    await expect(modal.locator('[data-persona-card][data-matched="true"]')).toHaveCount(1);
    await expect(modal.locator('[data-persona-card][data-matched="true"]').first()).toContainText(
      report2.personaName,
    );
  });

  test('T3-03: multi-point Back-edits (Q1, Q20, Q39) collapse cleanly to exact single-item perturbation', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    // Q1: initially -2, go Back and revise to +2
    await answerCurrentQuestion(page, 1, -2, 'click');
    await goBackQuestion(page, 1, 'click');
    await answerCurrentQuestion(page, 1, 2, 'click');

    // Q2..Q19: 0
    for (let q = 2; q <= 19; q += 1) {
      await answerCurrentQuestion(page, q, 0, 'keyboard');
    }

    // Q20: initially -2, go Back and revise to 0
    await answerCurrentQuestion(page, 20, -2, 'click');
    await goBackQuestion(page, 20, 'keyboard');
    await answerCurrentQuestion(page, 20, 0, 'keyboard');

    // Q21..Q38: 0
    for (let q = 21; q <= 38; q += 1) {
      await answerCurrentQuestion(page, q, 0, 'keyboard');
    }

    // Q39: initially +2, go Back and revise to 0
    await answerCurrentQuestion(page, 39, 2, 'click');
    await goBackQuestion(page, 39, 'click');
    await answerCurrentQuestion(page, 39, 0, 'click');

    // Q40: 0 -> Report
    await answerCurrentQuestion(page, 40, 0, 'click');
    const report = await readReportResults(page);
    assertReportInvariants(report);

    // Effective vector is Q1=+2, Q2..Q40=0 -> 4 axes at 50, 1 axis at 44 or 56
    const shifted = AXIS_IDS.filter((id) => report.axes[id].leftScore !== 50);
    expect(shifted).toHaveLength(1);
    expect([44, 56]).toContain(report.axes[shifted[0]].leftScore);
  });

  test('T3-04: mid-quiz browser reload at Q15 resets cleanly to Landing and allows full completion', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await startQuiz(page);

    await completeQuizUpTo(page, uniformAnswers(2), 15, 'keyboard');
    await page.reload();

    await expect(page.locator('#landing-view')).toBeVisible();
    await expect(page.locator('#quiz-view')).toHaveCount(0);

    await startQuiz(page);
    const report = await completeQuiz(page, uniformAnswers(0), 'keyboard');
    assertCenter50Report(report);

    monitor.assertClean();
    monitor.detach();
  });

  test('T3-05: storage-blocked incognito + 100% keyboard quiz + Modal (Escape) + @media print', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await installStorageBlockedEnv(page);

    await gotoLanding(page);
    await startQuiz(page);
    const report = await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'keyboard');
    assertReportInvariants(report);

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#personas-catalog-modal')).toBeHidden();

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-report-btn')).toBeHidden();
    await expect(page.locator('#report-disclaimer')).toBeVisible();
    await expect(page.locator('#persona-hero')).toBeVisible();
    await page.emulateMedia({ media: 'screen' });

    monitor.assertClean();
    monitor.detach();
  });

  test('T3-06: full-lifecycle privacy & zero-error audit across 2 complete runs + Modal + Print', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await installPrintSpy(page);

    await gotoLanding(page);
    await startQuiz(page);
    const run1 = await completeQuiz(page, seededAnswers(3061), 'click');
    assertReportInvariants(run1);

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await page.locator('#close-personas-modal-btn').click();

    await page.locator('#print-report-btn').click();
    await expect.poll(() => getPrintCallCount(page)).toBe(1);

    await restartToQuestionOne(page);
    const run2 = await completeQuiz(page, seededAnswers(3062), 'keyboard');
    assertReportInvariants(run2);

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await page.keyboard.press('Escape');

    monitor.assertClean();
    monitor.detach();
  });

  test('T3-07: dynamic viewport resize mid-session (1280x800 -> 375x812 -> 320x568 -> 1280x800) preserves answers & 0px overflow', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoLanding(page);
    await assertNoHorizontalOverflow(page);

    await startQuiz(page);
    await assertNoHorizontalOverflow(page);

    // Answer Q1 = +2, Q2..Q10 = 0 at 1280x800
    await answerCurrentQuestion(page, 1, 2, 'click');
    for (let q = 2; q <= 10; q += 1) {
      await answerCurrentQuestion(page, q, 0, 'keyboard');
    }

    // Resize mid-quiz to 375x812
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(11));
    await assertNoHorizontalOverflow(page);

    for (let q = 11; q <= 25; q += 1) {
      await answerCurrentQuestion(page, q, 0, 'keyboard');
    }

    // Resize mid-quiz to 320x568
    await page.setViewportSize({ width: 320, height: 568 });
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(26));
    await assertNoHorizontalOverflow(page);

    for (let q = 26; q <= TOTAL_QUESTIONS; q += 1) {
      await answerCurrentQuestion(page, q, 0, 'keyboard');
    }

    // Report rendered on 320x568 with Q1=+2 preserved (4 axes 50, 1 axis 44 or 56)
    const report = await readReportResults(page);
    assertReportInvariants(report);
    const shifted = AXIS_IDS.filter((id) => report.axes[id].leftScore !== 50);
    expect(shifted).toHaveLength(1);
    expect([44, 56]).toContain(report.axes[shifted[0]].leftScore);
    await assertNoHorizontalOverflow(page);

    // Resize back to 1280x800 and verify report remains intact with 0 overflow
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator('#report-view')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test('T3-08: media mode round-trip (screen -> print -> screen) hides .no-print then restores interactive controls', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'keyboard');

    await expect(page.locator('#print-report-btn')).toBeVisible();
    await expect(page.locator('#show-personas-btn')).toBeVisible();
    await expect(page.locator('#restart-test-btn')).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-report-btn')).toBeHidden();
    await expect(page.locator('#show-personas-btn')).toBeHidden();
    await expect(page.locator('#restart-test-btn')).toBeHidden();
    await expect(page.locator('#report-disclaimer')).toBeVisible();

    await page.emulateMedia({ media: 'screen' });
    await expect(page.locator('#print-report-btn')).toBeVisible();
    await expect(page.locator('#show-personas-btn')).toBeVisible();
    await expect(page.locator('#restart-test-btn')).toBeVisible();

    // Verify restored button is genuinely interactive
    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
  });

  test('T3-09: modal exploration followed by print spy and A4 page.pdf() emits clean PDF without modal artifact', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await installPrintSpy(page);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, seededAnswers(309), 'keyboard');

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await page.locator('#close-personas-modal-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeHidden();

    await page.locator('#print-report-btn').click();
    await expect.poll(() => getPrintCallCount(page)).toBe(1);

    const pdf = await page.pdf({ format: 'A4', printBackground: true });
    expect(pdf.byteLength).toBeGreaterThan(10_000);
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });

  test('T3-10: mirror-pattern paired comparison across Restart (+B -> Restart -> -B)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const plusB = prefixSplitAnswers(15, 2, -2);
    const minusB = negateAnswers(plusB);

    await gotoLanding(page);
    await startQuiz(page);
    const rPlus = await completeQuiz(page, plusB, 'keyboard');
    assertReportInvariants(rPlus);

    await restartToQuestionOne(page);
    const rMinus = await completeQuiz(page, minusB, 'keyboard');
    assertReportInvariants(rMinus);

    let shiftedPairs = 0;
    for (const id of AXIS_IDS) {
      const sum = rPlus.axes[id].leftScore + rMinus.axes[id].leftScore;
      expect([100, 101]).toContain(sum);
      if (rPlus.axes[id].leftScore !== 50) {
        shiftedPairs += 1;
        expect(rPlus.axes[id].bandLabel).not.toBe(rMinus.axes[id].bandLabel);
      }
    }
    expect(shiftedPairs).toBeGreaterThanOrEqual(1);
  });

  test('T3-11: neutral run (all 0) -> Restart -> single-item .5 perturbation (Q1=+2, rest=-2) proves zero state leakage', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await gotoLanding(page);
    await startQuiz(page);

    const rNeutral = await completeQuiz(page, uniformAnswers(0), 'keyboard');
    assertCenter50Report(rNeutral);

    await restartToQuestionOne(page);
    const rPerturbed = await completeQuiz(page, singlePerturbationAnswers(0, 2, -2), 'keyboard');
    assertReportInvariants(rPerturbed);

    const escaped = AXIS_IDS.filter((id) => rPerturbed.axes[id].leftScore !== 50);
    expect(escaped).toHaveLength(1);
    expect([38, 63]).toContain(rPerturbed.axes[escaped[0]].leftScore);
    expect(rPerturbed.axes[escaped[0]].bandLabel).not.toBe(CENTER_BANDS_CS[escaped[0]]);
  });

  test('T3-12: non-uniform axis bars maintain readable visual geometry on Desktop (1280x800) & Mobile (375x812)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'keyboard');
    assertReportInvariants(report);

    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(viewport);
      await assertNoHorizontalOverflow(page);

      for (const id of AXIS_IDS) {
        const card = page.locator(`#axis-result-${id}`);
        const cardBox = await card.boundingBox();
        const leftBox = await card.locator('[data-left-percent]').boundingBox();
        const rightBox = await card.locator('[data-right-percent]').boundingBox();

        expect(cardBox).not.toBeNull();
        expect(cardBox!.width).toBeGreaterThan(200);
        expect(cardBox!.height).toBeGreaterThan(40);
        expect(leftBox).not.toBeNull();
        expect(leftBox!.width).toBeGreaterThan(10);
        expect(leftBox!.height).toBeGreaterThan(10);
        expect(rightBox).not.toBeNull();
        expect(rightBox!.width).toBeGreaterThan(10);
        expect(rightBox!.height).toBeGreaterThan(10);

        await expect(card).toContainText(AXIS_POLES_CS[id].left);
        await expect(card).toContainText(AXIS_POLES_CS[id].right);
      }
    }
  });

  test('T3-13: end-to-end accessibility semantics across Landing, Quiz, Report, and Personas Modal', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);

    // Landing semantics
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.locator('h1:visible')).toHaveCount(1);
    await expect(page.locator('#landing-disclaimer')).toContainText(DISCLAIMER_KEYWORDS_RE);

    // Quiz semantics
    await startQuiz(page);
    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.locator('[role="progressbar"]')).toBeVisible();

    // Report semantics
    await completeQuiz(page, uniformAnswers(0), 'keyboard');
    await expect(page.locator('main').first()).toBeVisible();
    await expect(page.locator('h1:visible')).toHaveCount(1);
    await expect(page.locator('#report-disclaimer')).toContainText(DISCLAIMER_KEYWORDS_RE);

    // Modal semantics
    await page.locator('#show-personas-btn').click();
    const dialog = page.locator('#personas-catalog-modal');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('role', 'dialog');
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await page.locator('#close-personas-modal-btn').click();
    await expect(dialog).toBeHidden();
  });
});
