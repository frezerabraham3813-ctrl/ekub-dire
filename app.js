// Start-up and live (Realtime) connections.

function listenToChanges() {
  // Database changes: everyone gets them live
  sb.channel("db")
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" },
        function (p) { if (p.new.sender_name !== state.me.name) notify(t("newMsg"), (p.new.sender_name || "") + " - " + p.new.body); })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "draws" },
        function (p) { playDraw(p.new); })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "announcements" },
        function (p) { if (!state.me.admin) notify("📢 " + t("title"), p.new.body); loadAll(); })
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "announcements" }, loadAll)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "draws" }, loadAll)
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "draws" }, loadAll)
    .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, loadAll)
    .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, loadAll)
    .on("postgres_changes", { event: "*", schema: "public", table: "settings" }, loadAll)
    .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, loadAll)
    .subscribe();

  // Presence: who is online right now
  var presence = sb.channel("online", { config: { presence: { key: state.me.id } } });
  presence
    .on("presence", { event: "sync" }, function () {
      state.online = presence.presenceState();
      render();
    })
    .on("presence", { event: "join" }, function (e) {
      if (state.me.admin && e.key !== state.me.id) {
        var p = e.newPresences[0];
        var who = (p && p.name || t("member"));
        toast(who + " " + t("joined"));
        if ("Notification" in window) {
          if (Notification.permission === "granted") new Notification(t("online"), { body: who + " " + t("joined") });
          else if (Notification.permission === "default") Notification.requestPermission();
        }
      }
    })
    .subscribe(function (status) {
      if (status === "SUBSCRIBED") presence.track({ name: state.me.name });
    });
}

async function boot() {
  applyTheme();
  render();
  $("wheel").addEventListener("click", spin);

  var session = await sb.auth.getSession();
  if (!session.data.session) {
    $("auth").classList.remove("hide");
    return;
  }

  var profile = await sb.from("profiles").select("*").eq("id", session.data.session.user.id).single();
  if (!profile.data || profile.data.active === false) {
    await sb.auth.signOut();
    $("auth").classList.remove("hide");
    return;
  }

  state.me = {
    id: profile.data.id,
    name: profile.data.name,
    admin: profile.data.role === "admin",
    username: profile.data.username || session.data.session.user.user_metadata.username || "",
    email: session.data.session.user.email || ""
  };
  $("app").classList.remove("hide");
  await loadAll();
  listenToChanges();
}

boot();
