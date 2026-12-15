-- 訂閱《丁蔓山命理誌》客戶資料表
-- 請在 Supabase Dashboard → SQL Editor 執行此檔案一次即可啟用。

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null default '',
  topics text[] not null default '{}',
  source text not null default 'articles-hub',
  status text not null default 'active',
  subscribed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_newsletter_subscribers_subscribed_at
  on public.newsletter_subscribers (subscribed_at desc);

alter table public.newsletter_subscribers enable row level security;

-- 不開放任何 anon/public 直接讀寫；僅由 Cloudflare Pages Function 透過 service_role key 寫入，
-- 管理員可於 Supabase Dashboard → Table Editor → newsletter_subscribers 查看與匯出 CSV。
