// Turns `state` into HTML. One small function per screen section.

function renderHeader() {
  $("who").textContent = state.me.name;
  $("rd").textContent = state.cfg.round;
  $("cnt").textContent = state.members.length;
  $("tabAdminBtn").classList.toggle("hide", !state.me.admin);
  $("adm").classList.toggle("hide", !state.me.admin);
  $("hint").textContent = state.me.admin ? t("hintA") : t("hintU");
}

function renderNews() {
  $("news").classList.toggle("hide", !state.news.length);
  $("news").innerHTML = state.news.map(function (n) {
    var date = new Date(n.created_at).toLocaleDateString("en-GB");
    var del = state.me && state.me.admin ? " <button class=\"newsDel\" onclick=\"deleteAnnouncement('" + n.id + "')\">✕ " + t("delete") + "</button>" : "";
    return "<div class=\"newsItem\">📢 " + esc(n.body) + " <small>" + date + "</small>" + del + "</div>";
  }).join("");
}

function wonIds() {
  return state.draws.map(function (d) { return d.winner_id; });
}

function renderMembers() {
  var won = wonIds();
  var admin = state.me.admin;
  $("ml").innerHTML = state.members.map(function (m) {
    var tick = won.indexOf(m.id) >= 0 ? " <span class='won'>✓</span>" : "";
    var badge = m.role === "admin" ? " <small class='won'>" + t("adminLabel") + "</small>" : "";
    var phone = (admin && state.phones[m.id]) ? " <small>" + esc(showPhone(state.phones[m.id])) + "</small>" : "";
    var buttons = "";
    if (admin && m.id !== state.me.id) {
      var isAdmin = m.role === "admin";
      buttons =
        "<button class='g' onclick=\"setRole('" + m.id + "','" + (isAdmin ? "member" : "admin") + "')\">" +
          (isAdmin ? t("removeadmin") : t("makeadmin")) + "</button>" +
        "<button class='g' onclick=\"resetPassword('" + m.id + "')\">🔑 " + t("resetpw") + "</button>" +
        "<button class='g' onclick=\"removeMember('" + m.id + "')\">" + t("remove") + "</button>";
    }
    return "<li style='flex-wrap:wrap'><span>" + esc(m.name) + tick + badge + phone + "</span><span>" + buttons + "</span></li>";
  }).join("") || "<li><small>" + t("nomem") + "</small></li>";
}

function renderWinners() {
  $("wins").innerHTML = state.draws.map(function (d, i) {
    var date = new Date(d.created_at).toLocaleDateString("en-GB");
    var editBtn = state.me.admin
      ? " <button class='g' onclick='editWinAmount(" + d.id + "," + d.amount + ")'>✎</button>" : "";
    return "<li><span>" + (i + 1) + ". " + esc(d.names[d.winner_index]) + " <small>" + date + "</small></span>" +
           "<span><b>" + t("payout") + ": " + money(d.amount) + "</b>" + editBtn + "</span></li>";
  }).join("") || "<li><small>" + t("nowins") + "</small></li>";
}

function renderWheel() {
  var won = wonIds();
  var names = state.members
    .filter(function (m) { return won.indexOf(m.id) < 0; })
    .map(function (m) { return m.name; });
  drawWheel(names);
}

function paymentRow(p, adminView) {
  var receiptBtn = p.receipt_path
    ? "<button class='g' onclick=\"openReceipt('" + esc(p.receipt_path) + "')\">🧾 " + t("receipt") + "</button>" : "";
  var status;
  if (adminView) {
    status = "<button class='g' onclick='setPaymentConfirmed(" + p.id + "," + (!p.confirmed) + ")'>" +
             (p.confirmed ? t("ok") : t("confirm")) + "</button>";
  } else {
    status = p.confirmed ? "<span class='won'>" + t("ok") + "</span>" : "";
  }
  return "<div class='pay'>" + esc(p.month) + " — <b>" + money(p.amount) + "</b> " + receiptBtn + status + "</div>";
}

function renderMyPayments() {
  var mine = state.pays.filter(function (p) { return p.user_id === state.me.id; });
  $("mine").innerHTML = mine.length
    ? mine.map(function (p) { return paymentRow(p, false); }).join("") +
      "<small>" + t("total") + ": " + money(sumAmounts(mine)) + "</small>"
    : "<small>" + t("nopay") + "</small>";
}

function renderAdmin() {
  if (!state.me.admin) return;
  if (document.activeElement !== $("ct")) $("ct").value = state.cfg.contribution || "";

  $("allpay").innerHTML = state.members.map(function (m) {
    var ps = state.pays.filter(function (p) { return p.user_id === m.id; });
    return "<div class='pay'><b>" + esc(m.name) + "</b> <small>" + t("total") + ": " + money(sumAmounts(ps)) + "</small>" +
           ps.map(function (p) { return paymentRow(p, true); }).join("") + "</div>";
  }).join("");

  $("adminUsername").textContent = state.me.username || state.me.name;
  $("onl").innerHTML = Object.keys(state.online).map(function (key) {
    var who = state.online[key][0];
    return "<li><span>🟢 " + esc(who && who.name || "?") + "</span></li>";
  }).join("");
}

// Main entry: called after every data change
function render() {
  if (state.animating) return;               // don't redraw the wheel mid-spin
  applyTranslations();
  if (!state.me) return;
  renderHeader();
  renderNews();
  renderMembers();
  renderWinners();
  renderWheel();
  renderMyPayments();
  renderAdmin();
  showTab(currentTab());
}
