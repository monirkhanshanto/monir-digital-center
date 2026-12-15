(() => {
  "use strict";
  const client = window.MDC_SUPABASE;
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fallback = "assets/profile.png";
  let profile = null;
  let avatarDisplayUrl = fallback;
  async function resolveAvatar(path) {
    if (!path) return fallback;
    let objectPath = path;
    if (/^https?:\/\//i.test(path)) {
      try {
        const parsed = new URL(path);
        const marker = "/storage/v1/object/public/profile-avatars/";
        const at = parsed.pathname.indexOf(marker);
        if (at < 0) return fallback;
        objectPath = decodeURIComponent(parsed.pathname.slice(at + marker.length));
      } catch { return fallback; }
    }
    const { data, error } = await client.storage.from("profile-avatars").createSignedUrl(objectPath, 3600);
    if (error) { console.warn("Private avatar URL could not be created", error); return fallback; }
    return data.signedUrl;
  }

  function toast(message) {
    const el = $("toast");
    if (!el) return;
    el.textContent = message; el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2600);
  }
  function renderHeader() {
    const user = window.MDC_CURRENT_USER || {};
    $("topProfileName").textContent = profile?.display_name || user.displayName || "ব্যবহারকারী";
    $("topProfileEmail").textContent = user.email || "";
    $("topProfileAvatar").src = avatarDisplayUrl || fallback;
  }
  async function loadProfile() {
    await window.MDC_AUTH_READY;
    if (!window.MDC_CURRENT_USER || !client) return;
    const { data, error } = await client.from("profiles")
      .select("id,display_name,phone,address,avatar_url,role,is_active")
      .eq("id", window.MDC_CURRENT_USER.id).single();
    if (error) { console.error("Profile load failed", error); toast("প্রোফাইল লোড করা যায়নি"); return; }
    profile = data; avatarDisplayUrl = await resolveAvatar(profile.avatar_url); renderHeader();
  }
  function closeDropdown() {
    $("profileDropdown")?.classList.add("hidden");
    $("profileTrigger")?.setAttribute("aria-expanded", "false");
  }
  function showModal() {
    if (!$("profileModal")) {
      const modal = document.createElement("div");
      modal.id = "profileModal"; modal.className = "profile-modal";
      modal.innerHTML = `
        <div class="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profileModalTitle">
          <div class="profile-dialog-head"><div><h2 id="profileModalTitle">আমার প্রোফাইল</h2><p>আপনার ব্যক্তিগত তথ্য ও অ্যাকাউন্ট সেটিংস</p></div><button type="button" class="profile-close" id="closeProfileModal" aria-label="বন্ধ করুন">×</button></div>
          <form id="profileForm">
            <div class="profile-photo-row"><img id="profilePreview" src="${fallback}" alt="প্রোফাইল ছবি"><div><label class="profile-upload-label" for="profilePhoto">ছবি পরিবর্তন করুন</label><input id="profilePhoto" type="file" accept="image/*"><small>JPG, PNG বা WebP · সর্বোচ্চ 3 MB</small></div></div>
            <div class="profile-form-grid">
              <label>পূর্ণ নাম<input id="profileName" type="text" maxlength="100" required></label>
              <label>ইমেইল<input id="profileEmail" type="email" readonly></label>
              <label>মোবাইল নম্বর<input id="profilePhone" type="tel" maxlength="30"></label>
              <label>ঠিকানা<input id="profileAddress" type="text" maxlength="250"></label>
            </div>
            <div class="profile-form-actions"><button class="btn btn-primary" id="saveProfile" type="submit">তথ্য সংরক্ষণ</button></div>
          </form>
          <div class="profile-password">
            <h3>পাসওয়ার্ড পরিবর্তন</h3>
            <form id="passwordForm"><label>নতুন পাসওয়ার্ড<div class="password-input-wrap"><input id="newPassword" name="new-password" type="password" minlength="8" autocomplete="new-password" required placeholder="কমপক্ষে ৮ অক্ষর"><button class="password-visibility-toggle" type="button" data-toggle-password="newPassword" aria-label="পাসওয়ার্ড দেখান" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></label><label>পাসওয়ার্ড নিশ্চিত করুন<div class="password-input-wrap"><input id="confirmPassword" name="confirm-password" type="password" minlength="8" autocomplete="new-password" required><button class="password-visibility-toggle" type="button" data-toggle-password="confirmPassword" aria-label="পাসওয়ার্ড দেখান" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div></label><button class="btn btn-light" type="submit">পাসওয়ার্ড আপডেট</button></form>
          </div>
          <div class="profile-dialog-foot"><span id="profileRole"></span><button class="btn btn-danger" id="modalLogout" type="button">Logout</button></div>
        </div>`;
      document.body.appendChild(modal);
      $("closeProfileModal").addEventListener("click", closeModal);
      modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
      $("profilePhoto").addEventListener("change", previewPhoto);
      $("profileForm").addEventListener("submit", saveProfile);
      $("passwordForm").addEventListener("submit", changePassword);
      $("modalLogout").addEventListener("click", logout);
    }
    $("profileName").value = profile?.display_name || "";
    $("profileEmail").value = window.MDC_CURRENT_USER?.email || "";
    $("profilePhone").value = profile?.phone || "";
    $("profileAddress").value = profile?.address || "";
    $("profilePreview").src = avatarDisplayUrl || fallback;
    $("profileRole").textContent = ({main_admin:"প্রধান প্রশাসক",admin:"অ্যাডমিন",user:"ইউজার"}[profile?.role] || "ইউজার");
    $("profileModal").classList.add("open");
    document.body.classList.add("profile-modal-open");
  }
  function closeModal() { $("profileModal")?.classList.remove("open"); document.body.classList.remove("profile-modal-open"); }
  function previewPhoto() {
    const file = $("profilePhoto").files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast("শুধু ছবি নির্বাচন করুন"); $("profilePhoto").value=""; return; }
    if (file.size > 3*1024*1024) { toast("ছবির সাইজ ৩ MB-এর মধ্যে রাখুন"); $("profilePhoto").value=""; return; }
    $("profilePreview").src = URL.createObjectURL(file);
  }
  async function saveProfile(e) {
    e.preventDefault();
    const btn = $("saveProfile"); btn.disabled = true; btn.textContent = "সংরক্ষণ হচ্ছে...";
    try {
      const uid = window.MDC_CURRENT_USER.id;
      let avatarUrl = profile?.avatar_url || null;
      const file = $("profilePhoto").files?.[0];
      if (file) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g,"") || "jpg";
        const path = `${uid}/avatar-${Date.now()}.${ext}`;
        const { error: uploadError } = await client.storage.from("profile-avatars").upload(path, file, { upsert:true, contentType:file.type, cacheControl:"3600" });
        if (uploadError) throw uploadError;
        avatarUrl = path;
        avatarDisplayUrl = await resolveAvatar(path);
      }
      const payload = { display_name:$("profileName").value.trim(), phone:$("profilePhone").value.trim(), address:$("profileAddress").value.trim(), avatar_url:avatarUrl };
      const { error } = await client.rpc("update_my_profile", { p_display_name:payload.display_name, p_phone:payload.phone, p_address:payload.address, p_avatar_url:payload.avatar_url });
      if (error) throw error;
      profile = { ...profile, ...payload };
      window.MDC_CURRENT_USER.displayName = payload.display_name;
      renderHeader(); closeModal(); toast("প্রোফাইল সফলভাবে আপডেট হয়েছে");
    } catch (err) {
      console.error("Profile update failed", err);
      toast(err.message || "প্রোফাইল আপডেট করা যায়নি");
    } finally { btn.disabled=false; btn.textContent="তথ্য সংরক্ষণ"; }
  }
  async function changePassword(e) {
    e.preventDefault();
    const password = $("newPassword").value;
    if (password !== $("confirmPassword").value) { toast("দুটি পাসওয়ার্ড মিলছে না"); return; }
    const btn = e.submitter; btn.disabled = true;
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      $("passwordForm").reset(); toast("পাসওয়ার্ড পরিবর্তন হয়েছে");
    } catch (err) { toast(err.message || "পাসওয়ার্ড পরিবর্তন করা যায়নি"); }
    finally { btn.disabled=false; }
  }
  async function logout() {
    try { const { error } = await client.auth.signOut(); if (error) throw error; location.replace("index.html"); }
    catch (e) { toast(e.message || "Logout করা যায়নি"); }
  }
  $("profileTrigger")?.addEventListener("click", () => {
    const menu = $("profileDropdown"), open = menu.classList.contains("hidden");
    menu.classList.toggle("hidden", !open); $("profileTrigger").setAttribute("aria-expanded", String(open));
  });
  $("openProfile")?.addEventListener("click", () => { closeDropdown(); showModal(); });
  $("profileLogout")?.addEventListener("click", logout);
  document.addEventListener("click", e => { if (!$("profileMenu")?.contains(e.target)) closeDropdown(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });
  loadProfile();
})();
