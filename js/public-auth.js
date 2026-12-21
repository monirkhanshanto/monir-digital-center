(() => {
  "use strict";
  const client = window.MDC_SUPABASE;
  const openBtn = document.getElementById("userLoginBtn");
  const overlay = document.getElementById("loginOverlay");
  const closeBtn = document.getElementById("loginClose");
  const form = document.getElementById("userLoginForm");
  const error = document.getElementById("loginError");
  const submit = document.getElementById("loginSubmit");
  const open = () => { overlay.hidden = false; overlay.setAttribute("aria-hidden","false"); document.getElementById("loginEmail").focus(); };
  const close = () => { overlay.hidden = true; overlay.setAttribute("aria-hidden","true"); error.textContent = ""; };
  openBtn?.addEventListener("click", open);
  closeBtn?.addEventListener("click", close);
  overlay?.addEventListener("click", e => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !overlay.hidden) close(); });
  const params = new URLSearchParams(location.search);
  if (params.get("login") === "1") open();
  if (!form) return;
  form.addEventListener("submit", async e => {
    e.preventDefault();
    error.textContent = "";
    if (!client) { error.textContent = "Supabase সংযোগ পাওয়া যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।"; return; }
    submit.disabled = true; submit.textContent = "অপেক্ষা করুন…";
    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    try {
      const { data, error: signInError } = await client.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      const { data: profile, error: profileError } = await client.from("profiles")
        .select("id,display_name,role,is_active").eq("id", data.user.id).single();
      if (profileError) throw profileError;
      if (!profile?.is_active) {
        await client.auth.signOut();
        throw new Error("আপনার অ্যাকাউন্টটি নিষ্ক্রিয়। Main Admin-এর সঙ্গে যোগাযোগ করুন।");
      }
      location.href = "dashboard.html";
    } catch (err) {
      error.textContent = err.message === "Invalid login credentials"
        ? "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।" : (err.message || "লগইন করা যায়নি।");
    } finally {
      submit.disabled = false; submit.textContent = "লগইন";
    }
  });
})();
