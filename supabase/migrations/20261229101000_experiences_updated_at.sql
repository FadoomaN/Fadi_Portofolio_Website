-- Keep experiences.updated_at current, as every other editable table already does.
create trigger experiences_set_updated_at
before update on public.experiences
for each row execute function public.set_updated_at();
