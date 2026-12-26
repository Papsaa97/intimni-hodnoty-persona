import { expect, test } from '@playwright/test';
import {
  CENTER_BANDS_CS,
  attachPrivacyAndRuntimeMonitor,
  completeQuiz,
  gotoLanding,
  questionCounterPattern,
  startQuiz,
  uniformAnswers,
} from './helpers';

test.describe('Tier 5 — Adversarial Hardening, Accessibility & Print Regressions', () => {
  test('T5-01: Personas modal traps keyboard focus strictly and allows scrolling all 12 personas with PageDown', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);

    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'keyboard');

    const showPersonasBtn = page.locator('#show-personas-btn');
    await showPersonasBtn.click();

    const modal = page.locator('#personas-catalog-modal');
    await expect(modal).toBeVisible();

    const closeBtn = page.locator('#close-personas-modal-btn');
    const catalogRegion = modal.getByRole('region', {
      name: 'Seznam všech 12 person',
    });

    await expect(closeBtn).toBeFocused();

    // Tab advances focus from close button to the scrollable 12-persona region
    await page.keyboard.press('Tab');
    await expect(catalogRegion).toBeFocused();

    const initialMetrics = await catalogRegion.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrollTop: el.scrollTop,
    }));
    expect(initialMetrics.scrollHeight).toBeGreaterThan(initialMetrics.clientHeight);
    expect(initialMetrics.scrollTop).toBe(0);

    // PageDown scrolls the catalog region cleanly via keyboard
    await page.keyboard.press('PageDown');
    await expect
      .poll(async () => catalogRegion.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);

    // Tab wraps back to close button; Shift+Tab wraps back to catalog region
    await page.keyboard.press('Tab');
    await expect(closeBtn).toBeFocused();

    await page.keyboard.press('Shift+Tab');
    await expect(catalogRegion).toBeFocused();

    // If focus is forced outside the modal, Tab recaptures it inside #personas-catalog-modal
    await page.evaluate(() => {
      const bgBtn = document.getElementById('restart-test-btn');
      bgBtn?.focus();
    });
    await page.keyboard.press('Tab');
    await expect(closeBtn).toBeFocused();

    const focusInsideModal = await page.evaluate(() => {
      const dialog = document.getElementById('personas-catalog-modal');
      return dialog !== null && dialog.contains(document.activeElement);
    });
    expect(focusInsideModal).toBe(true);

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    monitor.assertClean();
    monitor.detach();
  });

  test('T5-02: Quiz Enter activation on Likert button moves focus cleanly to #question-text and key "3" advances to Q3', async ({
    page,
  }) => {
    const monitor = attachPrivacyAndRuntimeMonitor(page);

    await gotoLanding(page);
    await startQuiz(page);

    const likertBtn = page.locator('[data-likert-value="2"]');
    await likertBtn.focus();
    await expect(likertBtn).toBeFocused();

    // Activate Q1 Likert button with Enter
    await page.keyboard.press('Enter');

    await expect(page.locator('#question-counter')).toContainText(
      questionCounterPattern(2),
    );
    await expect(page.locator('#question-text')).toBeFocused();
    await expect(page.locator('[data-likert-value]:focus')).toHaveCount(0);

    // Pressing '3' immediately answers Q2 and advances cleanly to Q3
    await page.keyboard.press('3');
    await expect(page.locator('#question-counter')).toContainText(
      questionCounterPattern(3),
    );
    await expect(page.locator('#question-text')).toBeFocused();
    await expect(page.locator('[data-likert-value]:focus')).toHaveCount(0);

    monitor.assertClean();
    monitor.detach();
  });

  test('T5-03: Deep Dive carousel wraps cleanly in both directions and restores matched band in @media print', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);

    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'keyboard');

    const attractionCard = page.locator('#deep-dive-attraction');
    await expect(attractionCard).toBeVisible();

    const livePanel = attractionCard.locator('[aria-live="polite"]');
    await expect(livePanel).toBeVisible();
    await expect(
      livePanel.locator('h4').filter({ hasText: CENTER_BANDS_CS.attraction }),
    ).toBeVisible();
    await expect(livePanel.getByText('Vaše pásmo')).toBeVisible();

    // Select band index 0 ("Výrazně maskulinní"), moving away from the user's center band
    const firstBandDot = attractionCard.getByRole('button', {
      name: 'Zobrazit pásmo Výrazně maskulinní',
    });
    await firstBandDot.click();
    await expect(
      livePanel.locator('h4').filter({ hasText: 'Výrazně maskulinní' }),
    ).toBeVisible();
    await expect(livePanel.getByText('Vaše pásmo')).toBeHidden();

    // Wrap backwards: index 0 -> Prev -> index 4 ("Výrazně femininní")
    const prevBtn = attractionCard.getByRole('button', {
      name: /Předchozí pásmo/i,
    });
    const nextBtn = attractionCard.getByRole('button', {
      name: /Další pásmo/i,
    });

    await prevBtn.click();
    await expect(
      livePanel.locator('h4').filter({ hasText: 'Výrazně femininní' }),
    ).toBeVisible();

    // Wrap forwards: index 4 -> Next -> index 0 ("Výrazně maskulinní")
    await nextBtn.click();
    await expect(
      livePanel.locator('h4').filter({ hasText: 'Výrazně maskulinní' }),
    ).toBeVisible();

    // Emulate @media print while still browsed away: user's matched band + "Vaše pásmo" MUST be restored
    await page.emulateMedia({ media: 'print' });
    await expect(
      livePanel.locator('h4').filter({ hasText: CENTER_BANDS_CS.attraction }),
    ).toBeVisible();
    await expect(livePanel.getByText('Vaše pásmo')).toBeVisible();
    await expect(
      livePanel.locator('h4').filter({ hasText: 'Výrazně maskulinní' }),
    ).toBeHidden();

    // Restore @media screen cleanly
    await page.emulateMedia({ media: 'screen' });
    await expect(
      livePanel.locator('h4').filter({ hasText: 'Výrazně maskulinní' }),
    ).toBeVisible();

    monitor.assertClean();
    monitor.detach();
  });

  test('T5-04: Sticky report anchor nav activates every section including tall #deep-dive-section, updates on scroll-up, and horizontally reveals active mobile link', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachPrivacyAndRuntimeMonitor(page);

    await gotoLanding(page);
    await startQuiz(page);
    await completeQuiz(page, uniformAnswers(0), 'keyboard');

    const activeNavLink = page.locator(
      '#report-anchor-nav a[aria-current="location"]',
    );
    await expect(activeNavLink).toHaveCount(1);
    await expect(activeNavLink).toHaveAttribute('href', '#persona-hero');

    const scrollSectionIntoViewBand = async (sectionId: string): Promise<void> => {
      await page.evaluate((id) => {
        const el = document.getElementById(id);
        if (!el) {
          throw new Error(`Missing section #${id} in #report-view`);
        }
        const rect = el.getBoundingClientRect();
        const absoluteTop = rect.top + window.scrollY;
        const targetY = Math.max(
          0,
          Math.round(absoluteTop - window.innerHeight * 0.18),
        );
        window.scrollTo({ top: targetY, behavior: 'auto' });
      }, sectionId);
    };

    const forwardSections = [
      'values-summary',
      'deep-dive-section',
      'priorities-section',
      'challenges-section',
      'insights-section',
    ] as const;

    for (const sectionId of forwardSections) {
      await scrollSectionIntoViewBand(sectionId);
      await expect(activeNavLink).toHaveCount(1);
      await expect(activeNavLink).toHaveAttribute('href', `#${sectionId}`);
    }

    // On narrow viewports where #report-anchor-nav overflows horizontally, the active
    // #insights-section link MUST be scrolled inside the visible horizontal bounds.
    const navOverflowsHorizontally = await page.evaluate(() => {
      const scroller = document.querySelector<HTMLElement>(
        '#report-anchor-nav > div',
      );
      if (!scroller) {
        return false;
      }
      return scroller.scrollWidth > scroller.clientWidth;
    });

    if (navOverflowsHorizontally) {
      await expect
        .poll(async () =>
          page.evaluate(() => {
            const nav = document.getElementById('report-anchor-nav');
            const active = nav?.querySelector<HTMLAnchorElement>(
              'a[href="#insights-section"][aria-current="location"]',
            );
            if (!nav || !active) {
              return false;
            }
            const navRect = nav.getBoundingClientRect();
            const linkRect = active.getBoundingClientRect();
            return (
              linkRect.left >= navRect.left - 2 &&
              linkRect.right <= navRect.right + 2
            );
          }),
        )
        .toBe(true);
    }

    // Verify scroll-up accuracy back through tall #deep-dive-section and #persona-hero
    await scrollSectionIntoViewBand('deep-dive-section');
    await expect(activeNavLink).toHaveAttribute('href', '#deep-dive-section');

    await page.evaluate(() => {
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
    await expect(activeNavLink).toHaveAttribute('href', '#persona-hero');

    monitor.assertClean();
    monitor.detach();
  });
});
