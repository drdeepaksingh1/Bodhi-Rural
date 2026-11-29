update public.marketplace_categories set is_active = true where slug = 'equipment' and parent_id is null and not is_active;
