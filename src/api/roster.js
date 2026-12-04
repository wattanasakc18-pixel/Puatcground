import { supabase } from '../lib/supabase.js';

const PAGE_SIZE = 1000;

export async function getRoster(eventId) {
  const all = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('registration_roster')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at')
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    all.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return all;
}