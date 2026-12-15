/* Browser-safe Supabase configuration. Publishable keys are intended for client use.
   Never put a service_role or secret key in this file. */
(() => {
  const SUPABASE_URL = "https://enndfyaatdlowyzehunr.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_RIC50QH97p_BlkWr87DuJA_lOg1NPTx";
  if (!window.supabase?.createClient) {
    console.error("Supabase SDK could not be loaded.");
    window.MDC_SUPABASE = null;
    return;
  }
  window.MDC_SUPABASE = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
})();
