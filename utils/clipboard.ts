/** Copia texto com Clipboard API e fallback para execCommand (iOS/Safari). */
export async function copyTextToClipboard(text: string): Promise<boolean> {
    if (!text) return false;

    try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // segue para o fallback
    }

    try {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.setAttribute('readonly', '');
        textArea.style.position = 'fixed';
        textArea.style.left = '-9999px';
        textArea.style.top = '0';
        const previous = document.activeElement;
        const container = previous?.closest('[role="dialog"], dialog[open]') ?? document.body;
        container.appendChild(textArea);
        try {
            textArea.focus({ preventScroll: true });
            textArea.select();
            return document.execCommand('copy');
        } finally {
            textArea.remove();
            if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
        }
    } catch {
        return false;
    }
}
