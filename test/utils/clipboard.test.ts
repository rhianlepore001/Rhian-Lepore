import { describe, expect, it, vi } from 'vitest';
import { copyTextToClipboard } from '../../utils/clipboard';

describe('cópia de link dentro do diálogo', () => {
  it.each([true, false])('mantém o foco e remove o texto temporário mesmo com falha (sucesso %s)', async ok => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    const trigger = document.createElement('button');
    dialog.appendChild(trigger);
    document.body.appendChild(dialog);
    trigger.focus();
    const previous = Object.getOwnPropertyDescriptor(document, 'execCommand');
    const command = vi.fn(() => {
      if (!ok) throw new Error('clipboard unavailable');
      return dialog.contains(document.activeElement) && document.activeElement instanceof HTMLTextAreaElement;
    });
    try {
      Object.defineProperty(document, 'execCommand', { configurable: true, value: command });
      expect(await copyTextToClipboard('https://example.invalid/#/book/teste')).toBe(ok);
      expect(command).toHaveBeenCalledWith('copy');
      expect(dialog.querySelector('textarea')).toBeNull();
      expect(document.activeElement).toBe(trigger);
    } finally {
      if (previous) Object.defineProperty(document, 'execCommand', previous);
      else Reflect.deleteProperty(document, 'execCommand');
      dialog.remove();
    }
  });
});
