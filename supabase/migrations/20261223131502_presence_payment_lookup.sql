create index concurrently presence_payment_appointment_idx
    on public.finance_records (appointment_id) where appointment_id is not null;
