import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BugReportModal } from '../../components/BugReportModal';
import { captureContext, createBugReport, uploadBugScreenshot } from '../../lib/bugReport';

vi.mock('focus-trap-react', () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner' }, companyId: 'company', userType: 'barber' }) }));
vi.mock('../../contexts/UIContext', () => ({ useUI: () => ({ setModalOpen: vi.fn() }) }));
vi.mock('../../lib/supabase', () => ({ supabase: {} }));
vi.mock('../../components/ui', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('../../components/ScreenshotAnnotator', () => ({ ScreenshotAnnotator: () => <div /> }));
vi.mock('../../lib/bugReport', async (orig) => ({
  ...await orig<typeof import('../../lib/bugReport')>(),
  createBugReport: vi.fn().mockResolvedValue({ id: 'id', error: null }),
  uploadBugScreenshot: vi.fn().mockResolvedValue({ path: 'image.png' }),
}));

describe('privacidade do reporte manual', () => {
  beforeEach(() => vi.clearAllMocks());
  it.each([false, true])('envia imagem somente se a opção estiver marcada (%s)', async include => {
    const context = { ...captureContext(), url: 'https://example.invalid/#/clientes/abc?search=nome',
      search: '?search=nome', hash: '#/clientes/abc?search=nome', route: '#/clientes/abc', consoleErrors: ['privado'] };
    render(<BugReportModal reportType="bug" screenshot="imagem" capturedContext={context} onClose={vi.fn()} />);
    const consent = screen.getByRole('checkbox', { name: /Enviar esta imagem/ });
    expect(consent).not.toBeChecked();
    fireEvent.click(consent);
    if (!include) fireEvent.click(consent);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    await waitFor(() => expect(createBugReport).toHaveBeenCalledOnce());
    expect(uploadBugScreenshot).toHaveBeenCalledTimes(include ? 1 : 0);
    expect(createBugReport).toHaveBeenCalledWith(expect.objectContaining({
      screenshotPath: include ? 'image.png' : null,
      context: expect.objectContaining({ route: '#/clientes', hash: '#/clientes', search: '', consoleErrors: [] }),
    }));
    expect(JSON.stringify(vi.mocked(createBugReport).mock.calls[0])).not.toMatch(/abc|search=nome|privado/);
  });
});
