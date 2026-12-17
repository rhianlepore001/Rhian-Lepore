import React from 'react';
import { Ban } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

export interface AgendaCreateChoiceProps {
  open: boolean;
  onClose: () => void;
  onBlockAgenda: () => void;
  canBlock: boolean;
  children: React.ReactNode;
}

export const AgendaCreateChoice: React.FC<AgendaCreateChoiceProps> = ({
  open,
  onClose,
  onBlockAgenda,
  canBlock,
  children,
}) => (
  <Modal open={open} onClose={onClose} title="Opções da agenda" size="sm">
    <div className="grid gap-2" data-testid="agenda-create-choice">
      {children}
      {canBlock && (
        <Button variant="secondary" icon={<Ban />} onClick={onBlockAgenda} data-testid="agenda-choice-block">
          Bloquear agenda
        </Button>
      )}
    </div>
  </Modal>
);
