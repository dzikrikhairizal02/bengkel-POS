create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  owner_id uuid not null,
  role text not null default 'kasir' check (role in ('owner', 'kasir')),
  display_name text not null default '',
  pin_hash text,
  idle_timeout_minutes integer not null default 3 check (idle_timeout_minutes in (1, 3, 5)),
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists pin_hash text;
alter table public.profiles
  add column if not exists idle_timeout_minutes integer not null default 3
  check (idle_timeout_minutes in (1, 3, 5));

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  type text not null check (type in ('sparepart', 'jasa')),
  name text not null,
  sku text not null,
  price numeric(14, 2) not null default 0 check (price >= 0),
  cost numeric(14, 2) not null default 0 check (cost >= 0),
  stock integer,
  min_stock integer,
  unit text not null default 'Pcs',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (type = 'sparepart' and stock is not null and stock >= 0 and min_stock is not null and min_stock >= 0)
    or (type = 'jasa' and stock is null and min_stock is null)
  )
);

alter table public.items
  add column if not exists commission_percent numeric(5, 2) not null default 50;
alter table public.items drop constraint if exists items_commission_percent_range;
alter table public.items add constraint items_commission_percent_range
  check (commission_percent >= 0 and commission_percent <= 100);

create unique index if not exists items_owner_sku_unique
  on public.items (owner_id, sku) where sku <> '';

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table if not exists public.branch_stocks (
  owner_id uuid not null,
  branch_id uuid not null references public.branches (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  stock integer not null default 0 check (stock >= 0),
  updated_at timestamptz not null default now(),
  primary key (branch_id, item_id)
);
create index if not exists branch_stocks_owner_item_idx on public.branch_stocks (owner_id, item_id);

create table if not exists public.stock_transfers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  created_by uuid not null references auth.users (id),
  transfer_number text not null,
  date date not null default current_date,
  item_id uuid not null references public.items (id),
  item_name text not null,
  qty integer not null check (qty > 0),
  from_branch_id uuid not null references public.branches (id),
  to_branch_id uuid not null references public.branches (id),
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (owner_id, transfer_number),
  check (from_branch_id <> to_branch_id)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  cashier_id uuid not null references auth.users (id),
  code text not null,
  date date not null default current_date,
  created_at timestamptz not null default now(),
  customer_name text not null default '-',
  plate_number text not null default '-',
  mechanic_name text not null default '-',
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  total numeric(14, 2) not null check (total >= 0),
  unique (owner_id, code)
);

alter table public.transactions
  add column if not exists complaint text not null default '',
  add column if not exists current_km bigint,
  add column if not exists next_service_km bigint,
  add column if not exists status text not null default 'paid';
alter table public.transactions
  add column if not exists payment_method text not null default 'cash',
  add column if not exists vehicle_inspection jsonb not null default '[]'::jsonb,
  add column if not exists customer_whatsapp text not null default '',
  add column if not exists vehicle_type text not null default '',
  add column if not exists branch_id uuid references public.branches (id),
  add column if not exists booking_id uuid;
alter table public.transactions drop constraint if exists transactions_status_valid;
alter table public.transactions add constraint transactions_status_valid
  check (status in ('pending', 'paid'));
alter table public.transactions drop constraint if exists transactions_payment_method_valid;
alter table public.transactions add constraint transactions_payment_method_valid
  check (payment_method in ('cash', 'non-cash'));
alter table public.transactions drop constraint if exists transactions_vehicle_inspection_array;
alter table public.transactions add constraint transactions_vehicle_inspection_array
  check (jsonb_typeof(vehicle_inspection) = 'array');
alter table public.transactions drop constraint if exists transactions_km_nonnegative;
alter table public.transactions add constraint transactions_km_nonnegative
  check ((current_km is null or current_km >= 0) and (next_service_km is null or next_service_km >= 0));

create table if not exists public.opnames (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  cashier_id uuid not null references auth.users (id),
  item_id uuid not null references public.items (id),
  system_stock integer not null check (system_stock >= 0),
  physical_stock integer not null check (physical_stock >= 0),
  difference integer generated always as (physical_stock - system_stock) stored,
  created_at timestamptz not null default now()
);
alter table public.opnames add column if not exists branch_id uuid references public.branches (id);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  customer_name text not null,
  whatsapp text not null,
  plate_number text not null,
  bike_type text not null,
  date date not null,
  arrival_time time not null,
  complaint text not null,
  status text not null default 'NEW' check (status in ('NEW', 'ACCEPTED')),
  work_order_id uuid references public.transactions (id),
  created_at timestamptz not null default now()
);
create index if not exists bookings_owner_created_idx on public.bookings (owner_id, created_at desc);
alter table public.transactions drop constraint if exists transactions_booking_id_fkey;
alter table public.transactions add constraint transactions_booking_id_fkey
  foreign key (booking_id) references public.bookings (id);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  created_by uuid not null references auth.users (id),
  po_number text not null,
  date date not null default current_date,
  supplier_name text not null,
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  total_amount numeric(14, 2) not null check (total_amount >= 0),
  payment_type text not null check (payment_type in ('TUNAI', 'TEMPO')),
  due_date date,
  status text not null check (status in ('LUNAS', 'BELUM_LUNAS')),
  notes text not null default '',
  branch_id uuid references public.branches (id),
  created_at timestamptz not null default now(),
  unique (owner_id, po_number),
  check ((payment_type = 'TUNAI' and status = 'LUNAS') or (payment_type = 'TEMPO' and due_date is not null))
);
alter table public.purchases add column if not exists branch_id uuid references public.branches (id);
create index if not exists purchases_owner_date_idx on public.purchases (owner_id, date desc);
create index if not exists purchases_owner_status_due_idx on public.purchases (owner_id, status, due_date);

create table if not exists public.settings (
  owner_id uuid primary key default auth.uid(),
  name text not null default 'Bengkel Motor Jaya',
  address text not null default '',
  phone text not null default '',
  logo text not null default '',
  footer_note text not null default '',
  updated_at timestamptz not null default now()
);

create or replace function public.current_owner_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.owner_id from public.profiles p where p.id = auth.uid()),
    auth.uid()
  );
$$;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.role from public.profiles p where p.id = auth.uid();
$$;

create or replace function public.update_my_security(new_pin_hash text, new_idle_timeout_minutes integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Sesi login tidak valid'; end if;
  if new_idle_timeout_minutes not in (1, 3, 5) then
    raise exception 'Waktu kunci otomatis tidak valid';
  end if;
  if new_pin_hash is not null and new_pin_hash <> '' and new_pin_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Hash PIN tidak valid';
  end if;
  update public.profiles
    set pin_hash = nullif(new_pin_hash, ''),
        idle_timeout_minutes = new_idle_timeout_minutes
    where id = auth.uid();
  if not found then raise exception 'Profil akun tidak ditemukan'; end if;
end;
$$;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, owner_id, role, display_name)
  values (
    new.id,
    new.id,
    'kasir',
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  );
  return new;
end;
$$;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.transactions enable row level security;
alter table public.opnames enable row level security;
alter table public.purchases enable row level security;
alter table public.settings enable row level security;

drop policy if exists "profiles_read_shop" on public.profiles;
create policy "profiles_read_shop" on public.profiles for select to authenticated
  using (id = auth.uid() or (owner_id = public.current_owner_id() and public.current_user_role() = 'owner'));
drop policy if exists "profiles_owner_manage_shop" on public.profiles;
create policy "profiles_owner_manage_shop" on public.profiles for all to authenticated
  using (owner_id = public.current_owner_id() and public.current_user_role() = 'owner')
  with check (owner_id = public.current_owner_id() and public.current_user_role() = 'owner');

drop policy if exists "items_read_shop" on public.items;
create policy "items_read_shop" on public.items for select to authenticated
  using (owner_id = public.current_owner_id());
drop policy if exists "items_owner_insert" on public.items;
create policy "items_owner_insert" on public.items for insert to authenticated
  with check (owner_id = public.current_owner_id() and public.current_user_role() = 'owner');
drop policy if exists "items_owner_update" on public.items;
create policy "items_owner_update" on public.items for update to authenticated
  using (owner_id = public.current_owner_id() and public.current_user_role() = 'owner')
  with check (owner_id = public.current_owner_id() and public.current_user_role() = 'owner');
drop policy if exists "items_owner_delete" on public.items;
create policy "items_owner_delete" on public.items for delete to authenticated
  using (owner_id = public.current_owner_id() and public.current_user_role() = 'owner');

drop policy if exists "transactions_read_shop" on public.transactions;
create policy "transactions_read_shop" on public.transactions for select to authenticated
  using (
    owner_id = public.current_owner_id()
    and (public.current_user_role() = 'owner' or cashier_id = auth.uid())
  );
drop policy if exists "transactions_create_as_self" on public.transactions;
drop policy if exists "transactions_owner_update" on public.transactions;
drop policy if exists "transactions_owner_delete" on public.transactions;

drop policy if exists "opnames_read_shop" on public.opnames;
create policy "opnames_read_shop" on public.opnames for select to authenticated
  using (
    owner_id = public.current_owner_id()
    and (public.current_user_role() = 'owner' or cashier_id = auth.uid())
  );
drop policy if exists "opnames_create_as_self" on public.opnames;
create policy "opnames_create_as_self" on public.opnames for insert to authenticated
  with check (
    owner_id = public.current_owner_id()
    and cashier_id = auth.uid()
    and public.current_user_role() in ('owner', 'kasir')
  );
drop policy if exists "opnames_owner_update" on public.opnames;
create policy "opnames_owner_update" on public.opnames for update to authenticated
  using (owner_id = public.current_owner_id() and public.current_user_role() = 'owner')
  with check (owner_id = public.current_owner_id() and public.current_user_role() = 'owner');
drop policy if exists "opnames_owner_delete" on public.opnames;
create policy "opnames_owner_delete" on public.opnames for delete to authenticated
  using (owner_id = public.current_owner_id() and public.current_user_role() = 'owner');

drop policy if exists "purchases_read_owner" on public.purchases;
create policy "purchases_read_owner" on public.purchases for select to authenticated
  using (owner_id = public.current_owner_id() and public.current_user_role() = 'owner');

drop policy if exists "settings_read_shop" on public.settings;
create policy "settings_read_shop" on public.settings for select to authenticated
  using (owner_id = public.current_owner_id());
drop policy if exists "settings_owner_manage_shop" on public.settings;
create policy "settings_owner_manage_shop" on public.settings for all to authenticated
  using (owner_id = public.current_owner_id() and public.current_user_role() = 'owner')
  with check (owner_id = public.current_owner_id() and public.current_user_role() = 'owner');

create or replace function public.create_pos_transaction(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  transaction_id uuid;
  line jsonb;
  item_record public.items%rowtype;
  quantity integer;
  normalized_items jsonb := '[]'::jsonb;
  transaction_total numeric := 0;
  transaction_branch_id uuid := nullif(payload ->> 'branch_id', '')::uuid;
  branch_stock integer;
  transaction_status text := coalesce(payload ->> 'status', 'paid');
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'kasir') then
    raise exception 'Akses transaksi ditolak';
  end if;
  if transaction_status not in ('pending', 'paid') then
    raise exception 'Status transaksi tidak valid';
  end if;
  if jsonb_typeof(payload -> 'items') is distinct from 'array' then
    raise exception 'Daftar item transaksi tidak valid';
  end if;
  if transaction_status = 'paid' and jsonb_array_length(payload -> 'items') = 0 then
    raise exception 'Transaksi lunas harus memiliki item';
  end if;
  if not exists (
    select 1 from public.branches b where b.id = transaction_branch_id and b.owner_id = public.current_owner_id()
  ) then raise exception 'Cabang transaksi tidak ditemukan'; end if;

  for line in select value from jsonb_array_elements(payload -> 'items')
  loop
    quantity := nullif(line ->> 'qty', '')::integer;
    if quantity is null or quantity <= 0 then raise exception 'Jumlah barang tidak valid'; end if;
    select * into item_record
      from public.items
      where id = (line ->> 'itemId')::uuid
        and owner_id = public.current_owner_id()
      for update;
    if not found then raise exception 'Barang tidak ditemukan'; end if;
    normalized_items := normalized_items || jsonb_build_array(jsonb_build_object(
      'itemId', item_record.id,
      'name', item_record.name,
      'type', item_record.type,
      'price', item_record.price,
      'qty', quantity,
      'subtotal', item_record.price * quantity
    ));
    transaction_total := transaction_total + item_record.price * quantity;
    if transaction_status = 'paid' and item_record.type = 'sparepart' then
      select stock into branch_stock from public.branch_stocks
        where owner_id = public.current_owner_id() and branch_id = transaction_branch_id and item_id = item_record.id
        for update;
      if not found or branch_stock < quantity then raise exception 'Stok % tidak mencukupi', item_record.name; end if;
      update public.branch_stocks set stock = stock - quantity, updated_at = now()
        where branch_id = transaction_branch_id and item_id = item_record.id;
      update public.items set stock = stock - quantity, updated_at = now()
        where id = item_record.id;
    end if;
  end loop;

  insert into public.transactions (
    owner_id, cashier_id, code, date, customer_name, plate_number,
    mechanic_name, complaint, current_km, next_service_km, items, total, status,
    payment_method, vehicle_inspection, customer_whatsapp, vehicle_type, branch_id, booking_id
  ) values (
    public.current_owner_id(), auth.uid(), payload ->> 'code',
    coalesce((payload ->> 'date')::date, current_date),
    coalesce(payload ->> 'customer_name', '-'),
    coalesce(payload ->> 'plate_number', '-'),
    coalesce(payload ->> 'mechanic_name', '-'),
    coalesce(payload ->> 'complaint', ''),
    nullif(payload ->> 'current_km', '')::bigint,
    nullif(payload ->> 'next_service_km', '')::bigint,
    normalized_items,
    transaction_total,
    transaction_status,
    coalesce(payload ->> 'payment_method', 'cash'),
    coalesce(payload -> 'vehicle_inspection', '[]'::jsonb),
    coalesce(payload ->> 'customer_whatsapp', ''),
    coalesce(payload ->> 'vehicle_type', ''),
    transaction_branch_id,
    nullif(payload ->> 'booking_id', '')::uuid
  )
  returning id into transaction_id;

  return transaction_id;
end;
$$;

create or replace function public.update_pending_work_order(work_order_id uuid, payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  order_record public.transactions%rowtype;
  line jsonb;
  item_record public.items%rowtype;
  quantity integer;
  normalized_items jsonb := '[]'::jsonb;
  transaction_total numeric := 0;
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'kasir') then
    raise exception 'Akses antrean servis ditolak';
  end if;
  select * into order_record
    from public.transactions
    where id = work_order_id and owner_id = public.current_owner_id()
      and (public.current_user_role() = 'owner' or cashier_id = auth.uid())
    for update;
  if not found or order_record.status <> 'pending' then
    raise exception 'Antrean servis tidak ditemukan atau sudah lunas';
  end if;
  if nullif(payload ->> 'branch_id', '') is not null and not exists (
    select 1 from public.branches b
    where b.id = (payload ->> 'branch_id')::uuid and b.owner_id = public.current_owner_id()
  ) then raise exception 'Cabang transaksi tidak ditemukan'; end if;
  if nullif(payload ->> 'booking_id', '') is not null and not exists (
    select 1 from public.bookings b
    where b.id = (payload ->> 'booking_id')::uuid and b.owner_id = public.current_owner_id()
  ) then raise exception 'Booking tidak ditemukan'; end if;
  if jsonb_typeof(payload -> 'items') is distinct from 'array' then
    raise exception 'Daftar item transaksi tidak valid';
  end if;
  for line in select value from jsonb_array_elements(payload -> 'items')
  loop
    quantity := nullif(line ->> 'qty', '')::integer;
    if quantity is null or quantity <= 0 then raise exception 'Jumlah barang tidak valid'; end if;
    select * into item_record
      from public.items
      where id = (line ->> 'itemId')::uuid
        and owner_id = public.current_owner_id()
      for update;
    if not found then raise exception 'Barang tidak ditemukan'; end if;
    normalized_items := normalized_items || jsonb_build_array(jsonb_build_object(
      'itemId', item_record.id,
      'name', item_record.name,
      'type', item_record.type,
      'price', item_record.price,
      'qty', quantity,
      'subtotal', item_record.price * quantity
    ));
    transaction_total := transaction_total + item_record.price * quantity;
  end loop;
  update public.transactions set
    date = coalesce((payload ->> 'date')::date, order_record.date),
    customer_name = coalesce(payload ->> 'customer_name', '-'),
    customer_whatsapp = coalesce(payload ->> 'customer_whatsapp', order_record.customer_whatsapp),
    plate_number = coalesce(payload ->> 'plate_number', '-'),
    vehicle_type = coalesce(payload ->> 'vehicle_type', order_record.vehicle_type),
    mechanic_name = coalesce(payload ->> 'mechanic_name', '-'),
    complaint = coalesce(payload ->> 'complaint', ''),
    current_km = nullif(payload ->> 'current_km', '')::bigint,
    next_service_km = nullif(payload ->> 'next_service_km', '')::bigint,
    items = normalized_items,
    total = transaction_total,
    payment_method = coalesce(payload ->> 'payment_method', order_record.payment_method),
    vehicle_inspection = coalesce(payload -> 'vehicle_inspection', order_record.vehicle_inspection),
    branch_id = coalesce(nullif(payload ->> 'branch_id', '')::uuid, order_record.branch_id),
    booking_id = coalesce(nullif(payload ->> 'booking_id', '')::uuid, order_record.booking_id)
    where id = work_order_id;
end;
$$;

create or replace function public.complete_pos_work_order(work_order_id uuid, payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  order_record public.transactions%rowtype;
  line jsonb;
  item_record public.items%rowtype;
  quantity integer;
  normalized_items jsonb := '[]'::jsonb;
  transaction_total numeric := 0;
  transaction_branch_id uuid;
  branch_stock integer;
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'kasir') then
    raise exception 'Akses antrean servis ditolak';
  end if;
  select * into order_record
    from public.transactions
    where id = work_order_id and owner_id = public.current_owner_id()
      and (public.current_user_role() = 'owner' or cashier_id = auth.uid())
    for update;
  if not found or order_record.status <> 'pending' then
    raise exception 'Antrean servis tidak ditemukan atau sudah lunas';
  end if;
  transaction_branch_id := coalesce(nullif(payload ->> 'branch_id', '')::uuid, order_record.branch_id);
  if not exists (
    select 1 from public.branches b where b.id = transaction_branch_id and b.owner_id = public.current_owner_id()
  ) then raise exception 'Cabang transaksi tidak ditemukan'; end if;
  if jsonb_typeof(payload -> 'items') is distinct from 'array' then
    raise exception 'Daftar item transaksi tidak valid';
  end if;
  if jsonb_array_length(payload -> 'items') = 0 then
    raise exception 'Transaksi lunas harus memiliki item';
  end if;

  for line in select value from jsonb_array_elements(payload -> 'items')
  loop
    quantity := nullif(line ->> 'qty', '')::integer;
    if quantity is null or quantity <= 0 then raise exception 'Jumlah barang tidak valid'; end if;
    select * into item_record
      from public.items
      where id = (line ->> 'itemId')::uuid and owner_id = public.current_owner_id()
      for update;
    if not found then raise exception 'Barang tidak ditemukan'; end if;
    normalized_items := normalized_items || jsonb_build_array(jsonb_build_object(
      'itemId', item_record.id,
      'name', item_record.name,
      'type', item_record.type,
      'price', item_record.price,
      'qty', quantity,
      'subtotal', item_record.price * quantity
    ));
    transaction_total := transaction_total + item_record.price * quantity;
    if item_record.type = 'sparepart' then
      select stock into branch_stock from public.branch_stocks
        where owner_id = public.current_owner_id() and branch_id = transaction_branch_id and item_id = item_record.id
        for update;
      if not found or branch_stock < quantity then raise exception 'Stok % tidak mencukupi', item_record.name; end if;
      update public.branch_stocks set stock = stock - quantity, updated_at = now()
        where branch_id = transaction_branch_id and item_id = item_record.id;
      update public.items set stock = stock - quantity, updated_at = now()
        where id = item_record.id;
    end if;
  end loop;

  update public.transactions set
    date = coalesce((payload ->> 'date')::date, order_record.date),
    customer_name = coalesce(payload ->> 'customer_name', '-'),
    customer_whatsapp = coalesce(payload ->> 'customer_whatsapp', order_record.customer_whatsapp),
    plate_number = coalesce(payload ->> 'plate_number', '-'),
    vehicle_type = coalesce(payload ->> 'vehicle_type', order_record.vehicle_type),
    mechanic_name = coalesce(payload ->> 'mechanic_name', '-'),
    complaint = coalesce(payload ->> 'complaint', ''),
    current_km = nullif(payload ->> 'current_km', '')::bigint,
    next_service_km = nullif(payload ->> 'next_service_km', '')::bigint,
    items = normalized_items,
    total = transaction_total,
    payment_method = coalesce(payload ->> 'payment_method', order_record.payment_method),
    vehicle_inspection = coalesce(payload -> 'vehicle_inspection', order_record.vehicle_inspection),
    branch_id = transaction_branch_id,
    status = 'paid'
    where id = work_order_id;
  return work_order_id;
end;
$$;

create or replace function public.record_stock_opname(item_id uuid, physical_stock integer)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  item_record public.items%rowtype;
  opname_id uuid;
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'kasir') then
    raise exception 'Akses stock opname ditolak';
  end if;
  if physical_stock < 0 then raise exception 'Stok fisik tidak valid'; end if;

  select * into item_record
    from public.items
    where id = item_id and owner_id = public.current_owner_id() and type = 'sparepart'
    for update;
  if not found then raise exception 'Sparepart tidak ditemukan'; end if;

  insert into public.opnames (owner_id, cashier_id, item_id, system_stock, physical_stock)
  values (public.current_owner_id(), auth.uid(), item_id, item_record.stock, physical_stock)
  returning id into opname_id;
  update public.items set stock = physical_stock, updated_at = now() where id = item_id;
  return opname_id;
end;
$$;

create or replace function public.create_supplier_purchase(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  purchase_id uuid;
  purchase_date date := coalesce(nullif(payload ->> 'date', '')::date, current_date);
  supplier text := btrim(coalesce(payload ->> 'supplier_name', ''));
  payment_type text := payload ->> 'payment_type';
  purchase_status text;
  due_on date;
  po_prefix text;
  po_number text;
  next_sequence integer;
  line jsonb;
  item_record public.items%rowtype;
  quantity integer;
  buy_price numeric;
  purchase_total numeric := 0;
  purchase_items jsonb := '[]'::jsonb;
  selected_branch_id uuid;
  branch_stock integer;
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'owner' then
    raise exception 'Akses pembelian supplier hanya untuk Owner';
  end if;
  if supplier = '' then raise exception 'Nama supplier wajib diisi'; end if;
  if payment_type is null or payment_type not in ('TUNAI', 'TEMPO') then
    raise exception 'Metode pembayaran tidak valid';
  end if;
  due_on := nullif(payload ->> 'due_date', '')::date;
  if payment_type = 'TEMPO' and due_on is null then
    raise exception 'Tanggal jatuh tempo wajib diisi untuk pembelian tempo';
  end if;
  if jsonb_typeof(payload -> 'items') is distinct from 'array' then
    raise exception 'Rincian pembelian tidak valid';
  end if;
  if jsonb_array_length(payload -> 'items') = 0 then
    raise exception 'Tambahkan minimal satu sparepart';
  end if;
  selected_branch_id := nullif(payload ->> 'branch_id', '')::uuid;
  if not exists (
    select 1 from public.branches
    where id = selected_branch_id and owner_id = public.current_owner_id()
  ) then raise exception 'Cabang pembelian tidak ditemukan'; end if;

  po_prefix := 'PO-' || to_char(purchase_date, 'YYYYMM') || '-';
  perform pg_advisory_xact_lock(hashtext(public.current_owner_id()::text || ':' || to_char(purchase_date, 'YYYYMM'))::bigint);
  select count(*) + 1 into next_sequence
    from public.purchases
    where owner_id = public.current_owner_id() and po_number like po_prefix || '%';
  po_number := po_prefix || lpad(next_sequence::text, 3, '0');

  for line in select value from jsonb_array_elements(payload -> 'items')
  loop
    quantity := nullif(line ->> 'qty', '')::integer;
    buy_price := nullif(line ->> 'buyPrice', '')::numeric;
    if quantity is null or quantity <= 0 then raise exception 'Jumlah barang tidak valid'; end if;
    if buy_price is null or buy_price < 0 then raise exception 'Harga beli tidak valid'; end if;
    select * into item_record
      from public.items
      where id = (line ->> 'itemId')::uuid
        and owner_id = public.current_owner_id()
        and type = 'sparepart'
      for update;
    if not found then raise exception 'Sparepart tidak ditemukan'; end if;
    select stock into branch_stock from public.branch_stocks
      where owner_id = public.current_owner_id() and branch_id = selected_branch_id and item_id = item_record.id
      for update;
    if not found then raise exception 'Stok cabang belum diinisialisasi'; end if;

    purchase_total := purchase_total + (quantity * buy_price);
    purchase_items := purchase_items || jsonb_build_array(jsonb_build_object(
      'itemId', item_record.id,
      'itemName', item_record.name,
      'qty', quantity,
      'buyPrice', buy_price,
      'subtotal', quantity * buy_price
    ));
    update public.items
      set stock = stock + quantity, cost = buy_price, updated_at = now()
      where id = item_record.id;
    update public.branch_stocks
      set stock = stock + quantity, updated_at = now()
      where owner_id = public.current_owner_id() and branch_id = selected_branch_id and item_id = item_record.id;
  end loop;

  purchase_status := case when payment_type = 'TUNAI' then 'LUNAS' else 'BELUM_LUNAS' end;
  insert into public.purchases (
    owner_id, created_by, po_number, date, supplier_name, items, total_amount,
    payment_type, due_date, status, notes, branch_id
  ) values (
    public.current_owner_id(), auth.uid(), po_number, purchase_date, supplier,
    purchase_items, purchase_total, payment_type,
    case when payment_type = 'TEMPO' then due_on else null end,
    purchase_status, coalesce(payload ->> 'notes', ''), selected_branch_id
  )
  returning id into purchase_id;
  return purchase_id;
end;
$$;

create or replace function public.settle_supplier_purchase(purchase_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'owner' then
    raise exception 'Akses pelunasan tagihan hanya untuk Owner';
  end if;
  update public.purchases set status = 'LUNAS'
    where id = purchase_id
      and owner_id = public.current_owner_id()
      and status = 'BELUM_LUNAS';
  if not found then raise exception 'Tagihan tempo tidak ditemukan atau sudah lunas'; end if;
end;
$$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.items, public.opnames, public.settings to authenticated;
grant select on public.transactions to authenticated;
revoke insert, update, delete on public.transactions from authenticated;
grant select on public.purchases to authenticated;
grant execute on function public.current_owner_id() to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.update_my_security(text, integer) to authenticated;
grant execute on function public.create_pos_transaction(jsonb) to authenticated;
grant execute on function public.update_pending_work_order(uuid, jsonb) to authenticated;
grant execute on function public.complete_pos_work_order(uuid, jsonb) to authenticated;
grant execute on function public.record_stock_opname(uuid, integer) to authenticated;
grant execute on function public.create_supplier_purchase(jsonb) to authenticated;
grant execute on function public.settle_supplier_purchase(uuid) to authenticated;
revoke all on public.profiles, public.items, public.transactions, public.opnames, public.purchases, public.settings from anon;

alter table public.branches enable row level security;
alter table public.branch_stocks enable row level security;
alter table public.stock_transfers enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "branches_read_shop" on public.branches;
create policy "branches_read_shop" on public.branches for select to authenticated
  using (owner_id = public.current_owner_id());
drop policy if exists "branch_stocks_read_shop" on public.branch_stocks;
create policy "branch_stocks_read_shop" on public.branch_stocks for select to authenticated
  using (owner_id = public.current_owner_id());
drop policy if exists "stock_transfers_read_shop" on public.stock_transfers;
create policy "stock_transfers_read_shop" on public.stock_transfers for select to authenticated
  using (owner_id = public.current_owner_id());
drop policy if exists "bookings_read_shop" on public.bookings;
create policy "bookings_read_shop" on public.bookings for select to authenticated
  using (
    owner_id = public.current_owner_id()
    and public.current_user_role() in ('owner', 'kasir')
  );

create or replace function public.ensure_default_branches()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'kasir') then
    raise exception 'Akses cabang ditolak';
  end if;
  insert into public.branches (owner_id, name)
  values (public.current_owner_id(), 'Cabang Pusat'), (public.current_owner_id(), 'Cabang 2')
  on conflict (owner_id, name) do nothing;
end;
$$;

create or replace function public.ensure_branch_stocks()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'kasir') then
    raise exception 'Akses stok cabang ditolak';
  end if;
  perform public.ensure_default_branches();
  insert into public.branch_stocks (owner_id, branch_id, item_id, stock)
  select public.current_owner_id(), b.id, i.id,
    case when b.name = 'Cabang Pusat' then coalesce(i.stock, 0) else 0 end
  from public.branches b
  cross join public.items i
  where b.owner_id = public.current_owner_id()
    and i.owner_id = public.current_owner_id()
    and i.type = 'sparepart'
  on conflict (branch_id, item_id) do nothing;
end;
$$;

create or replace function public.create_public_booking(payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target_owner uuid;
  booking_id uuid;
  owner_count integer;
begin
  if btrim(coalesce(payload ->> 'customer_name', '')) = ''
    or btrim(coalesce(payload ->> 'whatsapp', '')) = ''
    or btrim(coalesce(payload ->> 'plate_number', '')) = ''
    or btrim(coalesce(payload ->> 'bike_type', '')) = ''
    or btrim(coalesce(payload ->> 'complaint', '')) = '' then
    raise exception 'Lengkapi semua data booking';
  end if;
    if regexp_replace(payload ->> 'whatsapp', '[[:space:]().-]', '', 'g')
      !~ '^(08[1-9][0-9]{6,10}|(\+?62)8[1-9][0-9]{6,10})$' then
      raise exception 'Nomor WhatsApp harus menggunakan nomor seluler Indonesia yang valid';
    end if;
    if upper(btrim(payload ->> 'plate_number'))
      !~ '^[A-Z]{1,2}[[:space:]]*[0-9]{1,4}[[:space:]]*[A-Z]{0,3}$' then
      raise exception 'Format plat nomor tidak valid';
    end if;
  if nullif(payload ->> 'date', '')::date < current_date then
    raise exception 'Tanggal booking tidak boleh lampau';
  end if;
  select count(distinct p.owner_id) into owner_count
    from public.profiles p
    where p.role = 'owner' and p.owner_id = p.id;
  select p.owner_id into target_owner
    from public.profiles p
    where p.role = 'owner' and p.owner_id = p.id
    order by p.created_at
    limit 1;
  if owner_count <> 1 then
    raise exception 'Booking publik belum memiliki satu bengkel tujuan yang unik';
  end if;
  insert into public.bookings (
    owner_id, customer_name, whatsapp, plate_number, bike_type, date, arrival_time, complaint
  ) values (
    target_owner,
    btrim(payload ->> 'customer_name'),
    btrim(payload ->> 'whatsapp'),
    upper(btrim(payload ->> 'plate_number')),
    btrim(payload ->> 'bike_type'),
    (payload ->> 'date')::date,
    (payload ->> 'arrival_time')::time,
    btrim(payload ->> 'complaint')
  ) returning id into booking_id;
  return booking_id;
end;
$$;

create or replace function public.accept_online_booking(booking_id uuid, branch_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  booking_record public.bookings%rowtype;
  created_work_order_id uuid;
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'kasir') then
    raise exception 'Akses booking ditolak';
  end if;
  if not exists (
    select 1 from public.branches b
    where b.id = accept_online_booking.branch_id and b.owner_id = public.current_owner_id()
  ) then raise exception 'Cabang antrean tidak ditemukan'; end if;
  select * into booking_record from public.bookings b
    where b.id = accept_online_booking.booking_id and b.owner_id = public.current_owner_id()
    for update;
  if not found or booking_record.status <> 'NEW' then
    raise exception 'Booking tidak ditemukan atau sudah diterima';
  end if;
  insert into public.transactions (
    owner_id, cashier_id, code, date, customer_name, customer_whatsapp, plate_number,
    vehicle_type, mechanic_name, complaint, items, total, status, payment_method,
    branch_id, booking_id
  ) values (
    public.current_owner_id(), auth.uid(),
    'WO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
    booking_record.date, booking_record.customer_name, booking_record.whatsapp,
    booking_record.plate_number, booking_record.bike_type, '-', booking_record.complaint,
    '[]'::jsonb, 0, 'pending', 'cash', accept_online_booking.branch_id, booking_record.id
  ) returning id into created_work_order_id;
  update public.bookings set status = 'ACCEPTED', work_order_id = created_work_order_id
    where id = booking_record.id;
  return created_work_order_id;
end;
$$;

create or replace function public.save_item_for_branch(payload jsonb, branch_id uuid, item_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  item_record public.items%rowtype;
  target_id uuid;
  desired_stock integer;
  current_branch_stock integer;
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'owner' then
    raise exception 'Akses katalog hanya untuk Owner';
  end if;
  if not exists (
    select 1 from public.branches b where b.id = save_item_for_branch.branch_id and b.owner_id = public.current_owner_id()
  ) then raise exception 'Cabang barang tidak ditemukan'; end if;
  if payload ->> 'type' not in ('sparepart', 'jasa') then raise exception 'Jenis barang tidak valid'; end if;

  if item_id is null then
    insert into public.items (
      owner_id, type, name, sku, price, cost, stock, min_stock, unit, commission_percent
    ) values (
      public.current_owner_id(), payload ->> 'type', coalesce(payload ->> 'name', ''),
      coalesce(payload ->> 'sku', ''), coalesce((payload ->> 'price')::numeric, 0),
      coalesce((payload ->> 'cost')::numeric, 0),
      case when payload ->> 'type' = 'sparepart' then greatest(coalesce((payload ->> 'stock')::integer, 0), 0) else null end,
      case when payload ->> 'type' = 'sparepart' then greatest(coalesce((payload ->> 'min_stock')::integer, 0), 0) else null end,
      coalesce(payload ->> 'unit', 'Pcs'), coalesce((payload ->> 'commission_percent')::numeric, 50)
    ) returning id into target_id;
    if payload ->> 'type' = 'sparepart' then
      insert into public.branch_stocks (owner_id, branch_id, item_id, stock)
      select public.current_owner_id(), b.id, target_id,
        case when b.id = save_item_for_branch.branch_id then greatest(coalesce((payload ->> 'stock')::integer, 0), 0) else 0 end
      from public.branches b
      where b.owner_id = public.current_owner_id();
    end if;
    return target_id;
  end if;

  select * into item_record from public.items i
    where i.id = save_item_for_branch.item_id and i.owner_id = public.current_owner_id()
    for update;
  if not found then raise exception 'Barang tidak ditemukan'; end if;
  target_id := item_record.id;
  if item_record.type = 'sparepart' and payload ->> 'type' = 'sparepart' then
    select stock into current_branch_stock from public.branch_stocks bs
      where bs.owner_id = public.current_owner_id()
        and bs.branch_id = save_item_for_branch.branch_id and bs.item_id = target_id for update;
    if not found then current_branch_stock := 0; end if;
    desired_stock := greatest(coalesce((payload ->> 'stock')::integer, 0), 0);
    update public.items set
      type = 'sparepart', name = payload ->> 'name', sku = payload ->> 'sku',
      price = coalesce((payload ->> 'price')::numeric, 0), cost = coalesce((payload ->> 'cost')::numeric, 0),
      stock = item_record.stock + desired_stock - coalesce(current_branch_stock, 0),
      min_stock = greatest(coalesce((payload ->> 'min_stock')::integer, 0), 0),
      unit = coalesce(payload ->> 'unit', 'Pcs'),
      commission_percent = coalesce((payload ->> 'commission_percent')::numeric, 50),
      updated_at = now()
      where id = target_id;
    insert into public.branch_stocks (owner_id, branch_id, item_id, stock)
    values (public.current_owner_id(), save_item_for_branch.branch_id, target_id, desired_stock)
    on conflict (branch_id, item_id) do update set stock = excluded.stock, updated_at = now();
    insert into public.branch_stocks (owner_id, branch_id, item_id, stock)
    select public.current_owner_id(), b.id, target_id, 0
    from public.branches b
    where b.owner_id = public.current_owner_id()
    on conflict (branch_id, item_id) do nothing;
  else
    update public.items set
      type = payload ->> 'type', name = payload ->> 'name', sku = payload ->> 'sku',
      price = coalesce((payload ->> 'price')::numeric, 0), cost = coalesce((payload ->> 'cost')::numeric, 0),
      stock = case when payload ->> 'type' = 'sparepart' then greatest(coalesce((payload ->> 'stock')::integer, 0), 0) else null end,
      min_stock = case when payload ->> 'type' = 'sparepart' then greatest(coalesce((payload ->> 'min_stock')::integer, 0), 0) else null end,
      unit = coalesce(payload ->> 'unit', 'Pcs'),
      commission_percent = coalesce((payload ->> 'commission_percent')::numeric, 50),
      updated_at = now()
      where id = target_id;
    delete from public.branch_stocks where item_id = target_id;
    if payload ->> 'type' = 'sparepart' then
      insert into public.branch_stocks (owner_id, branch_id, item_id, stock)
      select public.current_owner_id(), b.id, target_id,
        case when b.id = save_item_for_branch.branch_id then greatest(coalesce((payload ->> 'stock')::integer, 0), 0) else 0 end
      from public.branches b
      where b.owner_id = public.current_owner_id();
    end if;
  end if;
  return target_id;
end;
$$;

create or replace function public.record_stock_opname_for_branch(item_id uuid, physical_stock integer, branch_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  item_record public.items%rowtype;
  system_stock integer;
  opname_id uuid;
begin
  if auth.uid() is null or public.current_user_role() not in ('owner', 'kasir') then
    raise exception 'Akses stock opname ditolak';
  end if;
  if physical_stock < 0 then raise exception 'Stok fisik tidak valid'; end if;
  select * into item_record from public.items i
    where i.id = record_stock_opname_for_branch.item_id
      and i.owner_id = public.current_owner_id() and i.type = 'sparepart' for update;
  if not found then raise exception 'Sparepart tidak ditemukan'; end if;
  select stock into system_stock from public.branch_stocks bs
    where bs.owner_id = public.current_owner_id()
      and bs.branch_id = record_stock_opname_for_branch.branch_id
      and bs.item_id = item_record.id for update;
  if not found then raise exception 'Stok cabang belum diinisialisasi'; end if;
  insert into public.opnames (owner_id, cashier_id, item_id, branch_id, system_stock, physical_stock)
  values (public.current_owner_id(), auth.uid(), item_record.id, record_stock_opname_for_branch.branch_id, system_stock, physical_stock)
  returning id into opname_id;
  update public.branch_stocks set stock = physical_stock, updated_at = now()
    where branch_id = record_stock_opname_for_branch.branch_id and item_id = item_record.id;
  update public.items set stock = stock + physical_stock - system_stock, updated_at = now()
    where id = item_record.id;
  return opname_id;
end;
$$;

create or replace function public.transfer_stock_between_branches(
  item_id uuid, quantity integer, from_branch_id uuid, to_branch_id uuid, transfer_notes text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  item_record public.items%rowtype;
  from_stock integer;
  to_stock integer;
  transfer_id uuid;
  transfer_date date := current_date;
  transfer_prefix text;
  transfer_number text;
  next_sequence integer;
begin
  if auth.uid() is null or public.current_user_role() is distinct from 'owner' then
    raise exception 'Akses transfer stok hanya untuk Owner';
  end if;
  if quantity <= 0 or from_branch_id = to_branch_id then raise exception 'Rincian transfer tidak valid'; end if;
  if (select count(*) from public.branches b where b.owner_id = public.current_owner_id()
      and b.id in (from_branch_id, to_branch_id)) <> 2 then raise exception 'Cabang transfer tidak ditemukan'; end if;
  select * into item_record from public.items i
    where i.id = transfer_stock_between_branches.item_id
      and i.owner_id = public.current_owner_id() and i.type = 'sparepart' for update;
  if not found then raise exception 'Sparepart tidak ditemukan'; end if;
  select stock into from_stock from public.branch_stocks
    where owner_id = public.current_owner_id() and branch_id = from_branch_id and item_id = item_record.id for update;
  if not found or from_stock < quantity then raise exception 'Stok cabang asal tidak mencukupi'; end if;
  select stock into to_stock from public.branch_stocks
    where owner_id = public.current_owner_id() and branch_id = to_branch_id and item_id = item_record.id for update;
  if not found then raise exception 'Stok cabang tujuan belum diinisialisasi'; end if;
  transfer_prefix := 'TR-' || to_char(transfer_date, 'YYYYMMDD') || '-';
  perform pg_advisory_xact_lock(hashtext(public.current_owner_id()::text || ':' || transfer_prefix)::bigint);
  select count(*) + 1 into next_sequence from public.stock_transfers
    where owner_id = public.current_owner_id() and transfer_number like transfer_prefix || '%';
  transfer_number := transfer_prefix || lpad(next_sequence::text, 3, '0');
  update public.branch_stocks set stock = from_stock - quantity, updated_at = now()
    where branch_id = from_branch_id and item_id = item_record.id;
  update public.branch_stocks set stock = to_stock + quantity, updated_at = now()
    where branch_id = to_branch_id and item_id = item_record.id;
  insert into public.stock_transfers (
    owner_id, created_by, transfer_number, date, item_id, item_name, qty,
    from_branch_id, to_branch_id, notes
  ) values (
    public.current_owner_id(), auth.uid(), transfer_number, transfer_date, item_record.id,
    item_record.name, quantity, from_branch_id, to_branch_id, coalesce(transfer_notes, '')
  ) returning id into transfer_id;
  return transfer_id;
end;
$$;

grant usage on schema public to anon, authenticated;
grant select on public.branches, public.branch_stocks, public.bookings, public.stock_transfers to authenticated;
grant execute on function public.ensure_default_branches() to authenticated;
grant execute on function public.ensure_branch_stocks() to authenticated;
grant execute on function public.create_public_booking(jsonb) to anon, authenticated;
grant execute on function public.accept_online_booking(uuid, uuid) to authenticated;
grant execute on function public.save_item_for_branch(jsonb, uuid, uuid) to authenticated;
grant execute on function public.record_stock_opname_for_branch(uuid, integer, uuid) to authenticated;
grant execute on function public.transfer_stock_between_branches(uuid, integer, uuid, uuid, text) to authenticated;
revoke all on public.branches, public.branch_stocks, public.bookings, public.stock_transfers from anon;
revoke all on public.bookings, public.items, public.transactions from public, anon;
revoke all on function public.create_public_booking(jsonb) from public;
grant execute on function public.create_public_booking(jsonb) to anon, authenticated;
