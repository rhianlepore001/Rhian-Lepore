import { describe, expect, it } from 'vitest';
import { validateWhatsAppTemplate } from '@/utils/whatsappTemplateEditor';
import {
  buildReminderManageLine,
  buildTomorrowReminderMessage,
  hasWhatsAppNumber,
  reminderProgress,
  selectTomorrowReminders,
  whatsAppPathDigits,
  type TomorrowReminderCandidate,
} from '@/utils/tomorrowReminders';

const NOW = new Date('2026-12-01T22:30:00.000Z');
const SP = 'America/Sao_Paulo';
const LISBON = 'Europe/Lisbon';

function row(partial: Partial<TomorrowReminderCandidate> & Pick<TomorrowReminderCandidate, 'id' | 'appointmentTime'>): TomorrowReminderCandidate {
  return {
    status: 'Confirmed',
    clientName: 'Ana Cliente',
    clientPhone: '11988880001',
    service: 'Corte e barba',
    professionalId: 'pro-1',
    professionalName: 'Dani',
    ...partial,
  };
}

describe('selectTomorrowReminders', () => {
  const tomorrowSp = '2026-12-02T18:00:00.000Z';
  const lateTonightSp = '2026-12-02T02:30:00.000Z';
  const todaySp = '2026-12-01T15:00:00.000Z';
  const afterTomorrow = '2026-12-03T15:00:00.000Z';

  const rows: TomorrowReminderCandidate[] = [
    row({ id: 'amanha', appointmentTime: tomorrowSp }),
    row({ id: 'hoje', appointmentTime: todaySp }),
    row({ id: 'depois', appointmentTime: afterTomorrow }),
    row({ id: 'borda-sp', appointmentTime: lateTonightSp }),
    row({ id: 'pendente', appointmentTime: tomorrowSp, status: 'Pending', clientName: 'Caio' }),
    row({ id: 'cancelado', appointmentTime: tomorrowSp, status: 'Cancelled', clientName: 'Cancelado' }),
    row({ id: 'feito', appointmentTime: tomorrowSp, status: 'Completed' }),
    row({ id: 'falta', appointmentTime: tomorrowSp, status: 'NoShow' }),
    row({ id: 'falta-snake', appointmentTime: tomorrowSp, status: 'no_show' }),
    row({ id: 'fila', appointmentTime: tomorrowSp, origin: 'queue', clientName: 'Fila' }),
    row({ id: 'pedido', appointmentTime: tomorrowSp, onlineRequest: true, status: 'pending', clientName: 'Pedido Pendente' }),
    row({ id: 'colega', appointmentTime: tomorrowSp, professionalId: 'pro-2', clientName: 'Bia', professionalName: 'Lia' }),
    row({ id: 'invalido', appointmentTime: 'não-é-data' }),
  ];

  it('fica no dia seguinte do fuso do estabelecimento e só com quem vai atender', () => {
    const ids = selectTomorrowReminders(rows, {
      timeZone: SP,
      now: NOW,
      viewer: { role: 'owner', scope: 'none' },
    }).map((item) => item.id);
    expect(ids).toEqual(['amanha', 'colega', 'pendente']);
    expect(ids).not.toContain('borda-sp');
    expect(ids).not.toContain('pedido');
    expect(ids).not.toContain('fila');
  });

  it('trata a mesma hora como amanhã em Lisboa e como hoje em São Paulo', () => {
    const border = [row({ id: 'borda', appointmentTime: lateTonightSp })];
    expect(selectTomorrowReminders(border, { timeZone: SP, now: NOW, viewer: { role: 'owner', scope: 'all' } })).toHaveLength(0);
    expect(selectTomorrowReminders(border, { timeZone: LISBON, now: NOW, viewer: { role: 'owner', scope: 'all' } }).map((item) => item.id)).toEqual(['borda']);
  });

  it('profissional vê só os próprios, e a permissão de todos libera a agenda inteira', () => {
    const view = (role: 'owner' | 'staff', scope: 'none' | 'own' | 'all', teamMemberId?: string) =>
      selectTomorrowReminders(rows, { timeZone: SP, now: NOW, viewer: { role, scope, teamMemberId } }).map((item) => item.id);

    expect(view('staff', 'none', 'pro-1')).toEqual(['amanha', 'pendente']);
    expect(view('staff', 'own', 'pro-1')).toEqual(['amanha', 'pendente']);
    expect(view('staff', 'all', 'pro-1')).toEqual(['amanha', 'colega', 'pendente']);
    expect(view('owner', 'none')).toEqual(['amanha', 'colega', 'pendente']);
    expect(view('staff', 'own')).toEqual([]);
    expect(view('staff', 'none', 'pro-9')).toEqual([]);
  });
});

describe('telefone de WhatsApp', () => {
  it('normaliza celular brasileiro e português sem duplicar o DDI', () => {
    expect(whatsAppPathDigits('(11) 98888-0001', 'BR')).toBe('5511988880001');
    expect(whatsAppPathDigits('5511988880001', 'BR')).toBe('5511988880001');
    expect(whatsAppPathDigits('+55 11 98888-0001', 'BR')).toBe('5511988880001');
    expect(whatsAppPathDigits('912 345 678', 'PT')).toBe('351912345678');
    expect(whatsAppPathDigits('+351 912 345 678', 'PT')).toBe('351912345678');
    expect(whatsAppPathDigits('00351 912 345 678', 'BR')).toBe('351912345678');
    expect(whatsAppPathDigits('+55 11 98888-0001', 'PT')).toBe('5511988880001');
  });

  it('trata vazio, curto e sem DDD como sem WhatsApp', () => {
    for (const phone of [null, undefined, '', '   ', 'sem', '123', '988887777']) {
      expect(hasWhatsAppNumber(phone, 'BR')).toBe(false);
    }
    expect(hasWhatsAppNumber('912345678', 'PT')).toBe(true);
    expect(hasWhatsAppNumber('9123456', 'PT')).toBe(false);
  });
});

describe('buildTomorrowReminderMessage', () => {
  const base = {
    theme: 'beauty' as const,
    region: 'BR' as const,
    clientName: 'Marina Silva',
    clientPhone: '(11) 98888-0001',
    service: 'Corte e barba',
    professionalName: 'Dani',
    businessName: 'Studio Aurora',
    appointmentTime: '2026-12-02T18:00:00.000Z',
    timeZone: SP,
    manageLine: '',
  };

  it('preenche nome, serviço, data, hora, profissional e estabelecimento', () => {
    const beauty = buildTomorrowReminderMessage(base);
    const barber = buildTomorrowReminderMessage({ ...base, theme: 'barber' });
    expect(beauty.hasWhatsApp).toBe(true);
    if (!beauty.hasWhatsApp || !barber.hasWhatsApp) return;
    expect(beauty.message).toContain('Marina Silva');
    expect(beauty.message).toContain('Corte e barba');
    expect(beauty.message).toContain('02/12/2026');
    expect(beauty.message).toContain('15:00');
    expect(beauty.message).toContain('Dani');
    expect(beauty.message).toContain('Studio Aurora');
    expect(beauty.message).not.toContain('{');
    expect(beauty.message.startsWith('Olá')).toBe(true);
    expect(barber.message.startsWith('Fala')).toBe(true);
    expect(beauty.phoneDigits).toBe('5511988880001');
    expect(new URL(beauty.url).pathname).toBe('/5511988880001');
    expect(new URL(beauty.url).searchParams.get('text')).toBe(beauty.message);
  });

  it('manda a mensagem do dependente para o WhatsApp do titular', () => {
    const sent = buildTomorrowReminderMessage({
      ...base,
      clientName: 'Marina Silva',
      attendeeName: 'Lucas Silva',
      dependentId: 'dep-1',
    });
    expect(sent.hasWhatsApp).toBe(true);
    if (!sent.hasWhatsApp) return;
    expect(sent.message).toContain('Marina Silva');
    expect(sent.message).toContain('Lucas Silva');
    expect(sent.message).toContain('Atendimento para Lucas Silva.');
    expect(sent.phoneDigits).toBe('5511988880001');
  });

  it('não abre WhatsApp quando o titular não tem número', () => {
    expect(buildTomorrowReminderMessage({ ...base, clientPhone: null }).hasWhatsApp).toBe(false);
    expect(buildTomorrowReminderMessage({ ...base, clientPhone: '123', attendeeName: 'Lucas', dependentId: 'dep-1' }).hasWhatsApp).toBe(false);
  });

  it('usa o texto salvo e, desligado, abre o WhatsApp sem mensagem pronta', () => {
    const custom = buildTomorrowReminderMessage({
      ...base,
      template: { message_key: 'appointment_reminder', enabled: true, body: 'Oi {cliente}, te espero às {hora}.' },
    });
    expect(custom.hasWhatsApp && custom.message).toBe('Oi Marina Silva, te espero às 15:00.');
    const off = buildTomorrowReminderMessage({
      ...base,
      template: { message_key: 'appointment_reminder', enabled: false, body: 'Oi {cliente}' },
    });
    expect(off.hasWhatsApp).toBe(true);
    if (!off.hasWhatsApp) return;
    expect(off.message).toBe('');
    expect(off.url).toBe('https://wa.me/5511988880001');
  });

  it('normaliza o número de Portugal na mensagem', () => {
    const sent = buildTomorrowReminderMessage({
      ...base,
      region: 'PT',
      timeZone: LISBON,
      clientPhone: '912 345 678',
      appointmentTime: '2026-12-02T15:00:00.000Z',
    });
    expect(sent.hasWhatsApp && sent.phoneDigits).toBe('351912345678');
    expect(sent.hasWhatsApp && sent.message).toContain('15:00');
  });

  it('inclui o link só quando a frase de gerenciar existe', () => {
    const withLink = buildTomorrowReminderMessage({ ...base, manageLine: 'Se precisar remarcar, acesse este link: https://example.test/#/minha-area/aurora' });
    const without = buildTomorrowReminderMessage(base);
    expect(withLink.hasWhatsApp && withLink.message).toContain('https://example.test/#/minha-area/aurora');
    expect(without.hasWhatsApp && without.message).not.toContain('link_gerenciar');
    expect(without.hasWhatsApp && without.message).not.toContain('acesse este link');
  });
});

describe('buildReminderManageLine', () => {
  const appointmentTime = '2026-12-02T18:00:00.000Z';
  const common = {
    origin: 'https://agendixstudio.com',
    slug: 'studio-aurora',
    appointmentTime,
    timeZone: SP,
    now: NOW,
    status: 'confirmed',
  };

  it('oferece remarcar e cancelar até o prazo configurado', () => {
    expect(buildReminderManageLine({ ...common, enableSelfRescheduling: true, cutoffHours: 2 })).toBe(
      'Se precisar remarcar ou cancelar, acesse este link até 02/12 às 13:00: https://agendixstudio.com/#/minha-area/studio-aurora',
    );
  });

  it('não promete cancelar quando o prazo já fechou ou o salão não permite', () => {
    expect(buildReminderManageLine({ ...common, enableSelfRescheduling: true, cutoffHours: 0 })).toBe(
      'Se precisar remarcar, acesse este link: https://agendixstudio.com/#/minha-area/studio-aurora',
    );
    expect(buildReminderManageLine({ ...common, enableSelfRescheduling: true, cutoffHours: 48 })).toBe(
      'Se precisar remarcar, acesse este link: https://agendixstudio.com/#/minha-area/studio-aurora',
    );
    expect(buildReminderManageLine({ ...common, enableSelfRescheduling: false, cutoffHours: 2 })).toBe(
      'Se precisar cancelar, acesse este link até 02/12 às 13:00: https://agendixstudio.com/#/minha-area/studio-aurora',
    );
  });

  it('no atendimento ainda pendente, o cancelamento vale até o horário', () => {
    expect(buildReminderManageLine({
      ...common,
      status: 'Pending',
      enableSelfRescheduling: true,
      cutoffHours: 2,
    })).toBe(
      'Se precisar remarcar ou cancelar, acesse este link até 02/12 às 15:00: https://agendixstudio.com/#/minha-area/studio-aurora',
    );
    expect(buildReminderManageLine({
      ...common,
      status: 'pending',
      enableSelfRescheduling: false,
      cutoffHours: 0,
    })).toBe(
      'Se precisar cancelar, acesse este link até 02/12 às 15:00: https://agendixstudio.com/#/minha-area/studio-aurora',
    );
  });

  it('omite o link sem página do cliente ou sem ação disponível', () => {
    expect(buildReminderManageLine({ ...common, slug: '  ', cutoffHours: 2 })).toBe('');
    expect(buildReminderManageLine({ ...common, enableSelfRescheduling: false, cutoffHours: 0 })).toBe('');
  });
});

describe('reminderProgress', () => {
  it('deixa quem não tem WhatsApp fora da conta e não duplica reenvio', () => {
    const progress = reminderProgress([
      { hasWhatsApp: true, reminded: true },
      { hasWhatsApp: true, reminded: true },
      { hasWhatsApp: true, reminded: false },
      { hasWhatsApp: false, reminded: false },
    ]);
    expect(progress).toEqual({ reminded: 2, total: 3, label: '2 de 3 lembrados', allReminded: false });
    expect(reminderProgress([
      { hasWhatsApp: true, reminded: true },
      { hasWhatsApp: false, reminded: true },
    ])).toMatchObject({ reminded: 1, total: 1, label: '1 de 1 lembrados', allReminded: true });
    expect(reminderProgress([{ hasWhatsApp: false, reminded: false }]).label).toBeNull();
  });
});

describe('variável do lembrete', () => {
  it('aceita o link só nesta mensagem', () => {
    expect(validateWhatsAppTemplate('appointment_reminder', 'Olá {cliente}. {link_gerenciar}')).toBeNull();
    expect(validateWhatsAppTemplate('wizard_confirm', 'Olá {cliente}. {link_gerenciar}')).toMatch(/não está disponível/);
  });
});
