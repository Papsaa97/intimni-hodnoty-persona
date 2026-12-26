import { expect, test } from '@playwright/test';
import {
  AXIS_IDS,
  CENTER_BANDS_CS,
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
  restartFromReport,
  restartToQuestionOne,
  seededAnswers,
  singlePerturbationAnswers,
  startQuiz,
  uniformAnswers,
  waitTwoAnimationFrames,
} from './helpers';
import type { AxisId } from './helpers';

test.describe('Tier 2 — Boundaries, Corner Cases, Math Invariants & Resilience', () => {
  test('T2-01: #prev-question-btn is disabled or hidden on Q1 and cannot step below Q1', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    const prevBtn = page.locator('#prev-question-btn');
    const isVisible = await prevBtn.isVisible();
    if (isVisible) {
      await expect(prevBtn).toBeDisabled();
    } else {
      await expect(prevBtn).toBeHidden();
    }
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(1));
  });

  test('T2-02: ArrowLeft on Q1 is a safe no-op with 0 errors', async ({ page }) => {
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await startQuiz(page);

    const q1Text = (await page.locator('#question-text').innerText()).trim();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await waitTwoAnimationFrames(page);

    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(1));
    await expect(page.locator('#question-text')).toHaveText(q1Text);
    monitor.assertClean();
    monitor.detach();
  });

  test('T2-03: ArrowRight on unanswered Q1 and unanswered Q2 does NOT skip ahead', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    const q1Text = (await page.locator('#question-text').innerText()).trim();
    await page.keyboard.press('ArrowRight');
    await waitTwoAnimationFrames(page);
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(1));
    await expect(page.locator('#question-text')).toHaveText(q1Text);

    await answerCurrentQuestion(page, 1, 0, 'click');
    const q2Text = (await page.locator('#question-text').innerText()).trim();
    await page.keyboard.press('ArrowRight');
    await waitTwoAnimationFrames(page);
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(2));
    await expect(page.locator('#question-text')).toHaveText(q2Text);
  });

  test('T2-04: unmapped keys (0, 6, 9, a, Escape) during quiz do not answer or advance', async ({
    page,
  }) => {
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await startQuiz(page);

    const q1Text = (await page.locator('#question-text').innerText()).trim();
    for (const key of ['0', '6', '9', 'a', 'Escape']) {
      await page.keyboard.press(key);
    }
    await waitTwoAnimationFrames(page);

    await expect(page.locator('#quiz-view')).toBeVisible();
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(1));
    await expect(page.locator('#question-text')).toHaveText(q1Text);

    // Confirm quiz remains fully responsive afterward
    await answerCurrentQuestion(page, 1, 0, 'keyboard');
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(2));
    monitor.assertClean();
    monitor.detach();
  });

  test('T2-05: multi-step Back (Q5 -> Q1) and forward stepping stops cleanly at unanswered Q5', async ({
    page,
  }) => {
    await gotoLanding(page);
    await startQuiz(page);

    const texts: string[] = [];
    for (let q = 1; q <= 4; q += 1) {
      texts.push((await page.locator('#question-text').innerText()).trim());
      await answerCurrentQuestion(page, q, 0, 'click');
    }
    const q5Text = (await page.locator('#question-text').innerText()).trim();
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(5));

    for (let q = 4; q >= 1; q -= 1) {
      await goBackQuestion(page, q, q % 2 === 0 ? 'click' : 'keyboard');
      await expect(page.locator('#question-text')).toHaveText(texts[q - 1]);
    }

    for (let q = 2; q <= 5; q += 1) {
      await goForwardQuestion(page, q, 'keyboard');
    }
    await expect(page.locator('#question-text')).toHaveText(q5Text);

    // Q5 is still unanswered: ArrowRight must not skip to Q6
    await page.keyboard.press('ArrowRight');
    await waitTwoAnimationFrames(page);
    await expect(page.locator('#question-counter')).toContainText(questionCounterPattern(5));
  });

  test('T2-06: editing Q1 via Back (-2 -> +2, rest 0) flips 1 axis between 44% and 56% (|ΔL| === 12)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await gotoLanding(page);
    await startQuiz(page);

    // Run A: Q1 = -2, Q2..Q40 = 0
    const reportA = await completeQuiz(page, singlePerturbationAnswers(0, -2, 0), 'click');
    assertReportInvariants(reportA);

    const shiftedA = AXIS_IDS.filter((id) => reportA.axes[id].leftScore !== 50);
    expect(shiftedA).toHaveLength(1);
    const targetAxis: AxisId = shiftedA[0];
    const scoreA = reportA.axes[targetAxis].leftScore;
    expect([44, 56]).toContain(scoreA);

    // Run B: Start Q1 = -2, navigate Back, revise Q1 -> +2, finish Q2..Q40 = 0
    await restartToQuestionOne(page);
    await answerCurrentQuestion(page, 1, -2, 'click');
    await goBackQuestion(page, 1, 'click');
    await answerCurrentQuestion(page, 1, 2, 'click');

    for (let q = 2; q <= TOTAL_QUESTIONS; q += 1) {
      await answerCurrentQuestion(page, q, 0, 'click');
    }
    const reportB = await readReportResults(page);
    assertReportInvariants(reportB);

    const shiftedB = AXIS_IDS.filter((id) => reportB.axes[id].leftScore !== 50);
    expect(shiftedB).toEqual([targetAxis]);
    const scoreB = reportB.axes[targetAxis].leftScore;
    expect(scoreA + scoreB).toBe(100);
    expect(Math.abs(scoreB - scoreA)).toBe(12);
  });

  test('T2-07: rapid double-click on Q40 Likert button transitions once cleanly to #report-view with 0 errors', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await startQuiz(page);

    await completeQuizUpTo(page, uniformAnswers(0), TOTAL_QUESTIONS, 'click');
    const finalBtn = page.locator('[data-likert-value="2"]');
    await expect(finalBtn).toBeVisible();

    // Trigger two rapid clicks synchronously before transition/unmount completes
    await finalBtn.evaluate((el) => {
      (el as HTMLElement).click();
      (el as HTMLElement).click();
    });

    await expect(page.locator('#report-view')).toBeVisible();
    await expect(page.locator('#quiz-view')).toBeHidden();
    const report = await readReportResults(page);
    assertReportInvariants(report);

    monitor.assertClean();
    monitor.detach();
  });

  test('T2-08: rapid double-key ("5", "5") on Q40 transitions once cleanly to #report-view with 0 errors', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await startQuiz(page);

    await completeQuizUpTo(page, uniformAnswers(0), TOTAL_QUESTIONS, 'keyboard');
    await Promise.all([page.keyboard.press('5'), page.keyboard.press('5')]);

    await expect(page.locator('#report-view')).toBeVisible();
    await expect(page.locator('#quiz-view')).toBeHidden();
    const report = await readReportResults(page);
    assertReportInvariants(report);

    monitor.assertClean();
    monitor.detach();
  });

  test('T2-09: uniform all -2 cancels 4+4 balance -> exact 50% / 50% and 5 center Czech band labels', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, uniformAnswers(-2), 'click');
    assertCenter50Report(report);
  });

  test('T2-10: uniform all 0 -> exact 50% / 50% and 5 center Czech band labels', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, uniformAnswers(0), 'click');
    assertCenter50Report(report);
  });

  test('T2-11: uniform all +2 cancels 4+4 balance -> exact 50% / 50% and 5 center Czech band labels', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, uniformAnswers(2), 'click');
    assertCenter50Report(report);
  });

  test('T2-12: uniform all -1 and uniform all +1 both yield exact 50% / 50% on all 5 axes', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await gotoLanding(page);
    await startQuiz(page);

    const reportMinus1 = await completeQuiz(page, uniformAnswers(-1), 'keyboard');
    assertCenter50Report(reportMinus1);

    await restartToQuestionOne(page);
    const reportPlus1 = await completeQuiz(page, uniformAnswers(1), 'keyboard');
    assertCenter50Report(reportPlus1);
  });

  test('T2-13: determinism — all -2, all 0, and all +2 produce identical 5D scores, persona name, and match %', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await gotoLanding(page);
    await startQuiz(page);

    const rMinus2 = await completeQuiz(page, uniformAnswers(-2), 'keyboard');
    assertCenter50Report(rMinus2);

    await restartToQuestionOne(page);
    const rZero = await completeQuiz(page, uniformAnswers(0), 'keyboard');
    assertCenter50Report(rZero);

    await restartToQuestionOne(page);
    const rPlus2 = await completeQuiz(page, uniformAnswers(2), 'keyboard');
    assertCenter50Report(rPlus2);

    expect(rZero.profileVector).toEqual(rMinus2.profileVector);
    expect(rPlus2.profileVector).toEqual(rMinus2.profileVector);
    expect(rZero.personaName).toBe(rMinus2.personaName);
    expect(rPlus2.personaName).toBe(rMinus2.personaName);
    expect(rZero.matchPercent).toBe(rMinus2.matchPercent);
    expect(rPlus2.matchPercent).toBe(rMinus2.matchPercent);
  });

  test('T2-14: single-item .5 rounding & band escape (Q1 = +2, Q2..Q40 = -2 -> 4x 50/50, 1x 63/37 or 38/62)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, singlePerturbationAnswers(0, 2, -2), 'keyboard');
    assertReportInvariants(report);

    const nonCenterAxes = AXIS_IDS.filter((id) => report.axes[id].leftScore !== 50);
    expect(nonCenterAxes).toHaveLength(1);

    const escapedId = nonCenterAxes[0];
    const escaped = report.axes[escapedId];
    expect([38, 63]).toContain(escaped.leftScore);
    expect(escaped.bandLabel).not.toBe(CENTER_BANDS_CS[escapedId]);

    for (const id of AXIS_IDS) {
      if (id !== escapedId) {
        expect(report.axes[id].leftScore).toBe(50);
        expect(report.axes[id].bandLabel).toBe(CENTER_BANDS_CS[id]);
      }
    }
  });

  test('T2-15: odd-prefix split (Q1..Q15 = +2, Q16..Q40 = -2) guarantees non-50/50 scores and non-center band(s)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'keyboard');
    assertReportInvariants(report);

    const allowedSteps = new Set([0, 13, 25, 38, 50, 63, 75, 88, 100]);
    let escapedCenterCount = 0;

    for (const id of AXIS_IDS) {
      const score = report.axes[id].leftScore;
      expect(allowedSteps.has(score), `Unexpected quantized score ${score} on ${id}`).toBe(true);
      if (score < 40 || score > 60) {
        escapedCenterCount += 1;
        expect(report.axes[id].bandLabel).not.toBe(CENTER_BANDS_CS[id]);
      }
    }

    expect(escapedCenterCount).toBeGreaterThanOrEqual(1);
  });

  test('T2-16: mirror negation pair satisfies L_k(A) + L_k(-A) in {100, 101} on all 5 axes', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const patternA = prefixSplitAnswers(15, 2, -2);
    const patternNegA = negateAnswers(patternA);

    await gotoLanding(page);
    await startQuiz(page);
    const reportA = await completeQuiz(page, patternA, 'keyboard');
    assertReportInvariants(reportA);

    await restartToQuestionOne(page);
    const reportNegA = await completeQuiz(page, patternNegA, 'keyboard');
    assertReportInvariants(reportNegA);

    let oppositeDirectionAxes = 0;
    for (const id of AXIS_IDS) {
      const sum = reportA.axes[id].leftScore + reportNegA.axes[id].leftScore;
      expect([100, 101], `Mirror sum on ${id}: ${reportA.axes[id].leftScore} + ${reportNegA.axes[id].leftScore}`).toContain(sum);
      if (reportA.axes[id].leftScore !== 50) {
        oppositeDirectionAxes += 1;
        expect(reportA.axes[id].bandLabel).not.toBe(reportNegA.axes[id].bandLabel);
      }
    }
    expect(oppositeDirectionAxes).toBeGreaterThanOrEqual(1);
  });

  test('T2-17: mixed seeded 5-value pattern (-2..+2) satisfies all scoring, band, and persona invariants', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, seededAnswers(1337), 'click');
    assertReportInvariants(report);
  });

  test('T2-18: quiz shortcut keys (1-5, ArrowLeft, ArrowRight) are ignored on #landing-view', async ({
    page,
  }) => {
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);

    for (const key of ['1', '2', '3', '4', '5', 'ArrowLeft', 'ArrowRight']) {
      await page.keyboard.press(key);
    }
    await waitTwoAnimationFrames(page);

    await expect(page.locator('#landing-view')).toBeVisible();
    await expect(page.locator('#quiz-view')).toHaveCount(0);
    monitor.assertClean();
    monitor.detach();
  });

  test('T2-19: quiz shortcut keys (1-5, ArrowLeft, ArrowRight) are ignored on #report-view', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await startQuiz(page);
    const report = await completeQuiz(page, uniformAnswers(0), 'keyboard');

    for (const key of ['1', '2', '3', '4', '5', 'ArrowLeft', 'ArrowRight']) {
      await page.keyboard.press(key);
    }
    await waitTwoAnimationFrames(page);

    await expect(page.locator('#report-view')).toBeVisible();
    await expect(page.locator('#persona-name')).toHaveText(report.personaName);
    monitor.assertClean();
    monitor.detach();
  });

  test('T2-20: quiz shortcut keys (1-5, ArrowLeft, ArrowRight) are ignored while personas modal is open', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'keyboard');

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();

    for (const key of ['1', '2', '3', '4', '5', 'ArrowLeft', 'ArrowRight']) {
      await page.keyboard.press(key);
    }
    await waitTwoAnimationFrames(page);

    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await expect(page.locator('#report-view')).toBeVisible();
    monitor.assertClean();
    monitor.detach();
  });

  test('T2-21: pressing Escape closes #personas-catalog-modal cleanly', async ({ page }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'keyboard');

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('#personas-catalog-modal')).toBeHidden();
    await expect(page.locator('#report-view')).toBeVisible();
  });

  test('T2-22: repeated modal open/close cycles (button + Escape) leave DOM clean without duplication', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'keyboard');

    for (let cycle = 0; cycle < 3; cycle += 1) {
      await page.locator('#show-personas-btn').click();
      const modal = page.locator('#personas-catalog-modal');
      await expect(modal).toHaveCount(1);
      await expect(modal).toBeVisible();
      await expect(modal.locator('[data-persona-card]')).toHaveCount(12);

      if (cycle % 2 === 0) {
        await page.locator('#close-personas-modal-btn').click();
      } else {
        await page.keyboard.press('Escape');
      }
      await expect(modal).toBeHidden();
    }

    await expect(page.locator('#report-view')).toBeVisible();
  });

  test('T2-23: pressing Escape on Landing and Report with no modal open is a safe no-op', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);

    await page.keyboard.press('Escape');
    await waitTwoAnimationFrames(page);
    await expect(page.locator('#landing-view')).toBeVisible();

    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'keyboard');
    await page.keyboard.press('Escape');
    await waitTwoAnimationFrames(page);
    await expect(page.locator('#report-view')).toBeVisible();

    monitor.assertClean();
    monitor.detach();
  });

  test('T2-24: storage-blocked incognito (localStorage & sessionStorage throw SecurityError) completes full flow with 0 errors', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await installStorageBlockedEnv(page);

    await gotoLanding(page);
    await startQuiz(page);
    const report = await completeQuiz(page, seededAnswers(88), 'click');
    assertReportInvariants(report);

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await page.locator('#close-personas-modal-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeHidden();

    monitor.assertClean();
    monitor.detach();
  });

  test('T2-25: zero cookies written (document.cookie === "") and zero test-data leaks during full quiz', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, seededAnswers(99), 'click');

    const cookies = await page.evaluate(() => document.cookie);
    expect(cookies).toBe('');
    monitor.assertClean();
    monitor.detach();
  });

  test('T2-26: strict zero external network requests across non-uniform quiz + modal + print action', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await installPrintSpy(page);

    await gotoLanding(page);
    await startQuiz(page);
    const report = await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'keyboard');
    assertReportInvariants(report);

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await page.locator('#close-personas-modal-btn').click();

    await page.locator('#print-report-btn').click();
    await expect.poll(() => getPrintCallCount(page)).toBe(1);

    monitor.assertClean();
    monitor.detach();
  });

  test('T2-27: 320x568 small-mobile viewport has 0px horizontal overflow across Landing, Quiz, Report, and Modal', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 320, height: 568 });
    await gotoLanding(page);
    await assertNoHorizontalOverflow(page);

    await startQuiz(page);
    await assertNoHorizontalOverflow(page);

    await completeQuiz(page, seededAnswers(320), 'keyboard');
    await assertNoHorizontalOverflow(page);

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test('T2-28: 375x812 mobile viewport has 0px horizontal overflow and full tap-target reachability', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 375, height: 812 });
    await gotoLanding(page);
    await assertNoHorizontalOverflow(page);

    const startBox = await page.locator('#start-test-btn').boundingBox();
    expect(startBox).not.toBeNull();
    expect(startBox!.height).toBeGreaterThanOrEqual(40);
    expect(startBox!.x + startBox!.width).toBeLessThanOrEqual(376);

    await startQuiz(page);
    await assertNoHorizontalOverflow(page);

    const likertButtons = page.locator('[data-likert-value]');
    for (let i = 0; i < 5; i += 1) {
      const box = await likertButtons.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(36);
      expect(box!.width).toBeGreaterThanOrEqual(100);
      expect(box!.x + box!.width).toBeLessThanOrEqual(376);
    }

    await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'click');
    await assertNoHorizontalOverflow(page);

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test('T2-29: 1280x800 desktop viewport has 0px horizontal overflow across all screens', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoLanding(page);
    await assertNoHorizontalOverflow(page);

    await startQuiz(page);
    await assertNoHorizontalOverflow(page);

    await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'click');
    await assertNoHorizontalOverflow(page);

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });

  test('T2-30: @media print hides .no-print interactive controls (#print-report-btn, #show-personas-btn, #restart-test-btn)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'keyboard');

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-report-btn')).toBeHidden();
    await expect(page.locator('#show-personas-btn')).toBeHidden();
    await expect(page.locator('#restart-test-btn')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
  });

  test('T2-31: @media print keeps report content, disclaimer, and exact color-adjusted 5-axis bars visible', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'keyboard');

    await page.emulateMedia({ media: 'print' });

    await expect(page.locator('#persona-hero')).toBeVisible();
    await expect(page.locator('#persona-name')).toBeVisible();
    await expect(page.locator('#priorities-section')).toBeVisible();
    await expect(page.locator('#challenges-section')).toBeVisible();
    await expect(page.locator('#report-disclaimer')).toBeVisible();

    for (const axisId of AXIS_IDS) {
      const card = page.locator(`#axis-result-${axisId}`);
      await expect(card).toBeVisible();
      await expect(card.locator('[data-left-percent]')).toBeVisible();
      await expect(card.locator('[data-right-percent]')).toBeVisible();
      await expect(card.locator('[data-band-label]')).toBeVisible();
    }

    const printColorCheck = await page.evaluate((axisIds: readonly string[]) => {
      const isExact = (el: Element | null): boolean => {
        if (!el) return false;
        const style = window.getComputedStyle(el);
        const standard = style.getPropertyValue('print-color-adjust').trim();
        const webkit = style.getPropertyValue('-webkit-print-color-adjust').trim();
        return standard === 'exact' || webkit === 'exact';
      };

      const reportViewExact = isExact(document.querySelector('#report-view'));
      const missingAxes: string[] = [];

      for (const axisId of axisIds) {
        const card = document.querySelector(`#axis-result-${axisId}`);
        if (!card) {
          missingAxes.push(axisId);
          continue;
        }
        const cardOrDescendantExact =
          isExact(card) || Array.from(card.querySelectorAll('*')).some((desc) => isExact(desc));
        if (!cardOrDescendantExact) {
          missingAxes.push(axisId);
        }
      }

      return { reportViewExact, missingAxes };
    }, AXIS_IDS);

    expect(
      printColorCheck.reportViewExact || printColorCheck.missingAxes.length === 0,
      `Expected print-color-adjust: exact on #report-view or every axis card/bar; missing axes: ${printColorCheck.missingAxes.join(', ')}`,
    ).toBe(true);

    await page.emulateMedia({ media: 'screen' });
  });

  test('T2-32: page.pdf({ format: "A4", printBackground: true }) emits valid non-empty PDF (> 10 KB)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'keyboard');

    const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true });
    expect(pdfBuffer.byteLength).toBeGreaterThan(10_000);
    expect(pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    monitor.assertClean();
    monitor.detach();
  });

  test('T2-33: offline-after-load resilience — full quiz, report, modal, and restart work with context.setOffline(true)', async ({
    page,
    context,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await gotoLanding(page);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    monitor.assertClean();

    // Go completely offline after initial app bundle load
    await context.setOffline(true);
    try {
      await startQuiz(page);
      const report = await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'keyboard');
      assertReportInvariants(report);

      await page.locator('#show-personas-btn').click();
      await expect(page.locator('#personas-catalog-modal')).toBeVisible();
      await expect(page.locator('#personas-catalog-modal [data-persona-card]')).toHaveCount(12);
      await page.locator('#close-personas-modal-btn').click();

      await restartFromReport(page);
      monitor.assertClean({ allowOfflineLocalFonts: true });
    } finally {
      await context.setOffline(false);
      monitor.detach();
    }
  });
});
