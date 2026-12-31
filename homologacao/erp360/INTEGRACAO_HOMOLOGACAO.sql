-- RASCUNHO PARA REVISÃO. NÃO EXECUTAR EM PRODUÇÃO.
-- Projeto de homologação identificado: reqquwehcizyzzkorhjm
-- Namespace isolado para evitar colisões com os módulos atuais.
-- As tabelas existentes não puderam ser inspecionadas (timeout).
begin;
create table public.erp360_companies (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 160),
 slug text unique not null,
 created_at timestamptz not null default now()
);
create table public.erp360_memberships (
 company_id uuid not null references public.erp360_companies(id),
 user_id uuid not null references auth.users(id),
 role text not null check(role in ('admin','operator','viewer')),
 primary key(company_id,user_id)
);
create table public.erp360_items (
 company_id uuid not null references public.erp360_companies(id),
 id uuid not null default gen_random_uuid(),
 name text not null, kind text not null check(kind in ('input','product')),
 unit text not null, category text, qty numeric(18,6) not null default 0 check(qty>=0),
 mean_cost numeric(18,6) not null default 0 check(mean_cost>=0),
 minimum numeric(18,6) not null default 0 check(minimum>=0),
 price numeric(18,2) check(price>=0),
 primary key(company_id,id)
);
create table public.erp360_recipes (
 company_id uuid not null references public.erp360_companies(id),
 id uuid not null default gen_random_uuid(), name text not null,
 inputs jsonb not null check(jsonb_typeof(inputs)='array'),
 outputs jsonb not null check(jsonb_typeof(outputs)='array'),
 primary key(company_id,id)
);
-- Ordens de produção: instantâneo de insumos, custos e rendimento.
create table public.erp360_orders (
 company_id uuid not null references public.erp360_companies(id),
 id uuid not null default gen_random_uuid(),
 recipe_id uuid not null,
 started_on date not null,
 ended_on date,
 status text not null check(status in ('in_progress','completed','cancelled')),
 batch_count integer not null check(batch_count>0),
 snapshot jsonb not null,
 total numeric(18,2) not null check(total>=0),
 primary key(company_id,id),
 foreign key(company_id,recipe_id) references public.erp360_recipes(company_id,id),
 check((status='in_progress' and ended_on is null) or (status in ('completed','cancelled') and ended_on>=started_on))
);
create table public.erp360_documents (
 company_id uuid not null references public.erp360_companies(id),
 id uuid not null default gen_random_uuid(),
 kind text not null check(kind in ('purchase','production','sale','reversal','expense','receipt','stock_in','stock_out','production_start','production_complete','production_cancel')),
 document_key text, accounting_date date not null,
 payload jsonb not null, total numeric(18,2) not null check(total>=0),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), primary key(company_id,id),
 unique(company_id,kind,document_key)
);
create table public.erp360_movements (
 company_id uuid not null,
 id uuid not null default gen_random_uuid(),
 item_id uuid not null, document_id uuid not null,
 qty_delta numeric(18,6) not null check(qty_delta<>0),
 historical_cost numeric(18,6) not null check(historical_cost>=0),
 primary key(company_id,id),
 foreign key(company_id,item_id) references public.erp360_items(company_id,id),
 foreign key(company_id,document_id) references public.erp360_documents(company_id,id)
);
-- Política inicial deliberadamente somente leitura. As gravações precisam
-- de RPC transacional com validação de perfil, estoque e custo no servidor.
alter table public.erp360_companies enable row level security;
alter table public.erp360_memberships enable row level security;
alter table public.erp360_items enable row level security;
alter table public.erp360_recipes enable row level security;
alter table public.erp360_documents enable row level security;
alter table public.erp360_orders enable row level security;
alter table public.erp360_movements enable row level security;
create policy erp360_own_membership on public.erp360_memberships for select to authenticated using(user_id=auth.uid());
create policy erp360_own_company on public.erp360_companies for select to authenticated using(exists(select 1 from public.erp360_memberships m where m.company_id=id and m.user_id=auth.uid()));
create policy erp360_items_read on public.erp360_items for select to authenticated using(exists(select 1 from public.erp360_memberships m where m.company_id=erp360_items.company_id and m.user_id=auth.uid()));
create policy erp360_recipes_read on public.erp360_recipes for select to authenticated using(exists(select 1 from public.erp360_memberships m where m.company_id=erp360_recipes.company_id and m.user_id=auth.uid()));
create policy erp360_orders_read on public.erp360_orders for select to authenticated using(exists(select 1 from public.erp360_memberships m where m.company_id=erp360_orders.company_id and m.user_id=auth.uid()));
create policy erp360_documents_read on public.erp360_documents for select to authenticated using(exists(select 1 from public.erp360_memberships m where m.company_id=erp360_documents.company_id and m.user_id=auth.uid()));
create policy erp360_movements_read on public.erp360_movements for select to authenticated using(exists(select 1 from public.erp360_memberships m where m.company_id=erp360_movements.company_id and m.user_id=auth.uid()));
revoke all on public.erp360_companies,public.erp360_memberships,public.erp360_items,public.erp360_recipes,public.erp360_orders,public.erp360_documents,public.erp360_movements from anon,authenticated;
grant select on public.erp360_companies,public.erp360_memberships,public.erp360_items,public.erp360_recipes,public.erp360_orders,public.erp360_documents,public.erp360_movements to authenticated;
commit;
