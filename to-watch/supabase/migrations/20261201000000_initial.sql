create table public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  revision bigint not null default 1 check (revision > 0)
);
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(), timezone text not null default 'Asia/Seoul',
  region char(2) not null default 'KR', onboarding_completed boolean not null default false
);
create table public.user_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  monthly_goal smallint not null check (monthly_goal between 1 and 50),
  subscribed_providers text[] not null default '{}', favorite_genres text[] not null default '{}',
  favorite_tags text[] not null default '{}', recommendation_style smallint not null default 1 check (recommendation_style between 0 and 2),
  updated_at timestamptz not null default now()
);
create table public.movies (
  tmdb_id bigint primary key, title text not null, original_title text, release_date date,
  runtime smallint check(runtime >= 0), genres text[] not null default '{}', production_countries text[] not null default '{}',
  director text, cast_members text[] not null default '{}', poster_path text, backdrop_path text, overview text,
  vote_average numeric(4,2), vote_count integer, popularity numeric, keywords text[] not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.movie_providers (
  movie_id bigint references public.movies(tmdb_id) on delete cascade,
  provider_id integer, provider_name text not null, region char(2),
  monetization_type text check (monetization_type in ('flatrate','rent','buy','free','ads')),
  availability_url text, verified_at timestamptz not null,
  primary key(movie_id,provider_id,region,monetization_type)
);
create index movie_provider_lookup on public.movie_providers(region,provider_id,monetization_type);
create table public.monthly_plans (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  year smallint not null, month smallint not null check(month between 1 and 12),
  target_count smallint not null check(target_count between 1 and 50),
  status text not null default 'active' check(status in ('active','archived')),
  created_at timestamptz not null default now(), completed_at timestamptz,
  unique(user_id,year,month), unique(id,user_id)
);
create table public.monthly_plan_movies (
  id uuid primary key default gen_random_uuid(), monthly_plan_id uuid not null references public.monthly_plans(id) on delete cascade,
  movie_id bigint not null references public.movies(tmdb_id), recommendation_type text check(recommendation_type in ('preferred','adjacent','discovery')),
  recommendation_reason text, priority smallint not null check(priority >= 1), status text not null default 'pending' check(status in ('pending','watched')),
  added_at timestamptz not null default now(), watched_at timestamptz,
  unique(monthly_plan_id,movie_id), unique(monthly_plan_id,priority)
);
create table public.watch_history (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  movie_id bigint not null references public.movies(tmdb_id), monthly_plan_id uuid not null,
  watched_at timestamptz not null, watched_provider text, rating numeric(2,1) check(rating between 0.5 and 5 and mod(rating,0.5)=0),
  review text, personal_tags text[] not null default '{}', rewatch boolean not null default false,
  foreign key(monthly_plan_id,user_id) references public.monthly_plans(id,user_id) on delete cascade,
  foreign key(monthly_plan_id,movie_id) references public.monthly_plan_movies(monthly_plan_id,movie_id) on delete cascade,
  unique(user_id,monthly_plan_id,movie_id)
);
create index watch_history_by_date on public.watch_history(user_id,watched_at desc);
create table public.wishlist (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  movie_id bigint not null references public.movies(tmdb_id), created_at timestamptz not null default now(), unique(user_id,movie_id)
);
create table public.xp_events (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  event_type text not null, event_key text not null, related_movie_id bigint references public.movies(tmdb_id),
  related_monthly_plan_id uuid, xp_amount smallint not null check(xp_amount>0),
  created_at timestamptz not null default now(), unique(user_id,event_key),
  foreign key(related_monthly_plan_id,user_id) references public.monthly_plans(id,user_id) on delete cascade
);
create table public.recommendation_feedback (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  movie_id bigint not null references public.movies(tmdb_id), feedback_type text not null, reason text,
  created_at timestamptz not null default now()
);
create index recommendation_feedback_by_date on public.recommendation_feedback(user_id,created_at desc);
create table public.monthly_reports (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.users(id) on delete cascade,
  year smallint not null, month smallint not null check(month between 1 and 12), target_count smallint not null check(target_count between 1 and 50),
  watched_count smallint not null check(watched_count>=0), total_runtime integer not null check(total_runtime>=0),
  completion_rate numeric not null, earned_xp integer not null, favorite_genre text, favorite_provider text,
  foreign key(user_id,year,month) references public.monthly_plans(user_id,year,month) on delete cascade, unique(user_id,year,month)
);

alter table public.users enable row level security;
create policy own_profile on public.users for all to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
alter table public.monthly_plan_movies enable row level security;
create policy own_plan_movies on public.monthly_plan_movies for all to authenticated
  using (exists(select 1 from public.monthly_plans p where p.id=monthly_plan_id and p.user_id=(select auth.uid())))
  with check (exists(select 1 from public.monthly_plans p where p.id=monthly_plan_id and p.user_id=(select auth.uid())));
do $$
declare table_name text;
begin
  foreach table_name in array array['user_state','user_preferences','monthly_plans','watch_history','wishlist','xp_events','recommendation_feedback','monthly_reports']
  loop
    execute format('alter table public.%I enable row level security',table_name);
    execute format('create policy own_rows on public.%I for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id)',table_name);
  end loop;
end $$;
alter table public.movies enable row level security;
alter table public.movie_providers enable row level security;
create policy movie_catalog on public.movies for select to authenticated using (true);
create policy movie_offers on public.movie_providers for select to authenticated using (true);
