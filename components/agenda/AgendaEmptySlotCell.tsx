import React from 'react';
import { Plus } from 'lucide-react';

interface AgendaEmptySlotCellProps {
  time: string;
  professionalName: string;
  onClick: () => void;
  className?: string;
  /**
   * Horário liberado por falta/cancelamento: o card do registro fica à
   * esquerda e o "+" ocupa só a faixa da direita.
   */
  compact?: boolean;
}

/**
 * Célula vazia da grade da Agenda — hover com "+" e clique abre
 * novo agendamento já com profissional + horário.
 */
export const AgendaEmptySlotCell: React.FC<AgendaEmptySlotCellProps> = ({
  time,
  professionalName,
  onClick,
  className = '',
  compact = false,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Novo agendamento às ${time} com ${professionalName}`}
      data-freed-slot={compact ? 'true' : undefined}
      className={`group/slot absolute ${compact ? 'inset-y-0 right-0 w-1/2 md:w-[40%]' : 'inset-0'} flex items-center justify-center
        transition-colors duration-200 ease-out
        hover:bg-[var(--color-accent-dim)]
        focus-visible:outline-none focus-visible:bg-[var(--color-accent-dim)]
        focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-theme-accent
        active:bg-[var(--color-accent-dim)]
        ${className}`}
    >
      <span
        className="pointer-events-none flex items-center justify-center w-7 h-7 rounded-full
          border border-dashed border-[var(--color-divider)]
          text-[var(--color-text-muted)]
          opacity-100
          transition-all duration-200 ease-out
          group-hover/slot:opacity-100
          group-hover/slot:border-theme-accent group-hover/slot:text-theme-accent
          group-hover/slot:bg-theme-accent/15
          group-focus-visible/slot:opacity-100
          group-focus-visible/slot:border-theme-accent group-focus-visible/slot:text-theme-accent
          group-active/slot:scale-95"
        aria-hidden
      >
        <Plus className="w-4 h-4" />
      </span>
    </button>
  );
};
