import { createClient } from '@supabase/supabase-js';

let supabaseClient: any = null;

export function getSupabase() {
  if (!supabaseClient) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_ANON_KEY;
    
    if (!url || !key) {
      console.warn('Supabase keys are missing. Database features will be unavailable.');
      return null;
    }
    
    supabaseClient = createClient(url, key);
  }
  return supabaseClient;
}
