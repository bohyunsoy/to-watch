create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  subscription jsonb not null check (jsonb_typeof(subscription)='object'),
  unique(user_id,endpoint)
);
create table public.push_receipts (
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  event text not null,
  created_at timestamptz not null default now(),
  primary key(subscription_id,event)
);
alter table public.push_subscriptions enable row level security;
alter table public.push_receipts enable row level security;
revoke all on public.push_subscriptions,public.push_receipts from anon,authenticated;
