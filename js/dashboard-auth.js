(() => {
  "use strict";
  const client = window.MDC_SUPABASE;
  window.MDC_AUTH_READY = (async () => {
    if (!client) { location.replace("index.html?login=1"); return false; }
    try {
      const { data: { session }, error } = await client.auth.getSession();
      if (error || !session) { location.replace("index.html?login=1"); return false; }
      const { data: profile, error: profileError } = await client.from("profiles")
        .select("id,display_name,role,is_active,phone,address,avatar_url").eq("id", session.user.id).single();
      if (profileError || !profile || !profile.is_active) {
        await client.auth.signOut();
        location.replace("index.html?login=1");
        return false;
      }
      window.MDC_CURRENT_USER = { id: profile.id, email: session.user.email, displayName: profile.display_name, role: profile.role, phone: profile.phone || "", address: profile.address || "", avatarUrl: profile.avatar_url || "" };
      document.documentElement.classList.add("mdc-authenticated");
      return true;
    } catch (e) {
      console.error("Dashboard authentication check failed", e);
      location.replace("index.html?login=1");
      return false;
    }
  })();
  document.getElementById("dashboardLogout")?.addEventListener("click", async () => {
    const btn = document.getElementById("dashboardLogout");
    btn.disabled = true;
    try { await client?.auth.signOut(); } finally { location.replace("index.html"); }
  });
})();
