import { useEffect, useRef, type MouseEvent, type RefObject } from 'react';
import { X } from 'lucide-react';
import type { Persona, PersonaRankedMatch } from '../types/assessment';
import { DynamicIcon } from './BrandIllustrations';

export interface PersonasCatalogModalProps {
  isOpen: boolean;
  personas: readonly Persona[];
  primaryPersonaId: string;
  rankedMatches: readonly PersonaRankedMatch[];
  onClose: () => void;
  triggerRef?: RefObject<HTMLButtonElement | null>;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function PersonasCatalogModal({
  isOpen,
  personas,
  primaryPersonaId,
  rankedMatches,
  onClose,
  triggerRef,
}: PersonasCatalogModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (closeBtnRef.current) {
      closeBtnRef.current.focus();
    } else if (dialogRef.current) {
      dialogRef.current.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        );
        if (focusables.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!dialogRef.current.contains(document.activeElement)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }
        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            document.activeElement === dialogRef.current
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;

      const returnTarget =
        triggerRef?.current && triggerRef.current.isConnected
          ? triggerRef.current
          : previouslyFocusedRef.current &&
              previouslyFocusedRef.current.isConnected
            ? previouslyFocusedRef.current
            : null;
      returnTarget?.focus();
    };
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen) {
    return null;
  }

  const matchPercentMap = new Map(
    rankedMatches.map((m) => [m.persona.id, m.matchPercent]),
  );

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      data-testid="personas-modal-backdrop"
      onClick={handleBackdropClick}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-3 sm:p-6"
    >
      <div
        ref={dialogRef}
        id="personas-catalog-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="personas-catalog-title"
        tabIndex={-1}
        className="shadow-elevated flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white text-ink"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle px-5 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0">
            <h2
              id="personas-catalog-title"
              className="text-xl font-bold text-ink sm:text-2xl"
            >
              Přehled všech 12 person
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Prohlédněte si všech 12 archetypů intimních hodnot. Vaše výsledná
              persona je zvýrazněna.
            </p>
          </div>

          <button
            ref={closeBtnRef}
            id="close-personas-modal-btn"
            type="button"
            aria-label="Zavřít přehled person"
            onClick={onClose}
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-nested px-3.5 py-2 text-sm font-bold text-ink transition-colors hover:bg-surface-blush"
          >
            <span>Zavřít</span>
            <X className="h-4 w-4" aria-hidden="true" focusable="false" />
          </button>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Seznam všech 12 person"
          className="overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-dark"
        >
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {personas.map((persona) => {
              const isMatched = persona.id === primaryPersonaId;
              const percent = matchPercentMap.get(persona.id);

              return (
                <article
                  key={persona.id}
                  data-persona-card={persona.id}
                  data-matched={isMatched ? 'true' : 'false'}
                  className={`min-w-0 rounded-xl p-4 sm:p-5 ${
                    isMatched
                      ? 'border-2 border-brand bg-surface-mint-strong/60'
                      : 'border border-border-nested bg-surface-nested'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                        style={{ backgroundColor: persona.accentColor }}
                      >
                        <DynamicIcon name={persona.icon} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold leading-snug text-ink">
                          {persona.name}
                        </h3>
                        <p className="text-xs text-ink-muted">
                          {persona.subtitle}
                        </p>
                      </div>
                    </div>

                    {percent !== undefined && (
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums text-ink">
                        {percent} %
                      </span>
                    )}
                  </div>

                  {isMatched && (
                    <div className="mt-2.5">
                      <span className="inline-flex items-center rounded-full bg-pill-active px-2.5 py-0.5 text-xs font-bold text-brand-dark">
                        Vaše persona
                      </span>
                    </div>
                  )}

                  <p className="mt-2.5 text-sm leading-relaxed text-ink-body">
                    {persona.profileSummary}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
