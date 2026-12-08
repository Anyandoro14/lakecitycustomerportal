-- PENDING. NOT APPLIED. Do not run until the owner approves it.
-- Stores the agreement paper trail on each stand-sales application so that
-- "I have printed this agreement" (acknowledged), "Mark original received" and
-- "Mark countersigned" can be saved. The code already reads agreement_status when present.
alter table public.stand_sales_applications
  add column if not exists agreement_status text not null default 'pending_review'
  check (agreement_status in ('pending_review', 'acknowledged', 'original_received', 'countersigned'));
