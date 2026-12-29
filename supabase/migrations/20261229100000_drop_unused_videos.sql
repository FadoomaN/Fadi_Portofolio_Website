-- The first migration creates this table, but nothing uses it and it is already
-- absent in production. Dropping it makes a new database match.
drop table if exists public.videos;
