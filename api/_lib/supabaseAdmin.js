// api/_lib/supabaseAdmin.js
// Server-side Supabase client helper (prefers SUPABASE_SERVICE_ROLE_KEY when configured).

import { createClient } from '@supabase/supabase-js';

export function getSupabaseServerClient() {
  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    'https://pdjklzzxketldcwiywwo.supabase.co';
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    'sb_publishable_fbWK_m98yEfY7VwakFWZ2A_iLLGBZoA';

  return createClient(supabaseUrl, supabaseKey);
}
