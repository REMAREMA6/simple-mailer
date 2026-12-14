/* Simple Mailer app shell: sidebar (desktop), tab bar (mobile), tab icons and the Home dashboard.
   Loaded by queue-runner.js on every signed-in page. Static markup only; all data uses textContent. */
(() => {
  if (window.__simpleMailerShell) return;
  window.__simpleMailerShell = true;
  const main = document.querySelector("main");
  if (!main || document.body.classList.contains("center")) return;

  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    at: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    arrow: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>'
  };
  const svg = (name, cls) => '<svg class="i' + (cls ? " " + cls : "") + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + "</svg>";
  const el = (tag, cls, html) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html !== undefined) node.innerHTML = html;
    return node;
  };
  const text = (tag, cls, value) => {
    const node = el(tag, cls);
    node.textContent = value;
    return node;
  };

  const path = location.pathname.replace(/\/+$/, "") || "/";
  const NAV = [
    ["/", "Home", "Home", "home"],
    ["/compose", "Compose", "Compose", "send"],
    ["/history", "Send history", "History", "clock"],
    ["/settings/recipients", "Contacts", "Contacts", "users"],
    ["/settings/sender", "Sender settings", "Sender", "at"]
  ];

  async function signOut() {
    try { await fetch("/auth/logout", { method: "POST" }); } catch { /* leave anyway */ }
    location.href = "/login";
  }

  function buildNav(cls, labelIndex) {
    const nav = el("nav", cls);
    nav.setAttribute("aria-label", "Main navigation");
    for (const item of NAV) {
      const link = el("a", "", svg(item[3]));
      link.href = item[0];
      link.append(text("span", "", item[labelIndex]));
      if (item[0] === path) link.setAttribute("aria-current", "page");
      nav.append(link);
    }
    return nav;
  }

  // ---- Shell frame ----
  const shell = el("div", "shell");
  const sidebar = el("aside", "sidebar");
  const logo = el("a", "logo", '<span class="mark"></span>');
  logo.href = "/";
  logo.append(text("span", "", "Simple Mailer"));
  const foot = el("div", "side-foot");
  const account = el("div", "account");
  const avatar = text("span", "avatar", "·");
  const email = text("span", "account-email", "Signed in");
  account.append(avatar, email);
  const out = el("button", "signout secondary", svg("out"));
  out.type = "button";
  out.append(text("span", "", "Sign out"));
  out.addEventListener("click", signOut);
  foot.append(account, out);
  sidebar.append(logo, buildNav("side-nav", 1), foot);

  const topbar = el("header", "topbar");
  const topLogo = el("a", "logo", '<span class="mark"></span>');
  topLogo.href = "/";
  topLogo.append(text("span", "", "Simple Mailer"));
  const topOut = el("button", "signout secondary", svg("out"));
  topOut.type = "button";
  topOut.setAttribute("aria-label", "Sign out");
  topOut.addEventListener("click", signOut);
  topbar.append(topLogo, topOut);

  const content = el("div", "content");
  document.body.classList.add("has-shell");
  main.before(shell);
  content.append(main);
  shell.append(sidebar, content);
  shell.before(topbar);
  document.body.append(buildNav("tabbar", 2));

  fetch("/auth/session").then((r) => (r.ok ? r.json() : null)).then((session) => {
    if (!session || !session.email) return;
    email.textContent = session.email;
    avatar.textContent = session.email.charAt(0);
  }).catch(() => {});

  // ---- Icons on in-page tabs ----
  const TAB_ICONS = { compose: "pen", drafts: "file", templates: "layout", contacts: "user", groups: "users", import: "upload" };
  for (const tab of document.querySelectorAll(".tab[data-tab]")) {
    const icon = TAB_ICONS[tab.dataset.tab];
    if (icon) tab.insertAdjacentHTML("afterbegin", svg(icon));
  }

  // ---- Alerts on every page ----
  const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject()));
  const usageRequest = get("/api/usage");
  usageRequest.then((usage) => {
    const alerts = [];
    if (!usage.sendingEnabled) alerts.push(["bad", "Sending is switched off on this server. Nothing will be sent."]);
    else if (usage.level === "reached") alerts.push(["bad", "You have used all of today's sends. More open at " + new Date(usage.resetsAt).toLocaleString() + "."]);
    else if (usage.level === "near") alerts.push(["warn", "Close to today's limit: " + usage.remainingToday + " send(s) left."]);
    if (usage.unknown) alerts.push(["warn", usage.unknown + " email(s) have an unknown result. Check send history before sending them again."]);
    for (const [kind, message] of alerts.reverse()) {
      const note = text("div", "alert " + kind, message);
      note.setAttribute("role", "status");
      main.prepend(note);
    }
  }).catch(() => {});

  // ---- Home dashboard ----
  if (path !== "/") return;
  for (const child of main.children) if (!child.classList.contains("alert")) child.classList.add("legacy");

  const wrap = el("div", "dash");
  const hero = el("section", "hero");
  const heroCopy = el("div", "hero-copy");
  heroCopy.append(text("p", "eyebrow", "Overview"), el("h1", "", "Know what was sent, <strong>and what wasn’t.</strong>"), text("p", "", "Every recipient gets a separate email and its own status."));
  const cta = el("a", "btn", "<span>New message</span>" + svg("arrow"));
  cta.href = "/compose";
  heroCopy.append(cta);
  const art = el("figure", "hero-art");
  const image = el("img");
  image.src = "https://images.unsplash.com/photo-1646768776128-c581bbe6ffdb?auto=format&fit=crop&w=700&q=70";
  image.alt = "";
  image.addEventListener("error", () => art.remove());
  art.append(image, text("figcaption", "", "Photo: Ryan Ancill / Unsplash"));
  hero.append(heroCopy, art);

  const card = (cls, key) => {
    const node = el("section", "card " + cls);
    node.append(text("p", "k", key));
    return node;
  };
  const allowance = card("allowance-card", "Remaining today");
  const bigValue = text("p", "big", "—");
  const bigNote = text("p", "s", "Loading today's usage…");
  const tiles = el("div", "tiles");
  const chart = el("div", "bars");
  allowance.append(bigValue, bigNote, tiles, chart, text("p", "s", "Accepted or delivered per day, last 30 days (UTC)."));

  const gauge = card("dark gauge-card", "Delivery confirmed");
  const gaugeValue = text("p", "big", "—");
  const gaugeArc = el("div", "gauge", '<svg viewBox="0 0 120 66" aria-hidden="true"><path class="track" d="M10 60a50 50 0 0 1 100 0"/><path class="fill" style="display:none" pathLength="100" stroke-dasharray="0 100" d="M10 60a50 50 0 0 1 100 0"/></svg>');
  const gaugeNote = text("p", "s", "");
  gauge.append(gaugeValue, gaugeArc, gaugeNote);

  const senderCard = card("sender-card", "Sender");
  const senderName = text("p", "v", "Loading…");
  const senderMail = text("p", "s", "");
  const senderLink = el("a", "btn ghost", "<span>Sender settings</span>");
  senderLink.href = "/settings/sender";
  senderCard.append(senderName, senderMail, senderLink);

  const listCard = (cls, title) => {
    const node = card(cls, title);
    const list = el("div");
    list.append(text("p", "s", "Loading…"));
    node.append(list);
    return [node, list];
  };
  const [okCard, okList] = listCard("half", "Recent successful sends");
  const [badCard, badList] = listCard("half", "Failed and blocked");

  const guide = card("full", "How sending works");
  const steps = el("ol", "steps");
  for (const [title, body] of [["Set a sender", "Verify the address you send from."], ["Write and preview", "Paste addresses or pick a group."], ["Send and watch", "Progress, failures and reasons show as they happen."], ["Check history", "Accepted is not the same as delivered or replied."]]) {
    const item = el("li");
    item.append(text("strong", "", title), text("span", "", body));
    steps.append(item);
  }
  guide.append(steps);

  const bento = el("div", "bento");
  bento.append(allowance, gauge, senderCard, okCard, badCard, guide);
  wrap.append(hero, bento);
  main.append(wrap);

  const fill = (list, rows, empty) => {
    list.replaceChildren();
    if (!rows.length) return list.append(text("p", "s", empty));
    for (const item of rows) {
      const row = el("a", "act-row");
      row.href = "/history";
      const info = el("div");
      info.append(text("strong", "", item.email), text("small", "", item.status === "accepted" || item.status === "delivered" ? new Date(item.at).toLocaleString() : window.SM.explain(item.status, item.reason)));
      row.append(info, window.SM.badge(item.status));
      list.append(row);
    }
  };

  const ui = new Promise((resolve) => {
    if (window.SM) return resolve();
    const script = el("script");
    script.src = "/static/ui.js";
    script.onload = resolve;
    document.head.append(script);
  });

  Promise.all([usageRequest, ui]).then(([usage]) => {
    bigValue.textContent = usage.remainingToday;
    bigNote.textContent = "of " + usage.dailyLimit + " daily sends. Resets " + new Date(usage.resetsAt).toLocaleString() + "."
      + (usage.provider.available ? " Brevo reports " + usage.provider.remaining + " credits left." : " Brevo's own allowance could not be read.");
    for (const [label, value] of [["Sent today", usage.sentToday], ["Processing", usage.processing], ["Waiting", usage.waiting], ["Failed", usage.failedToday], ["Blocked", usage.blockedToday], ["Single / bulk", usage.individualToday + " / " + usage.bulkToday]]) {
      const tile = el("div");
      tile.append(text("strong", "", String(value)), text("span", "", label));
      tiles.append(tile);
    }
    const byDay = new Map(usage.daily.map((item) => [item.day, item.recipients]));
    const max = Math.max(1, ...byDay.values());
    for (let back = 29; back >= 0; back -= 1) {
      const day = new Date(Date.now() - back * 86400000).toISOString().slice(0, 10);
      const count = byDay.get(day) || 0;
      const bar = el("i", count ? "on" : "");
      bar.style.height = (count ? 12 + 88 * count / max : 6) + "%";
      bar.title = day + ": " + count;
      chart.append(bar);
    }
    const delivered = usage.totals.delivered || 0;
    const handed = delivered + (usage.totals.accepted || 0) + (usage.totals.bounced || 0);
    const percent = handed ? Math.round(100 * delivered / handed) : 0;
    gaugeValue.textContent = handed ? percent + "%" : "—";
    const fillArc = gaugeArc.querySelector(".fill");
    fillArc.style.display = percent ? "" : "none";
    fillArc.setAttribute("stroke-dasharray", percent + " 100");
    gaugeNote.textContent = handed ? delivered + " of " + handed + " handed to the provider are confirmed delivered." : "Nothing sent yet. Delivery reports appear here.";
    fill(okList, usage.recentAccepted, "No successful sends yet.");
    fill(badList, usage.recentFailures, "Nothing has failed or been blocked.");
  }).catch(() => {
    bigNote.textContent = "Today's usage could not be loaded. Refresh to try again.";
    fill(okList, [], "Unavailable right now.");
    fill(badList, [], "Unavailable right now.");
  });

  get("/api/composition/context").then((context) => {
    const sender = context.sender || {};
    const configured = Boolean(sender.display_name && sender.sender_email);
    senderName.textContent = configured ? sender.display_name : "Not set up yet";
    senderMail.textContent = configured ? sender.sender_email + (sender.sender_verified ? " · verified" : " · awaiting verification. Sending is blocked until then.") : "Add a sender to start sending.";
  }).catch(() => { senderName.textContent = "Unavailable"; });
})();
