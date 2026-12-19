/**
 * Remove tokens sensíveis de URLs (convite, avaliação, tokens/códigos de auth e
 * JWTs) antes de gravar em logs ou relatos de bug. Vale para a query normal,
 * fragmento puro (#access_token=...) e query dentro do hash (/#/register?...).
 */
const REVIEW_TOKEN_RE = /(\/avaliar\/)[^/?&#\s]+/gi;
const SENSITIVE_PARAM_RE = /([?&#](?:invite|access_token|refresh_token|provider_token|provider_refresh_token|token_hash|token|code)=)[^&#\s]*/gi;
const JWT_RE = /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g;

export function redactInviteToken(value: string): string {
    if (!value) return value;
    return value
        .replace(SENSITIVE_PARAM_RE, '$1[redacted]')
        .replace(REVIEW_TOKEN_RE, '$1[redacted]')
        .replace(JWT_RE, '[redacted-jwt]');
}
