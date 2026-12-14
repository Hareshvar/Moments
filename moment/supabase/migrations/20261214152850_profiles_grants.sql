-- This project doesn't grant table access to the API roles by default, so grant it
-- explicitly. Row level security on public.profiles still limits each user to their own row.
-- Signed-out visitors (anon) get nothing.

grant select, insert, update on table public.profiles to authenticated;
