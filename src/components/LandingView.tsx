import { ArrowRight, Clock, ShieldCheck, Sparkles } from 'lucide-react';
import { AXIS_IDS, type AxisDefinition } from '../types/assessment';
import { DynamicIcon } from './BrandIllustrations';
import { DisclaimerBanner } from './DisclaimerBanner';

export interface LandingViewProps {
  axes: readonly AxisDefinition[];
  onStartTest: () => void;
}

export function LandingView({ axes, onStartTest }: LandingViewProps) {
  const orderedAxes = AXIS_IDS.map((id) => axes.find((a) => a.id === id)).filter(
    (axis): axis is AxisDefinition => axis !== undefined,
  );

  return (
    <main id="landing-view" className="bg-canvas text-ink">
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero Card */}
        <section className="rounded-2xl bg-surface-hero px-6 py-8 text-center sm:px-10 sm:py-12">
          <p className="text-xs font-bold tracking-[0.18em] text-brand uppercase">
            Sebepoznávací test intimních hodnot
          </p>
          <h1 className="mx-auto mt-3 max-w-2xl text-2xl font-bold text-ink sm:text-4xl">
            Poznejte své intimní hodnoty a styl blízkosti
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-ink-body">
            V klidu, otevřeně a bez hodnotících nálepek prozkoumejte, co vás v
            intimitě přirozeně nabíjí. Získáte přehled 5 bipolárních os, svou
            výslednou personu a praktické podněty pro vědomou komunikaci o
            souhlasu a hranicích.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 text-sm font-bold text-ink">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5">
              <Clock
                className="h-4 w-4 text-brand"
                aria-hidden="true"
                focusable="false"
              />
              <span>cca 5 minut</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5">
              <Sparkles
                className="h-4 w-4 text-brand"
                aria-hidden="true"
                focusable="false"
              />
              <span>40 krátkých tvrzení</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5">
              <ShieldCheck
                className="h-4 w-4 text-brand"
                aria-hidden="true"
                focusable="false"
              />
              <span>12 person &amp; PDF report</span>
            </span>
          </div>

          <div className="mt-8">
            <button
              id="start-test-btn"
              type="button"
              onClick={onStartTest}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-cta px-8 py-3.5 text-base font-bold text-white transition-colors hover:bg-cta-hover"
            >
              <span>Spustit test</span>
              <ArrowRight
                className="h-5 w-5"
                aria-hidden="true"
                focusable="false"
              />
            </button>
          </div>
        </section>

        {/* Privacy Notice */}
        <section
          id="landing-privacy-notice"
          aria-label="Ochrana soukromí"
          className="rounded-xl bg-surface-mint p-5 sm:p-6"
        >
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-brand-dark"
              aria-hidden="true"
              focusable="false"
            />
            <div className="min-w-0 space-y-1">
              <h2 className="text-base font-bold text-ink">
                100 % soukromí přímo ve vašem prohlížeči
              </h2>
              <p className="text-sm leading-relaxed text-ink">
                Veškeré vaše odpovědi, výpočty i generování výsledného reportu
                probíhají výhradně lokálně ve vašem prohlížeči. Žádná data z
                testu se nikam neodesílají ani neukládají.
              </p>
            </div>
          </div>
        </section>

        {/* 5 Axes Overview */}
        <section aria-labelledby="landing-axes-heading" className="space-y-4">
          <div className="space-y-1">
            <h2
              id="landing-axes-heading"
              className="text-xl font-bold text-ink sm:text-2xl"
            >
              5 os vašeho intimního profilu
            </h2>
            <p className="text-sm text-ink-muted">
              Každá osa ukazuje přirozené spektrum mezi dvěma rovnocennými póly —
              žádná strana není lepší ani horší.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {orderedAxes.map((axis, idx) => (
              <article
                key={axis.id}
                data-axis-preview={axis.id}
                className={`min-w-0 rounded-xl border border-border-nested p-5 ${
                  idx % 2 === 0 ? 'bg-surface-blush' : 'bg-surface-rose'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: axis.leftPole.colorHex }}
                  >
                    <DynamicIcon name={axis.icon} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold leading-snug text-ink">
                      {axis.name}
                    </h3>
                    <p className="mt-0.5 text-xs font-bold text-ink-muted">
                      {axis.leftPole.shortLabel} ↔ {axis.rightPole.shortLabel}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-body">
                  {axis.summary}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Mandatory Non-Diagnostic Disclaimer */}
        <DisclaimerBanner id="landing-disclaimer" variant="landing" />
      </div>
    </main>
  );
}
