// Shared state and small helpers used by every other file.
var sb = supabase.createClient(SB_URL, SB_KEY);

var state = {
  me: null,                                  // { id, name, admin }
  cfg: { contribution: 0, round: 1 },        // settings row
  members: [],
  phones: {},                                // profile id -> phone (admins only)                               // active profiles
  draws: [],                                 // draws of the current round
  pays: [],                                  // payments this user may see
  news: [],                                  // latest announcements
  messages: [],                              // shared member messages
  online: {},                                // Realtime presence state
  animating: false,                          // true while the wheel is spinning
  presenceChannel: null
};

function $(id) {
  return document.getElementById(id);
}

// Always escape database text before putting it into HTML
function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function money(v) {
  return Number(v || 0).toLocaleString() + " " + t("cur");
}

function sumAmounts(list) {
  return list.reduce(function (sum, p) { return sum + Number(p.amount); }, 0);
}

function toast(message) {
  var el = $("toast");
  el.textContent = message;
  el.style.display = "block";
  setTimeout(function () { el.style.display = "none"; }, 5000);
}

// ---------- Phone numbers ----------
// Ethiopian numbers: 0911223344, 911223344 or +251911223344  ->  "+251911223344"
function normPhone(raw) {
  var d = String(raw || "").replace(/\D/g, "");
  if (d.length === 12 && d.indexOf("251") === 0) return "+" + d;
  if (d.length === 10 && d.charAt(0) === "0") return "+251" + d.slice(1);
  if (d.length === 9) return "+251" + d;
  return null;
}

// The phone number is the login name. Supabase wants an email, so we derive a private one.
function phoneEmail(phone) {
  return phone.replace("+", "") + "@phone.equb.app";
}

function showPhone(phone) {
  return phone.replace("+251", "0");
}

// User-selectable appearance (saved on this device).
function applyTheme() {
  var theme = localStorage.getItem("eqTheme") || "light";
  document.documentElement.setAttribute("data-theme", theme);
  var b = $("themeBtn");
  if (b) b.textContent = theme === "dark" ? "☀️" : "🌙";
}
function toggleTheme() {
  var next = (localStorage.getItem("eqTheme") || "light") === "dark" ? "light" : "dark";
  localStorage.setItem("eqTheme", next); applyTheme();
}

// ---------- Tabs ----------
function showTab(name) {
  if (name === "admin" && !(state.me && state.me.admin)) name = "draw";
  try { sessionStorage.setItem("eqTab", name); } catch (e) {}
  document.querySelectorAll(".pane").forEach(function (p) {
    p.classList.toggle("on", p.id === "pane-" + name || (name === "admin" && p.id === "adm"));
  });
  document.querySelectorAll("button.tab").forEach(function (b) {
    b.classList.toggle("on", b.getAttribute("data-tab") === name);
  });
}
function currentTab() {
  var n = "draw";
  try { n = sessionStorage.getItem("eqTab") || "draw"; } catch (e) {}
  return n;
}
