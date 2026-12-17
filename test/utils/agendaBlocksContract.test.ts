import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');
const MIGRATION = 'supabase/migrations/20261002120000_agenda_blocks.sql';

describe('migration 20261002120000_agenda_blocks (contrato)', () => {
  const sql = read(MIGRATION);

  it('cria tabela sem motivo e com intervalo', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.agenda_blocks/);
    expect(sql).toMatch(/starts_at\s+timestamptz NOT NULL/);
    expect(sql).toMatch(/ends_at\s+timestamptz NOT NULL/);
    expect(sql).toMatch(/CONSTRAINT agenda_blocks_interval_chk CHECK \(ends_at > starts_at\)/);
    expect(sql).not.toMatch(/\breason\b|\bmotivo\b|\bapproval\b/);
  });

  it('flag default true', () => {
    expect(sql).toMatch(/staff_can_block_agenda boolean NOT NULL DEFAULT true/);
  });

  it('helper e RPCs SECURITY DEFINER; mutação não é GRANT de INSERT autenticado', () => {
    expect(sql).toMatch(/agenda_interval_blocked/);
    expect(sql).toMatch(/create_agenda_block/);
    expect(sql).toMatch(/delete_agenda_block/);
    expect(sql).toMatch(/REVOKE ALL ON TABLE public\.agenda_blocks FROM PUBLIC, anon, authenticated;/);
    expect(sql).toMatch(/GRANT SELECT ON TABLE public\.agenda_blocks TO authenticated/);
    expect(sql).not.toMatch(/DROP FUNCTION IF EXISTS public\.get_full_dates/);
    expect(sql).toMatch(/TG_OP = 'UPDATE'/);
    expect(sql).toMatch(/ERRCODE = 'P0001'/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.staff_can_manage_agenda_block\(uuid\) FROM PUBLIC, anon, authenticated/);
    expect(sql).toMatch(/enforce_agenda_block_on_appointments\(\)[\s\S]*?SECURITY DEFINER/);
    expect(sql).toMatch(/enforce_agenda_block_on_public_bookings\(\)[\s\S]*?SECURITY DEFINER/);
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.enforce_agenda_block_on_appointments\(\) FROM PUBLIC, anon, authenticated/);
    expect(sql).toMatch(/UPDATE OF appointment_time, professional_id, duration_minutes, status/);
    expect(sql).toMatch(/pg_advisory_xact_lock/);
    expect(sql).toMatch(/OLD\.status NOT IN \('Cancelled', 'NoShow'\)/);
    expect(sql).not.toMatch(/RAISE EXCEPTION '[^']*'\s+USING[^;]*MESSAGE/);
  });

  it('não redefine get_full_dates nem get_first_available_professional (live: date[] / random)', () => {
    expect(sql).not.toMatch(/FUNCTION public\.get_full_dates/);
    expect(sql).not.toMatch(/FUNCTION public\.get_first_available_professional/);
  });

  it('rollback restaura create_secure_booking e não fica truncado', () => {
    const rollback = read('docs/rollbacks/20261002120000_agenda_blocks_rollback.sql');
    expect(rollback).toMatch(/CREATE OR REPLACE FUNCTION public\.create_secure_booking\(/);
    expect(rollback).toMatch(/CREATE OR REPLACE FUNCTION public\.get_available_slots\(/);
    expect(rollback).toMatch(/CREATE OR REPLACE FUNCTION public\.public_booking_slot_busy\(/);
    expect(rollback).not.toMatch(/FUNCTION public\.get_first_available_professional/);
    expect(rollback).not.toMatch(/FUNCTION public\.get_full_dates/);
    expect(rollback).toMatch(/DROP FUNCTION IF EXISTS public\.agenda_interval_blocked/);
    const restored = rollback.slice(
      rollback.indexOf('CREATE OR REPLACE FUNCTION public.get_available_slots'),
      rollback.indexOf('DROP TRIGGER'),
    );
    expect(restored).toMatch(/create_secure_booking/);
    expect(restored).not.toMatch(/agenda_interval_blocked/);
    expect(rollback).toMatch(/^BEGIN;$/m);
    expect(rollback).toMatch(/^COMMIT;$/m);
  });

  it('slots, busy e create_secure_booking consultam o helper', () => {
    expect(sql.match(/agenda_interval_blocked/g)?.length ?? 0).toBeGreaterThan(5);
    expect(sql).toMatch(/code', 'agenda_blocked'/);
    expect(sql).toMatch(/enforce_agenda_block_on_appointments/);
  });

  it('conflitos não cancelam', () => {
    expect(sql).toMatch(/p_acknowledge_conflicts/);
    expect(sql).not.toMatch(/UPDATE public\.appointments SET status = 'Cancelled'/);
  });
});

describe('Agenda — pontos de entrada de bloqueio', () => {
  const agenda = read('pages/Agenda.tsx');
  it('a agenda mantém o bloqueio nas opções e no horário livre', () => {
    expect(agenda).toMatch(/AgendaCreateChoice/);
    expect(agenda).toMatch(/onBlockSlot=/);
    expect(agenda).toMatch(/setShowCreateChoice/);
    expect(agenda).toMatch(/AgendaBlockForm/);
    expect(agenda).toMatch(/AgendaBlockDetails/);
    expect(agenda).toMatch(/onEmptySlotClick=\{openEmptySlot\}/);
  });

  it('permissão vem do scope (none/own/all); staff com "todas" escolhe o profissional', () => {
    expect(agenda).toMatch(/const blockScope = resolveStaffAgendaBlockScope\(businessSettings\)/);
    expect(agenda).toMatch(/showProfessionalSelect=\{canPickAgendaBlockProfessional\(\{ role, scope: blockScope \}\) && !choiceFromSlot\}/);
    expect(agenda).not.toMatch(/staffCanBlock/);
  });

  it('deep-link ?block=true abre o formulário de bloqueio', () => {
    expect(agenda).toMatch(/searchParams\.get\('block'\)/);
    expect(agenda).toMatch(/canOpenBlockFromPlus/);
  });
});

describe('Equipe — card Bloqueios e toggle', () => {
  const team = read('pages/settings/TeamSettings.tsx');
  it('card da equipe lista bloqueios e o toggle fica nas permissões', () => {
    expect(team).toMatch(/TeamMemberBlocksSection/);
    expect(team).toMatch(/StaffAppointmentPermissionSection/);
    expect(read('components/settings/StaffAppointmentPermissionSection.tsx'))
      .toMatch(/STAFF_AGENDA_BLOCK_SCOPE_OPTIONS/);
  });
});

describe('Wizard e edição recusam horário bloqueado', () => {
  it('wizard esconde slots bloqueados e mapeia o erro', () => {
    const wizard = read('components/AppointmentWizard.tsx');
    expect(wizard).toMatch(/useAgendaBlocks/);
    expect(wizard).toMatch(/AGENDA_BLOCKED_MESSAGE|agenda_blocked/);
  });

  it('editar agendamento trata agenda_blocked', () => {
    const edit = read('components/AppointmentEditModal.tsx');
    expect(edit).toMatch(/isAgendaBlockedError|AGENDA_BLOCKED_MESSAGE/);
  });
});
