import { Lock } from 'lucide-react';
import { BlossomMark } from './BrandIllustrations';

export function Header() {
  return (
    <header className="border-b border-border-subtle bg-canvas print:border-b-0">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <BlossomMark className="h-8 w-8 shrink-0" />
          <div className="min-w-0">
            <span className="block truncate text-base font-bold leading-tight text-ink sm:text-lg">
              Intimní hodnoty
            </span>
            <span className="block truncate text-xs text-ink-muted">
              Sebepoznávací profil
            </span>
          </div>
        </div>

        <div className="no-print inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface-mint-strong px-3 py-1.5 text-xs font-bold text-brand-dark">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" focusable="false" />
          <span>100 % lokálně</span>
        </div>
      </div>
    </header>
  );
}
