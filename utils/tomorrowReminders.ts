import { clientCancelCta, readCancelCutoffHours } from './clientCancelCutoff';
import { formatTimeInTimeZone, getZonedParts } from './businessTimezone';
import {
  buildWhatsAppLink,
  renderWhatsAppTemplate,
  whatsAppNumberPath,
  type WhatsAppRegion,
  type WhatsAppTemplateOverride,
  type WhatsAppTheme,
} from './whatsappTemplates';

const pad = (value: number) => String(value).padStart(2, '0');

export function whatsAppPathDigits(
  phone: string | null | undefined,
  region: WhatsAppRegion,
): string | null {
  const raw = String(phone ?? '').trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  const ddi = region === 'PT' ? '351' : '55';
  const maximumNationalLength = region === 'PT' ? 9 : 11;
  const minimumNationalLength = region === 'PT' ? 9 : 10;
  const international = (raw.startsWith('+') && digits.length > 6)
    || (raw.startsWith('00') && digits.length > maximumNationalLength + 2);
  const path = whatsAppNumberPath(raw, region);
  if (!international) {
    const national = path.startsWith(ddi) ? path.slice(ddi.length) : path;
    if (national.length < minimumNationalLength || national.length > maximumNationalLength) return null;
  }
  if (path.length < 8 || path.length > 15) return null;
  return path;
}

export function hasWhatsAppNumber(phone: string | null | undefined, region: WhatsAppRegion): boolean {
  return whatsAppPathDigits(phone, region) !== null;
}

export function reminderAudience(input: {
  clientName: string;
  attendeeName?: string | null;
  dependentId?: string | null;
}): { cliente: string; atendido: string; paraQuem: string } {
  const cliente = input.clientName.trim() || 'Cliente';
  const attendee = input.attendeeName?.trim() ?? '';
  const other = attendee.length > 0 && (Boolean(input.dependentId) || attendee !== cliente);
  return {
    cliente,
    atendido: other ? attendee : cliente,
    paraQuem: other ? ` para ${attendee}` : '',
  };
}

function wallClock(iso: string, timeZone: string): string {
  const parts = getZonedParts(iso, timeZone);
  return `${pad(parts.day)}/${pad(parts.month)} às ${pad(parts.hour)}:${pad(parts.minute)}`;
}

function reminderDate(iso: string, timeZone: string): string {
  const parts = getZonedParts(iso, timeZone);
  return `${pad(parts.day)}/${pad(parts.month)}/${parts.year}`;
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || 'Cliente';
}

function tidyReminder(text: string): string {
  return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Frase do link da Minha Área. Só entra se o cliente ainda pode remarcar ou
 * cancelar. O horário do "até" é o atendimento menos o prazo do salão.
 */
export function buildReminderManageLine(input: {
  origin: string;
  slug?: string | null;
  enableSelfRescheduling?: boolean | null;
  cutoffHours?: number | null;
  appointmentTime: string;
  timeZone: string;
  now?: Date;
  status?: string;
}): string {
  const slug = (input.slug ?? '').trim();
  if (!slug || !Number.isFinite(new Date(input.appointmentTime).getTime())) return '';
  const allowReschedule = input.enableSelfRescheduling !== false;
  const cutoff = readCancelCutoffHours(input.cutoffHours);
  const canCancel = clientCancelCta({
    status: (input.status ?? 'confirmed').toLowerCase(),
    appointmentTime: input.appointmentTime,
    cutoffHours: cutoff,
    now: input.now,
  }) === 'cancel';
  if (!allowReschedule && !canCancel) return '';
  const url = `${input.origin.replace(/\/$/, '')}/#/minha-area/${encodeURIComponent(slug)}`;
  if (!canCancel) return `Se precisar remarcar, acesse este link: ${url}`;
  const pending = (input.status ?? '').trim().toLowerCase() === 'pending';
  const appointmentMs = new Date(input.appointmentTime).getTime();
  const deadlineMs = pending ? appointmentMs : appointmentMs - Math.max(0, cutoff) * 3_600_000;
  const when = wallClock(new Date(deadlineMs).toISOString(), input.timeZone);
  const verb = allowReschedule ? 'remarcar ou cancelar' : 'cancelar';
  return `Se precisar ${verb}, acesse este link até ${when}: ${url}`;
}

export function buildTomorrowReminderMessage(input: {
  theme: WhatsAppTheme;
  region: WhatsAppRegion;
  clientName: string;
  clientPhone?: string | null;
  dependentId?: string | null;
  attendeeName?: string | null;
  service?: string | null;
  professionalName?: string | null;
  businessName: string;
  appointmentTime: string;
  timeZone: string;
  template?: WhatsAppTemplateOverride | null;
  manageLine?: string;
}): { hasWhatsApp: false; disabled?: boolean } | { hasWhatsApp: true; phoneDigits: string; url: string; message: string } {
  if (input.template?.enabled === false) return { hasWhatsApp: false, disabled: true };
  const phoneDigits = whatsAppPathDigits(input.clientPhone, input.region);
  if (!phoneDigits || !Number.isFinite(new Date(input.appointmentTime).getTime())) {
    return { hasWhatsApp: false };
  }
  const audience = reminderAudience(input);
  const message = tidyReminder(renderWhatsAppTemplate(
    'appointment_reminder',
    input.theme,
    {
      cliente: audience.cliente,
      primeiro_nome: firstName(audience.cliente),
      atendido: audience.atendido,
      para_quem: audience.paraQuem,
      data: reminderDate(input.appointmentTime, input.timeZone),
      hora: formatTimeInTimeZone(input.appointmentTime, input.timeZone),
      servico: input.service?.trim() || 'seu atendimento',
      profissional: input.professionalName?.trim() || 'a equipe',
      estabelecimento: input.businessName.trim() || 'o salão',
      link_gerenciar: input.manageLine?.trim() || '',
    },
    undefined,
    input.template ?? undefined,
  ));
  return {
    hasWhatsApp: true,
    phoneDigits,
    message,
    url: buildWhatsAppLink(String(input.clientPhone), input.region, message || undefined),
  };
}

export function reminderProgress(rows: readonly { hasWhatsApp: boolean; reminded: boolean }[]): {
  reminded: number;
  total: number;
  label: string | null;
  allReminded: boolean;
} {
  const eligible = rows.filter((row) => row.hasWhatsApp);
  const reminded = eligible.filter((row) => row.reminded).length;
  const total = eligible.length;
  return {
    reminded,
    total,
    label: total > 0 ? `${reminded} de ${total} lembrados` : null,
    allReminded: total > 0 && reminded === total,
  };
}
