create type public.app_role as enum ('tourist','guide');
create type public.booking_status as enum ('pending','accepted','rejected','cancelled','completed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile read" on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles read" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create table public.guides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete cascade,
  display_name text not null default '',
  photo_url text,
  bio text not null default '',
  languages text[] not null default '{}',
  city text not null default '',
  country text not null default 'Bolivia',
  specialties text[] not null default '{}',
  price_per_hour numeric(10,2) not null default 0,
  years_experience int not null default 0,
  published boolean not null default false,
  is_demo boolean not null default false,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  created_at timestamptz not null default now(),
  constraint price_nonneg check (price_per_hour >= 0),
  constraint exp_nonneg check (years_experience >= 0)
);
grant select on public.guides to anon;
grant select, update on public.guides to authenticated;
grant all on public.guides to service_role;
alter table public.guides enable row level security;
create policy "public read published" on public.guides for select to anon, authenticated using (published = true or user_id = auth.uid());
create policy "guide updates own" on public.guides for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- protect rating / demo columns from client edits
create or replace function public.guides_protect()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_setting('app.internal', true) = '1' then return new; end if;
  new.rating_avg := old.rating_avg;
  new.rating_count := old.rating_count;
  new.is_demo := old.is_demo;
  new.user_id := old.user_id;
  return new;
end $$;
create trigger guides_protect before update on public.guides for each row execute function public.guides_protect();

create table public.guide_photos (
  id uuid primary key default gen_random_uuid(),
  guide_id uuid not null references public.guides(id) on delete cascade,
  url text not null,
  caption text not null default '',
  created_at timestamptz not null default now()
);
grant select on public.guide_photos to anon;
grant select, insert, delete on public.guide_photos to authenticated;
grant all on public.guide_photos to service_role;
alter table public.guide_photos enable row level security;
create policy "photos public read" on public.guide_photos for select to anon, authenticated
  using (exists (select 1 from public.guides g where g.id = guide_id and (g.published or g.user_id = auth.uid())));
create policy "photos own insert" on public.guide_photos for insert to authenticated
  with check (exists (select 1 from public.guides g where g.id = guide_id and g.user_id = auth.uid()));
create policy "photos own delete" on public.guide_photos for delete to authenticated
  using (exists (select 1 from public.guides g where g.id = guide_id and g.user_id = auth.uid()));

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  tourist_id uuid not null references public.profiles(id) on delete cascade,
  guide_id uuid not null references public.guides(id) on delete cascade,
  tourist_name text not null default '',
  booking_date date not null,
  start_time time not null,
  duration_hours numeric(4,1) not null,
  message text not null default '',
  status booking_status not null default 'pending',
  created_at timestamptz not null default now(),
  constraint dur_range check (duration_hours > 0 and duration_hours <= 12),
  constraint msg_len check (char_length(message) <= 1000)
);
grant select, insert, update on public.bookings to authenticated;
grant all on public.bookings to service_role;
alter table public.bookings enable row level security;
create policy "bookings read parties" on public.bookings for select to authenticated
  using (tourist_id = auth.uid() or exists (select 1 from public.guides g where g.id = guide_id and g.user_id = auth.uid()));
create policy "tourist creates booking" on public.bookings for insert to authenticated
  with check (tourist_id = auth.uid() and status = 'pending' and public.has_role(auth.uid(),'tourist'));
create policy "parties update booking" on public.bookings for update to authenticated
  using (tourist_id = auth.uid() or exists (select 1 from public.guides g where g.id = guide_id and g.user_id = auth.uid()));

create or replace function public.bookings_validate()
returns trigger language plpgsql security definer set search_path = public as $$
declare g public.guides;
begin
  select * into g from public.guides where id = new.guide_id;
  if tg_op = 'INSERT' then
    if g.id is null or not g.published then raise exception 'Guía no disponible'; end if;
    if g.is_demo then raise exception 'Los guías de demostración no aceptan reservas'; end if;
    if new.booking_date < current_date then raise exception 'La fecha debe ser futura'; end if;
    select coalesce(full_name,'') into new.tourist_name from public.profiles where id = new.tourist_id;
    new.status := 'pending';
    return new;
  end if;
  -- update: only status may change, with allowed transitions
  if new.tourist_id <> old.tourist_id or new.guide_id <> old.guide_id or new.booking_date <> old.booking_date
     or new.start_time <> old.start_time or new.duration_hours <> old.duration_hours or new.message <> old.message
     or new.tourist_name <> old.tourist_name then
    raise exception 'Solo se puede cambiar el estado';
  end if;
  if new.status = old.status then return new; end if;
  if auth.uid() = g.user_id then
    if (old.status = 'pending' and new.status in ('accepted','rejected')) or (old.status = 'accepted' and new.status = 'completed') then return new; end if;
  elsif auth.uid() = old.tourist_id then
    if old.status in ('pending','accepted') and new.status = 'cancelled' then return new; end if;
  end if;
  raise exception 'Cambio de estado no permitido';
end $$;
create trigger bookings_validate before insert or update on public.bookings for each row execute function public.bookings_validate();

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  guide_id uuid not null references public.guides(id) on delete cascade,
  tourist_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_name text not null default '',
  rating int not null,
  comment text not null default '',
  created_at timestamptz not null default now(),
  constraint rating_range check (rating between 1 and 5),
  constraint comment_len check (char_length(comment) <= 1000)
);
grant select on public.reviews to anon;
grant select, insert on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "reviews public read" on public.reviews for select to anon, authenticated using (true);
create policy "review own completed booking" on public.reviews for insert to authenticated
  with check (tourist_id = auth.uid() and exists (
    select 1 from public.bookings b where b.id = booking_id and b.tourist_id = auth.uid() and b.status = 'completed' and b.guide_id = reviews.guide_id));

create or replace function public.reviews_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.internal','1',true);
  update public.guides g set
    rating_count = (select count(*) from public.reviews where guide_id = new.guide_id),
    rating_avg = coalesce((select avg(rating) from public.reviews where guide_id = new.guide_id),0)
  where g.id = new.guide_id;
  perform set_config('app.internal','0',true);
  return new;
end $$;
create or replace function public.reviews_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  select split_part(coalesce(full_name,''),' ',1) into new.reviewer_name from public.profiles where id = new.tourist_id;
  return new;
end $$;
create trigger reviews_before before insert on public.reviews for each row execute function public.reviews_before();
create trigger reviews_after after insert on public.reviews for each row execute function public.reviews_after();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role','tourist');
        n text := coalesce(new.raw_user_meta_data->>'full_name','');
begin
  if r not in ('tourist','guide') then r := 'tourist'; end if;
  insert into public.profiles (id, full_name) values (new.id, n);
  insert into public.user_roles (user_id, role) values (new.id, r::app_role);
  if r = 'guide' then
    insert into public.guides (user_id, display_name) values (new.id, n);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.reviews_after() from public, anon, authenticated;
revoke execute on function public.reviews_before() from public, anon, authenticated;
revoke execute on function public.bookings_validate() from public, anon, authenticated;

-- Demo guides (clearly marked, cannot receive bookings)
insert into public.guides (display_name, photo_url, bio, languages, city, country, specialties, price_per_hour, years_experience, published, is_demo, rating_avg, rating_count) values
('Mariela Quispe', '/demo/guide-1.jpg', 'Nacida en La Paz, guío recorridos por el Lago Titicaca e Isla del Sol. Me apasiona compartir la cultura aymara.', '{Español,Aymara,Inglés}', 'La Paz', 'Bolivia', '{Cultural,Aventura}', 25, 8, true, true, 0, 0),
('Diego Fernández', '/demo/guide-2.jpg', 'Especialista en el Salar de Uyuni y lagunas altiplánicas. Expediciones de 1 a 3 días con fotografía.', '{Español,Inglés,Portugués}', 'Uyuni', 'Bolivia', '{Naturaleza,Fotografía,Aventura}', 35, 12, true, true, 0, 0),
('Lucía Rojas', '/demo/guide-3.jpg', 'Recorridos por la ciudad blanca de Sucre, museos y gastronomía chuquisaqueña.', '{Español,Francés,Inglés}', 'Sucre', 'Bolivia', '{Cultural,Gastronomía,Historia}', 20, 5, true, true, 0, 0),
('Carlos Mamani', '/demo/guide-1.jpg', 'Trekking en la Cordillera Real y la Muerte Road en bicicleta. Guía certificado de montaña.', '{Español,Inglés}', 'La Paz', 'Bolivia', '{Aventura,Naturaleza}', 40, 10, true, true, 0, 0),
('Ana Suárez', '/demo/guide-3.jpg', 'Selva amazónica en Rurrenabaque: Parque Madidi, pampas y comunidades locales.', '{Español,Inglés,Alemán}', 'Rurrenabaque', 'Bolivia', '{Naturaleza,Ecoturismo}', 30, 7, true, true, 0, 0),
('Jorge Vargas', '/demo/guide-2.jpg', 'Santa Cruz y las Misiones Jesuíticas de Chiquitos. Historia, música barroca y naturaleza.', '{Español,Portugués}', 'Santa Cruz', 'Bolivia', '{Historia,Cultural}', 18, 4, true, true, 0, 0);