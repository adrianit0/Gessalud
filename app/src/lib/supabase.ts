import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy app/.env.example to app/.env.local and fill in your Supabase project values.",
  );
}

// Single browser client for the whole app. Only the anon/publishable key is
// used here; the service role key must never reach the client bundle.
// Session persistence uses the WebView/browser localStorage, which Capacitor
// keeps across app restarts; supabase-js refreshes the token automatically.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
