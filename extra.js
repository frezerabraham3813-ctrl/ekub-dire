// Notifications, unread count, hiding seen messages, show/change password.
Object.assign(T.am, { confirmWinDelete: "ይህ አሸናፊ ይጥፋ?", notifyOn: "🔔 Notification አብራ", notifyOk: "Notification በርቷል", notifyNo: "Notification አልተፈቀደም", newMsg: "አዲስ መልዕክት", hideMine: "✕ ከእኔ አጥፋ", myPassword: "Password ቀይር", repeatPw: "Password ድገም", pwMismatch: "Password አይመሳሰልም" });
Object.assign(T.en, { confirmWinDelete: "Delete this winner?", notifyOn: "🔔 Turn on notifications", notifyOk: "Notifications are on", notifyNo: "Notifications not allowed", newMsg: "New message", hideMine: "✕ Remove for me", myPassword: "Change password", repeatPw: "Repeat password", pwMismatch: "Passwords do not match" });

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});

async function notify(title, body) {
  toast(title + ": " + body);
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    var reg = "serviceWorker" in navigator && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.showNotification(title, { body: body });
    else new Notification(title, { body: body });
  } catch (e) {}
}
async function enableNotifications() {
  var p = "Notification" in window ? await Notification.requestPermission() : "denied";
  toast(t(p === "granted" ? "notifyOk" : "notifyNo"));
}

function readIds(kind) {
  try { return JSON.parse(localStorage.getItem(kind + state.me.id)) || []; } catch (e) { return []; }
}
function saveIds(kind, ids) {
  try { localStorage.setItem(kind + state.me.id, JSON.stringify(ids.slice(-500))); } catch (e) {}
}
function visibleMessages() {
  var hidden = readIds("eqHidden");
  return state.messages.filter(function (m) { return !hidden.includes(String(m.id)); });
}
function updateUnread() {
  if (!state.me) return;
  var seen = readIds("eqSeen");
  var fresh = visibleMessages().filter(function (m) { return !seen.includes(String(m.id)); });
  if (currentTab() === "messages" && !document.hidden && fresh.length) {
    saveIds("eqSeen", seen.concat(fresh.map(function (m) { return String(m.id); })));
    fresh = [];
  }
  var b = document.querySelector('button.tab[data-tab="messages"]');
  b.textContent = t("tabMessages") + (fresh.length ? " (" + fresh.length + ")" : "");
}
var baseShowTab = showTab;
showTab = function (name) { baseShowTab(name); updateUnread(); };
document.addEventListener("visibilitychange", updateUnread);

function hideMessage(id) {
  saveIds("eqHidden", readIds("eqHidden").concat(String(id)));
  render();
}
renderMessages = function () {
  $("messageList").innerHTML = visibleMessages().map(function (m) {
    var id = esc(m.id);
    return "<article class='message'><div class='messageMeta'><b>" + esc(m.sender_name || t("member")) +
      "</b><small>" + new Date(m.created_at).toLocaleString() + "</small>" +
      "<button class='g' onclick='hideMessage(\"" + id + "\")'>" + t("hideMine") + "</button>" +
      (state.me.admin ? "<button class='g danger' onclick='deleteMessage(\"" + id + "\")'>🗑</button>" : "") +
      "</div><div>" + esc(m.body) + "</div></article>";
  }).join("") || "<p class='mu'>" + t("noMessages") + "</p>";
};

async function changeMyPassword() {
  var a = $("myPw1").value, b = $("myPw2").value;
  if (a.length < 6) return toast(t("newpw"));
  if (a !== b) return toast(t("pwMismatch"));
  var r = await sb.auth.updateUser({ password: a });
  if (r.error) return toast(r.error.message);
  $("myPw1").value = $("myPw2").value = "";
  toast(t("pwdone"));
}

// Eye button after every password box
document.querySelectorAll("input[type=password]").forEach(function (input) {
  var eye = document.createElement("button");
  eye.type = "button"; eye.className = "g"; eye.textContent = "👁";
  eye.setAttribute("aria-label", "Show password");
  eye.onclick = function () { input.type = input.type === "password" ? "text" : "password"; };
  input.insertAdjacentElement("afterend", eye);
});
