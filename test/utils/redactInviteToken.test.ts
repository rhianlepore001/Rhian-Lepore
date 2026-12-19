/**
 * O token do convite (&invite=) não pode ir para logs nem para o relato de bug.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { redactInviteToken } from '@/utils/redactUrl';
import { captureContext } from '@/lib/bugReport';

const TOKEN = 'ab'.repeat(32);
const INVITE_URL = `https://app.example.com/#/register?company=c1&member=m1&invite=${TOKEN}`;

describe('redactInviteToken', () => {
    it('oculta a credencial de avaliação em URLs e hashes', () => {
        expect(redactInviteToken('https://app.example.com/#/avaliar/70deac24-8742-4704-8b63-5ee69d6510cd?origem=agenda'))
            .toBe('https://app.example.com/#/avaliar/[redacted]?origem=agenda');
    });

    it('troca o valor de invite= e mantém o resto do link', () => {
        expect(redactInviteToken(INVITE_URL)).toBe('https://app.example.com/#/register?company=c1&member=m1&invite=[redacted]');
        expect(redactInviteToken(`/#/register?invite=${TOKEN}&company=c1`)).toBe('/#/register?invite=[redacted]&company=c1');
        expect(redactInviteToken('https://app.example.com/#/agenda')).toBe('https://app.example.com/#/agenda');
        expect(redactInviteToken('')).toBe('');
    });

    it('não mexe em parâmetros parecidos (ex.: invited=)', () => {
        expect(redactInviteToken('/x?invited=1&invite=abc')).toBe('/x?invited=1&invite=[redacted]');
    });

    it('oculta tokens/códigos de auth e JWTs em query e fragmento', () => {
        const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';
        const url = `https://app.example.com/?code=pkce123&token_hash=hash456#access_token=${jwt}&refresh_token=ref789&type=signup`;
        const redacted = redactInviteToken(url);
        expect(redacted).not.toContain('pkce123');
        expect(redacted).not.toContain('hash456');
        expect(redacted).not.toContain('ref789');
        expect(redacted).not.toContain(jwt);
        expect(redacted).toContain('code=[redacted]');
        expect(redacted).toContain('token_hash=[redacted]');
        expect(redacted).toContain('access_token=[redacted]');
        expect(redacted).toContain('refresh_token=[redacted]');
        expect(redactInviteToken(`erro com ${jwt}`)).toBe('erro com [redacted-jwt]');
    });
});

describe('relato de bug sem o token', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        window.history.replaceState(null, '', `/?invite=${TOKEN}#/register?company=c1&member=m1&invite=${TOKEN}`);
    });

    it('captureContext redige route, search, hash e url', () => {
        const ctx = captureContext();
        const all = [ctx.route, ctx.search, ctx.hash, ctx.url].join(' ');
        expect(all).not.toContain(TOKEN);
        expect(ctx.url).toContain('invite=[redacted]');
        expect(ctx.hash).toContain('member=m1');
    });
});
