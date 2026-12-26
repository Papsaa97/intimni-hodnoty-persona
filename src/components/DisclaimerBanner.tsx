import { Info, ShieldCheck } from 'lucide-react';

export interface DisclaimerBannerProps {
  id: 'landing-disclaimer' | 'report-disclaimer';
  variant: 'landing' | 'report';
}

export function DisclaimerBanner({ id, variant }: DisclaimerBannerProps) {
  if (variant === 'landing') {
    return (
      <section
        id={id}
        role="note"
        aria-label="Ne-diagnostické prohlášení"
        className="rounded-xl border border-border-warm bg-surface-footer p-5 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <Info
            className="mt-0.5 h-5 w-5 shrink-0 text-brand"
            aria-hidden="true"
            focusable="false"
          />
          <div className="min-w-0 space-y-1.5">
            <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
              Důležité upozornění
            </p>
            <p className="text-sm leading-relaxed text-ink-muted">
              Tento sebepoznávací test slouží výhradně pro sebereflexi a edukaci,
              nikoli jako klinická diagnostika, a nenahrazuje odbornou
              psychologickou, sexuologickou ani lékařskou péči. Veškeré odpovědi
              i výpočty probíhají 100 % lokálně ve vašem prohlížeči.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <footer
      id={id}
      className="print-avoid-break border-t border-border-subtle bg-surface-footer"
    >
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2">
              <Info
                className="h-4 w-4 shrink-0 text-brand"
                aria-hidden="true"
                focusable="false"
              />
              <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
                Důležité upozornění
              </p>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Tento report slouží výhradně pro sebereflexi a edukaci, nikoli jako
              klinická diagnostika, a nenahrazuje odbornou psychologickou,
              sexuologickou ani lékařskou péči. Výsledky vnímejte jako
              inspirativní podnět k otevřenému rozhovoru o souhlasu, hranicích a
              vzájemných potřebách.
            </p>
          </div>

          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-brand"
                aria-hidden="true"
                focusable="false"
              />
              <p className="text-xs font-bold tracking-[0.14em] text-brand uppercase">
                100 % soukromí
              </p>
            </div>
            <p className="text-sm leading-relaxed text-ink-muted">
              Veškeré vaše odpovědi, výpočty skóre i sestavení tohoto reportu
              proběhly 100 % lokálně přímo ve vašem prohlížeči. Žádná data z
              testu se nikam neodesílají ani neukládají na žádný server.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
