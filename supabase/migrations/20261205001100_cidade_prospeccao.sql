-- CMEC Jovem Hub — 0011 Cidade no banco de dados das meninas
alter table public.prospeccao add column if not exists cidade text check (cidade is null or length(cidade) <= 120);
