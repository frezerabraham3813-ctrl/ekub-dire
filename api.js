// Everything that talks to Supabase (auth, reads, writes). No HTML here.

// ---------- Auth ----------
async function login() {
  var loginValue = $("ae").value.trim();
  var password = $("ap").value;
  var email;
  $("ae2").textContent = "";
  if (!loginValue) { $("ae2").textContent = "Enter your email address"; return; }
  if (!password) { $("ae2").textContent = "Enter your password"; return; }

  // Existing administrator accounts use their real Gmail address.
  if (loginValue.indexOf("@") !== -1) {
    email = loginValue.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      $("ae2").textContent = "Enter a valid email address or username";
      return;
    }
  } else {
    var username = loginValue.toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
      $("ae2").textContent = t("badusername");
      return;
    }
    email = username + "@username.equb.app";
  }

  var r = await sb.auth.signInWithPassword({ email: email, password: password });

  // Backward compatibility for accounts originally registered with an Ethiopian phone number.
  if (r.error && loginValue.indexOf("@") === -1) {
    var normalizedPhone = normPhone(loginValue);
    if (normalizedPhone) {
      r = await sb.auth.signInWithPassword({
        email: normalizedPhone.replace("+", "") + "@phone.equb.app",
        password: password
      });
    }
  }

  if (r.error) {
    console.error("Supabase sign-in failed:", r.error);
    // Show the actual Supabase message so the account/password issue can be diagnosed.
    $("ae2").textContent = r.error.message || "Sign-in failed. Check your email and password.";
  } else {
    location.reload();
  }
}

async function logout() {
  await sb.auth.signOut();
  location.reload();
}

// ---------- Reading ----------
async function loadAll() {
  var s = await sb.from("settings").select("*").eq("id", 1).single();
  if (s.data) state.cfg = s.data;

  var r = await Promise.all([
    sb.from("profiles").select("*").eq("active", true).order("name"),
    sb.from("draws").select("*").eq("round", state.cfg.round).order("created_at"),
    sb.from("payments").select("*").order("created_at", { ascending: false }),
    sb.from("announcements").select("*").order("created_at", { ascending: false }).limit(3)
  ]);
  state.members = r[0].data || [];
  state.draws   = r[1].data || [];
  state.pays    = r[2].data || [];
  state.news    = r[3].data || [];

  // Phone numbers are visible to collectors only
  state.phones = {};
  if (state.me && state.me.admin) {
    var ph = await sb.from("member_phones").select("*");
    (ph.data || []).forEach(function (p) { state.phones[p.profile_id] = p.phone; });
  }
  render();
}

// ---------- Admin actions ----------
async function spin() {
  if (state.animating) return;
  if (!state.me.admin) { $("res").textContent = t("onlyA"); return; }
  var r = await sb.rpc("do_draw");           // winner is chosen on the server
  if (r.error) toast(r.error.message);
}

async function sendNews() {
  var text = $("bc").value.trim();
  if (!text) return;
  var r = await sb.from("announcements").insert({ body: text });
  if (r.error) toast(r.error.message || t("fail"));
  else { $("bc").value = ""; toast(t("sent")); loadAll(); }
}

async function deleteAnnouncement(id) {
  if (!state.me.admin || !confirm(t("deleteAsk"))) return;
  var r = await sb.from("announcements").delete().eq("id", id);
  if (r.error) toast(r.error.message || t("fail"));
  else { toast(t("deleted")); loadAll(); }
}

async function changeAdminPassword() {
  var pw = $("adminNewPassword").value;
  if (pw.length < 6) { toast(t("newpw")); return; }
  var r = await sb.auth.updateUser({ password: pw });
  if (r.error) toast(r.error.message);
  else { $("adminNewPassword").value = ""; toast(t("pwdone")); }
}

async function saveContribution() {
  await sb.from("settings").update({ contribution: Number($("ct").value) || 0 }).eq("id", 1);
}

async function startNewRound() {
  if (confirm(t("ask"))) {
    await sb.from("settings").update({ round: state.cfg.round + 1 }).eq("id", 1);
  }
}

async function removeMember(id) {
  if (confirm(t("ask"))) await sb.from("profiles").update({ active: false }).eq("id", id);
}

async function editWinAmount(drawId, current) {
  var v = prompt(t("edit"), current);
  if (v !== null) await sb.from("draws").update({ amount: Number(v) || 0 }).eq("id", drawId);
}

async function setPaymentConfirmed(id, value) {
  await sb.from("payments").update({ confirmed: value }).eq("id", id);
}

// ---------- Member actions ----------
async function submitPayment() {
  var month = $("pm").value;
  var amount = Number($("pa").value);
  var file = $("pf").files[0];
  if (!month || !amount) return;

  var path = null;
  if (file) {
    path = state.me.id + "/" + Date.now() + "-" + file.name.replace(/[^\w.\-]/g, "_");
    var up = await sb.storage.from("receipts").upload(path, file);
    if (up.error) { toast(t("fail")); return; }
  }
  var r = await sb.from("payments").insert({ month: month, amount: amount, receipt_path: path });
  if (r.error) { toast(t("fail")); return; }
  toast(t("saved"));
  $("pa").value = "";
  $("pf").value = "";
}

async function openReceipt(path) {
  var r = await sb.storage.from("receipts").createSignedUrl(path, 3600);
  if (r.data) window.open(r.data.signedUrl, "_blank");
}

// ---------- Collector actions: members and other collectors ----------
async function addMember() {
  if (!state.me || !state.me.admin) { toast("Only an admin can register members"); return; }
  var name = $("nm").value.trim();
  var username = $("nu").value.trim().toLowerCase();
  var password = $("npw").value;
  if (!name) { toast(t("name")); return; }
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) { toast(t("badusername")); return; }
  if (password.length < 6) { toast(t("newpw")); return; }
  var r = await sb.functions.invoke("admin-create-member", { body: { name: name, username: username, password: password } });
  if (r.error || (r.data && r.data.error)) {
    var msg = (r.data && r.data.error) || (r.error && r.error.message) || t("fail");
    toast(msg); return;
  }
  $("nm").value = ""; $("nu").value = ""; $("npw").value = "";
  toast(t("added")); loadAll();
}

async function setRole(id, role) {
  if (!confirm(t("ask"))) return;
  var r = await sb.rpc("admin_set_role", { p_id: id, p_role: role });
  if (r.error) toast(r.error.message);
  else loadAll();
}

async function resetPassword(id) {
  var pw = prompt(t("newpw"));
  if (!pw) return;
  var r = await sb.rpc("admin_reset_password", { p_id: id, p_password: pw });
  toast(r.error ? r.error.message : t("pwdone"));
}
