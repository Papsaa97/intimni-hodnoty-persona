import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  LayoutGrid,
  List,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { generateCrossAxisInsights } from '../lib/insights';
import {
  AXIS_IDS,
  type AssessmentReport,
  type AxisDefinition,
  type Persona,
} from '../types/assessment';
import { AxisDeepDiveSection } from './AxisDeepDiveSection';
import { AxisResultBar } from './AxisResultBar';
import { ChallengesSection } from './ChallengesSection';
import { CrossAxisInsightsSection } from './CrossAxisInsightsSection';
import { DisclaimerBanner } from './DisclaimerBanner';
import { PersonaHeroCard } from './PersonaHeroCard';
import { PersonasCatalogModal } from './PersonasCatalogModal';
import { PrioritiesSection } from './PrioritiesSection';

const REPORT_NAV_ITEMS = [
  { id: 'persona-hero', label: 'Vaše persona' },
  { id: 'values-summary', label: 'Přehled os' },
  { id: 'deep-dive-section', label: 'Hlubší pohled na osy' },
  { id: 'priorities-section', label: 'Hlavní priority' },
  { id: 'challenges-section', label: 'Výzvy a řešení' },
  { id: 'insights-section', label: 'Postřehy' },
] as const;

export interface ReportViewProps {
  report: AssessmentReport;
  axes: readonly AxisDefinition[];
  personas: readonly Persona[];
  isPersonasModalOpen: boolean;
  onOpenPersonasModal: () => void;
  onClosePersonasModal: () => void;
  onRestartTest: () => void;
}

export function ReportView({
  report,
  axes,
  personas,
  isPersonasModalOpen,
  onOpenPersonasModal,
  onClosePersonasModal,
  onRestartTest,
}: ReportViewProps) {
  const [activeSectionId, setActiveSectionId] = useState<string>('persona-hero');
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  const personasTriggerRef = useRef<HTMLButtonElement | null>(null);
  const navScrollerRef = useRef<HTMLDivElement | null>(null);

  const orderedAxes = useMemo(
    () =>
      AXIS_IDS.map((id) => axes.find((a) => a.id === id)).filter(
        (axis): axis is AxisDefinition => axis !== undefined,
      ),
    [axes],
  );

  const orderedAxisResults = useMemo(() => {
    const map = new Map(report.axes.map((r) => [r.axisId, r]));
    return AXIS_IDS.map((id) => map.get(id)).filter(
      (res): res is AssessmentReport['axes'][number] => res !== undefined,
    );
  }, [report.axes]);

  const crossAxisInsights = useMemo(
    () =>
      orderedAxes.length > 0
        ? generateCrossAxisInsights(
            report.profileVector,
            report.personaMatch,
            orderedAxes,
          )
        : [],
    [orderedAxes, report.personaMatch, report.profileVector],
  );

  const visibleNavItems = useMemo(
    () =>
      crossAxisInsights.length > 0
        ? REPORT_NAV_ITEMS
        : REPORT_NAV_ITEMS.filter((item) => item.id !== 'insights-section'),
    [crossAxisInsights.length],
  );

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.IntersectionObserver !== 'function'
    ) {
      return;
    }

    const intersectingIds = new Set<string>();

    const observer = new window.IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target?.id;
          if (!id) {
            continue;
          }
          if (entry.isIntersecting) {
            intersectingIds.add(id);
          } else {
            intersectingIds.delete(id);
          }
        }

        const nextActive = visibleNavItems.find((item) =>
          intersectingIds.has(item.id),
        );
        if (nextActive) {
          setActiveSectionId(nextActive.id);
        }
      },
      {
        rootMargin: '-20% 0px -65% 0px',
        threshold: 0,
      },
    );

    const targets = visibleNavItems
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);

    for (const el of targets) {
      observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, [report.completedAtIso, visibleNavItems]);

  useEffect(() => {
    const scroller = navScrollerRef.current;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth) {
      return;
    }

    const activeLink = scroller.querySelector<HTMLAnchorElement>(
      `a[href="#${activeSectionId}"]`,
    );
    if (!activeLink) {
      return;
    }

    const maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
    const centeredLeft =
      activeLink.offsetLeft - (scroller.clientWidth - activeLink.offsetWidth) / 2;
    const targetLeft = Math.min(maxScrollLeft, Math.max(0, centeredLeft));

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (typeof scroller.scrollTo === 'function') {
      try {
        scroller.scrollTo({
          left: targetLeft,
          behavior: prefersReduced ? 'auto' : 'smooth',
        });
        return;
      } catch {
        // Fallback to direct horizontal scrollLeft assignment below
      }
    }

    scroller.scrollLeft = targetLeft;
  }, [activeSectionId]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      try {
        window.print();
      } catch {
        // Ignore print errors in restricted/sandboxed environments
      }
    }
  };

  const handleScrollTop = () => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      try {
        window.scrollTo({
          top: 0,
          behavior: prefersReduced ? 'auto' : 'smooth',
        });
      } catch {
        try {
          window.scrollTo(0, 0);
        } catch {
          // Ignore scroll errors in restricted/non-DOM environments
        }
      }
    }
  };

  const { primary } = report.personaMatch;

  return (
    <main id="report-view" className="bg-canvas text-ink print:bg-white">
      {/* Full-bleed BlossomUp Mint Report Banner */}
      <div className="bg-surface-mint">
        <div className="mx-auto max-w-3xl px-4 py-5 text-center sm:px-6 sm:py-6">
          <p className="text-lg text-ink-banner sm:text-xl">
            <span className="font-normal">Test intimních hodnot </span>
            <strong className="font-bold">Report</strong>
          </p>
        </div>
      </div>

      {/* Sticky Horizontal Scrollable Anchor Sub-Nav (.no-print) */}
      <nav
        id="report-anchor-nav"
        aria-label="Navigace v reportu"
        className="no-print sticky top-0 z-30 border-b border-border-mint bg-surface-mint/95 backdrop-blur-sm"
      >
        <div
          ref={navScrollerRef}
          className="no-scrollbar relative mx-auto flex max-w-3xl items-center gap-1 overflow-x-auto px-3 py-2 sm:px-6"
        >
          <List
            className="mr-1 h-4 w-4 shrink-0 text-ink-banner"
            aria-hidden="true"
            focusable="false"
          />
          {visibleNavItems.map((item) => {
            const isActive = activeSectionId === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                aria-current={isActive ? 'location' : undefined}
                onClick={() => setActiveSectionId(item.id)}
                className={`shrink-0 whitespace-nowrap rounded-md border-b-2 px-2.5 py-1.5 text-xs transition-colors sm:text-sm ${
                  isActive
                    ? 'border-ink-banner font-bold text-ink-banner'
                    : 'border-transparent font-normal text-ink-banner/85 hover:text-ink-banner'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </div>
      </nav>

      {/* Main Editorial Report Flow */}
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:space-y-10 sm:px-6 sm:py-10">
        {/* Section 1: Persona Hero Card */}
        <PersonaHeroCard
          personaMatch={report.personaMatch}
          axisResults={orderedAxisResults}
        />

        {/* Section 2: 5 Framed-Pastel Bipolar Axes Card */}
        <section
          id="values-summary"
          aria-labelledby="values-summary-heading"
          className="rounded-xl bg-surface-mint p-5 sm:p-7"
        >
          <h2
            id="values-summary-heading"
            className="text-center text-xl font-bold text-ink sm:text-2xl"
          >
            Přehled vašich intimních hodnot
          </h2>
          <p className="mt-1.5 text-center text-sm text-ink-banner">
            Vaše vyvážení mezi oběma póly u každé z pěti os (součet vždy dává
            100 %).
          </p>

          <div className="mt-6 divide-y divide-border-mint">
            {orderedAxes.map((axis) => {
              const result = orderedAxisResults.find(
                (r) => r.axisId === axis.id,
              );
              if (!result) {
                return null;
              }
              return (
                <AxisResultBar key={axis.id} axis={axis} result={result} />
              );
            })}
          </div>
        </section>

        {/* Section 3: Deep Dive into the Axes */}
        <AxisDeepDiveSection
          axes={orderedAxes}
          axisResults={orderedAxisResults}
          completedAtIso={report.completedAtIso}
        />

        {/* Section 4: Priorities */}
        <PrioritiesSection priorities={primary.priorities} />

        {/* Section 5: Challenges & Solutions (ALL visible on screen & print) */}
        <ChallengesSection
          challengesAndSolutions={primary.challengesAndSolutions}
        />

        {/* Section 6: Deterministic Cross-Axis Insights */}
        <CrossAxisInsightsSection insights={crossAxisInsights} />

        {/* Report Action Bar (.no-print) */}
        <section
          aria-label="Akce s reportem"
          className="no-print flex flex-wrap items-center justify-center gap-3 rounded-xl border border-border-subtle bg-surface-nested p-5"
        >
          <button
            id="print-report-btn"
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-cta px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-cta-hover"
          >
            <Printer
              className="h-4 w-4"
              aria-hidden="true"
              focusable="false"
            />
            <span>Stáhnout / Vytisknout PDF</span>
          </button>

          <button
            ref={personasTriggerRef}
            id="show-personas-btn"
            type="button"
            onClick={onOpenPersonasModal}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-mint bg-surface-mint px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-surface-mint-inner"
          >
            <LayoutGrid
              className="h-4 w-4"
              aria-hidden="true"
              focusable="false"
            />
            <span>Přehled všech 12 person</span>
          </button>

          <button
            id="restart-test-btn"
            type="button"
            onClick={onRestartTest}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-nested bg-white px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-surface-blush"
          >
            <RotateCcw
              className="h-4 w-4"
              aria-hidden="true"
              focusable="false"
            />
            <span>Zopakovat test</span>
          </button>
        </section>
      </div>

      {/* Mandatory Full-Bleed Non-Diagnostic Footer (ALWAYS visible on screen & print) */}
      <DisclaimerBanner id="report-disclaimer" variant="report" />

      {/* Sage Floating Back-to-Top FAB (.no-print, #072638 on #67AA90 = 5.75:1 AA) */}
      {showBackToTop ? (
        <button
          type="button"
          onClick={handleScrollTop}
          aria-label="Zpět na začátek reportu"
          className="no-print shadow-fab fixed right-4 bottom-4 z-40 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-fab-sage text-ink transition-transform hover:scale-105 sm:right-6 sm:bottom-6"
        >
          <ArrowUp className="h-5 w-5" aria-hidden="true" focusable="false" />
        </button>
      ) : null}

      {/* All 12 Personas Modal */}
      <PersonasCatalogModal
        isOpen={isPersonasModalOpen}
        personas={personas}
        primaryPersonaId={primary.id}
        rankedMatches={report.personaMatch.rankedMatches}
        onClose={onClosePersonasModal}
        triggerRef={personasTriggerRef}
      />
    </main>
  );
}
