import { createClient } from '../../../../lib/supabase/server';

export async function getServiceAdmin() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user || user.is_anonymous) return null;
  const { data, error } = await client.rpc('is_bodhi_super_admin');
  return !error && data === true ? { client, user } : null;
}
