import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchableSelect } from '../../components/SearchableSelect';

describe('SearchableSelect', () => {
    it('mantém o foco e consome o primeiro Escape antes do modal', async () => {
        const select = vi.fn();
        const outer = vi.fn();
        render(<div onKeyDown={e => { if (e.key === 'Escape') outer(); }}>
            <SearchableSelect label="" placeholder="Buscar cliente" accentColor="" value="" onChange={select}
                options={[{ id: '1', name: 'Cliente teste' }]} />
        </div>);
        const trigger = screen.getByRole('button', { name: 'Buscar cliente' });
        await userEvent.click(trigger);
        expect(screen.getByRole('textbox', { name: 'Buscar cliente' })).toHaveFocus();
        await userEvent.keyboard('{Escape}');
        expect(outer).not.toHaveBeenCalled();
        expect(trigger).toHaveFocus();
        await userEvent.keyboard('{Enter}{Tab}{Enter}');
        expect(select).toHaveBeenCalledWith('1');
        expect(trigger).toHaveFocus();
        await userEvent.keyboard('{Escape}');
        expect(outer).toHaveBeenCalledOnce();
    });
});
