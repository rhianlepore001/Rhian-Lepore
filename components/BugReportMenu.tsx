import React, { useEffect, useRef } from 'react';
import { isDemoMode } from '../lib/demo/mode';
import { createPortal } from 'react-dom';
import { Bug, Lightbulb, MessageCircle } from 'lucide-react';
import { useBrutalTheme } from '../hooks/useBrutalTheme';

interface BugReportMenuProps {
  onClose: () => void;
  onReportBug: () => void;
  onSuggestIdea: () => void;
  onContactSupport: () => void;
}

interface MenuOption {
  key: 'bug' | 'idea' | 'support';
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export const BugReportMenu: React.FC<BugReportMenuProps> = ({
  onClose,
  onReportBug,
  onSuggestIdea,
  onContactSupport,
}) => {
  const { classes, colors, accent, radius } = useBrutalTheme();

  const demo = isDemoMode();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
  }, []);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const target = {
      ArrowDown: (index + 1) % items.length,
      ArrowUp: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key];

    if (target !== undefined) {
      event.preventDefault();
      items[target].focus();
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      onClose();
    }
  };

  const options: MenuOption[] = [
    {
      key: 'bug',
      title: 'Reportar problema',
      description: 'Conte o que aconteceu e em qual tela.',
      icon: Bug,
      onSelect: onReportBug,
    },
    {
      key: 'idea',
      title: 'Sugerir melhoria',
      description: 'Conte o que facilitaria seu trabalho.',
      icon: Lightbulb,
      onSelect: onSuggestIdea,
    },
    {
      key: 'support',
      title: 'Falar com suporte',
      description: 'Tire suas dúvidas pelo WhatsApp.',
      icon: MessageCircle,
      onSelect: onContactSupport,
    },
  ];

  const content = (
    <>
      <div
        data-bug-report-chrome
        className="fixed inset-0 z-[79]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        data-bug-report-chrome
        ref={menuRef}
        onKeyDown={onKeyDown}
        className={[
          'fixed right-3 top-[calc(4rem+var(--safe-top))] z-[80] w-[min(20rem,calc(100vw-1.5rem))]',
          'md:right-6 md:top-[calc(6rem+var(--safe-top))]',
          classes.card,
          'p-2',
          'animate-in fade-in slide-in-from-top-2 duration-200',
        ].join(' ')}
      >
        <div className="flex flex-col gap-1 max-h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-8rem)] overflow-y-auto overscroll-contain p-1">
          {demo && (
            <p id="help-demo-note" role="note" className={`p-3 text-sm ${colors.text}`}>
              Na simulação, o envio de mensagens e o contato com o suporte estão desativados.
            </p>
          )}
          <div
            role="menu"
            aria-describedby={demo ? 'help-demo-note' : undefined}
            aria-label="Ajuda e reportar problema"
            className="flex flex-col gap-1"
          >
            {options.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  aria-disabled={demo || undefined}
                  onClick={demo ? undefined : option.onSelect}
                  className={[
                    'group flex items-start gap-3 w-full text-left p-3',
                    radius.card,
                    'transition-colors duration-150',
                    demo ? 'cursor-default' : `cursor-pointer ${colors.surfaceHover}`,
                    `hover:border-[var(--color-accent-border)] border border-transparent`,
                  ].join(' ')}
                >
                  <span
                    className={[
                      'shrink-0 inline-flex items-center justify-center w-9 h-9',
                      accent.bgDim,
                      accent.text,
                      radius.button,
                    ].join(' ')}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className={`block text-sm font-semibold ${colors.text}`}>
                      {option.title}
                    </span>
                    <span className={`block text-xs leading-snug ${colors.textMuted}`}>
                      {option.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(content, document.querySelector('[data-panel]') ?? document.body);
};