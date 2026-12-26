import { expect, test } from '@playwright/test';
import {
  AXIS_IDS,
  CENTER_BANDS_CS,
  DISCLAIMER_KEYWORDS_RE,
  PRIVACY_KEYWORDS_RE,
  TOTAL_QUESTIONS,
  answerCurrentQuestion,
  assertCenter50Report,
  assertNoHorizontalOverflow,
  assertReportInvariants,
  attachPrivacyAndRuntimeMonitor,
  completeQuiz,
  getPrintCallCount,
  goBackQuestion,
  goForwardQuestion,
  gotoLanding,
  installPrintSpy,
  installStorageBlockedEnv,
  negateAnswers,
  prefixSplitAnswers,
  readReportResults,
  readSectionItems,
  restartToQuestionOne,
  seededAnswers,
  singlePerturbationAnswers,
  startQuiz,
  uniformAnswers,
} from './helpers';

test.describe('Tier 4 — Realistic Czech End-to-End User Journeys', () => {
  test('T4-01: Klára — Opatrná první návštěvnice (Landing -> Mouse Quiz -> Full BlossomUp Report)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);

    await gotoLanding(page);
    await assertNoHorizontalOverflow(page);

    // Klára inspects time estimate, privacy notice, disclaimer, and 5 axis previews before starting
    await expect(page.locator('#landing-view')).toContainText(/cca\s*5\s*minut|5\s*minut/i);
    await expect(page.locator('#landing-privacy-notice')).toContainText(PRIVACY_KEYWORDS_RE);
    await expect(page.locator('#landing-disclaimer')).toContainText(DISCLAIMER_KEYWORDS_RE);
    for (const id of AXIS_IDS) {
      await expect(page.locator(`[data-axis-preview="${id}"]`)).toBeVisible();
    }

    await startQuiz(page);
    await assertNoHorizontalOverflow(page);

    const report = await completeQuiz(page, seededAnswers(101), 'click');
    assertReportInvariants(report);
    await assertNoHorizontalOverflow(page);

    const priorities = await readSectionItems(page.locator('#priorities-section'));
    expect(priorities.length).toBeGreaterThanOrEqual(3);
    expect(priorities.length).toBeLessThanOrEqual(4);

    const challenges = await readSectionItems(page.locator('#challenges-section'));
    expect(challenges.length).toBeGreaterThanOrEqual(2);
    expect(challenges.length).toBeLessThanOrEqual(3);

    await expect(page.locator('#report-disclaimer')).toBeVisible();
    await expect(page.locator('#report-disclaimer')).toContainText(DISCLAIMER_KEYWORDS_RE);

    monitor.assertClean();
    monitor.detach();
  });

  test('T4-02: Tomáš — Klávesnicový power-user s PDF exportem (1-5 Keyboard -> Directional Report -> Print & A4 PDF)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await installPrintSpy(page);

    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, prefixSplitAnswers(15, 2, -2), 'keyboard');
    assertReportInvariants(report);

    const directionalAxes = AXIS_IDS.filter(
      (id) => report.axes[id].leftScore < 40 || report.axes[id].leftScore > 60,
    );
    expect(directionalAxes.length).toBeGreaterThanOrEqual(1);

    await page.locator('#print-report-btn').click();
    await expect.poll(() => getPrintCallCount(page)).toBe(1);

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-report-btn')).toBeHidden();
    await expect(page.locator('#report-disclaimer')).toBeVisible();
    const pdf = await page.pdf({ format: 'A4', printBackground: true });
    expect(pdf.byteLength).toBeGreaterThan(10_000);
    expect(pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    await page.emulateMedia({ media: 'screen' });

    monitor.assertClean();
    monitor.detach();
  });

  test('T4-03: Eva — Váhavá respondentka revidující odpovědi (Back/Revise/Forward -> Report -> Modal Escape)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    const baseAnswers = seededAnswers(403);

    await gotoLanding(page);
    await startQuiz(page);

    // Eva answers Q1..Q9 and arrives at Q10
    for (let q = 1; q <= 9; q += 1) {
      await answerCurrentQuestion(page, q, baseAnswers[q - 1], 'click');
    }

    // Steps back 3 questions (Q10 -> Q9 -> Q8 -> Q7) mixing button and ArrowLeft
    await goBackQuestion(page, 9, 'click');
    await goBackQuestion(page, 8, 'keyboard');
    await goBackQuestion(page, 7, 'click');

    // Revises Q7, advances via keyboard/next through Q8..Q10, then completes Q10..Q40
    await answerCurrentQuestion(page, 7, 2, 'click');
    const nextBtn = page.locator('#next-question-btn');
    if (await nextBtn.isVisible()) {
      await goForwardQuestion(page, 9, 'click');
    } else {
      await goForwardQuestion(page, 9, 'keyboard');
    }
    await goForwardQuestion(page, 10, 'keyboard');

    for (let q = 10; q <= TOTAL_QUESTIONS; q += 1) {
      await answerCurrentQuestion(page, q, baseAnswers[q - 1], 'click');
    }

    const report = await readReportResults(page);
    assertReportInvariants(report);
    await assertNoHorizontalOverflow(page);

    // Eva explores the personas catalog and closes via Escape
    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await expect(page.locator('#personas-catalog-modal [data-persona-card]')).toHaveCount(12);
    await page.keyboard.press('Escape');
    await expect(page.locator('#personas-catalog-modal')).toBeHidden();

    monitor.assertClean();
    monitor.detach();
  });

  test('T4-04: Marek — Soukromý režim (Storage-Blocked Incognito -> Balanced All-0 -> 0 Leaks & 0 Cookies)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await installStorageBlockedEnv(page);

    await gotoLanding(page);
    await expect(page.locator('#landing-privacy-notice')).toBeVisible();
    await startQuiz(page);

    const report = await completeQuiz(page, uniformAnswers(0), 'keyboard');
    assertCenter50Report(report);
    await assertNoHorizontalOverflow(page);

    const cookies = await page.evaluate(() => document.cookie);
    expect(cookies).toBe('');

    monitor.assertClean();
    monitor.detach();
  });

  test('T4-05: Tereza & Jakub — Srovnání dvou partnerů přes Restart (Mirrored Profiles & Updated Modal Badge)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    const terezaPattern = prefixSplitAnswers(15, 2, -2);
    const jakubPattern = negateAnswers(terezaPattern);

    await gotoLanding(page);
    await startQuiz(page);

    // Partner 1: Tereza
    const terezaReport = await completeQuiz(page, terezaPattern, 'keyboard');
    assertReportInvariants(terezaReport);

    await page.locator('#show-personas-btn').click();
    const modal = page.locator('#personas-catalog-modal');
    await expect(modal.locator('[data-persona-card][data-matched="true"]')).toHaveCount(1);
    await expect(modal.locator('[data-persona-card][data-matched="true"]').first()).toContainText(
      terezaReport.personaName,
    );
    await page.locator('#close-personas-modal-btn').click();

    // Restart for Partner 2: Jakub
    await restartToQuestionOne(page);
    const jakubReport = await completeQuiz(page, jakubPattern, 'keyboard');
    assertReportInvariants(jakubReport);

    for (const id of AXIS_IDS) {
      const sum = terezaReport.axes[id].leftScore + jakubReport.axes[id].leftScore;
      expect([100, 101]).toContain(sum);
    }

    await page.locator('#show-personas-btn').click();
    await expect(modal.locator('[data-persona-card][data-matched="true"]')).toHaveCount(1);
    await expect(modal.locator('[data-persona-card][data-matched="true"]').first()).toContainText(
      jakubReport.personaName,
    );
    await page.keyboard.press('Escape');

    monitor.assertClean();
    monitor.detach();
  });

  test('T4-06: Petr — Kompaktní mobilní telefon (320x568 Full Journey with 0px Horizontal Overflow)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await page.setViewportSize({ width: 320, height: 568 });

    await gotoLanding(page);
    await assertNoHorizontalOverflow(page);

    await startQuiz(page);
    await assertNoHorizontalOverflow(page);

    const report = await completeQuiz(page, seededAnswers(202), 'click');
    assertReportInvariants(report);
    await assertNoHorizontalOverflow(page);

    await page.locator('#show-personas-btn').click();
    await expect(page.locator('#personas-catalog-modal')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.locator('#close-personas-modal-btn').click();

    monitor.assertClean();
    monitor.detach();
  });

  test('T4-07: Lucie — Průzkumnice katalogu všech person (Priorities -> Challenges -> 12 Personas Modal -> Print)', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);
    await installPrintSpy(page);

    await gotoLanding(page);
    await startQuiz(page);

    const report = await completeQuiz(page, seededAnswers(303), 'click');
    assertReportInvariants(report);
    await assertNoHorizontalOverflow(page);

    const priorities = await readSectionItems(page.locator('#priorities-section'));
    expect(priorities.length).toBeGreaterThanOrEqual(3);
    expect(priorities.length).toBeLessThanOrEqual(4);

    const challenges = await readSectionItems(page.locator('#challenges-section'));
    expect(challenges.length).toBeGreaterThanOrEqual(2);
    expect(challenges.length).toBeLessThanOrEqual(3);

    await page.locator('#show-personas-btn').click();
    const modal = page.locator('#personas-catalog-modal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('[data-persona-card]')).toHaveCount(12);
    await expect(modal.locator('[data-persona-card][data-matched="true"]')).toHaveCount(1);
    await expect(modal.locator('[data-persona-card][data-matched="true"]').first()).toContainText(
      report.personaName,
    );
    await page.locator('#close-personas-modal-btn').click();
    await expect(modal).toBeHidden();

    await page.locator('#print-report-btn').click();
    await expect.poll(() => getPrintCallCount(page)).toBe(1);

    monitor.assertClean();
    monitor.detach();
  });

  test('T4-08: Ondřej — Skeptik ověřující vyváženost testu (All +2 Acquiescence Test -> Restart -> Single-Item .5 Shift)', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);

    await gotoLanding(page);
    await startQuiz(page);

    // First run: Ondřej clicks +2 on every question -> balanced 4+4 design yields exact 50/50
    const allAgreeReport = await completeQuiz(page, uniformAnswers(2), 'keyboard');
    assertCenter50Report(allAgreeReport);

    // Second run: Ondřej flips Q1=+2 against Q2..Q40=-2 -> exactly 1 axis escapes center to 63/37 or 38/62
    await restartToQuestionOne(page);
    const diffReport = await completeQuiz(page, singlePerturbationAnswers(0, 2, -2), 'keyboard');
    assertReportInvariants(diffReport);

    const escaped = AXIS_IDS.filter((id) => diffReport.axes[id].leftScore !== 50);
    expect(escaped).toHaveLength(1);
    expect([38, 63]).toContain(diffReport.axes[escaped[0]].leftScore);
    expect(diffReport.axes[escaped[0]].bandLabel).not.toBe(CENTER_BANDS_CS[escaped[0]]);

    monitor.assertClean();
    monitor.detach();
  });
});
