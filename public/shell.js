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

  // ---- Home dashboard ----
  if (path !== "/") return;
  for (const child of main.children) child.classList.add("legacy");

  const wrap = el("div", "dash");
  const hero = el("section", "hero");
  const heroCopy = el("div", "hero-copy");
  heroCopy.append(text("p", "eyebrow", "Overview"), el("h1", "", "Know what was sent, <strong>and what wasn’t.</strong>"), text("p", "", "Every recipient gets a separate email and its own status."));
  const ctaBtn = el("a", "btn", "<span>New message</span>" + svg("arrow"));
  ctaBtn.href = "/compose";
  heroCopy.append(ctaBtn);
  const art = el("figure", "hero-art");
  const image = el("img");
  image.alt = "";
  image.addEventListener("error", () => art.remove());
  image.src = "/static/img/hero.jpg";
  art.append(image, text("figcaption", "", "Photo: Ryan Ancill / Unsplash"));
  hero.append(heroCopy, art);

  const card = (cls, key) => {
    const node = el("section", "card " + cls);
    node.append(text("p", "k", key));
    return node;
  };

  const senderCard = card("sender", "Sender");
  const senderDot = el("span", "dot");
  const senderName = text("p", "v sm skeleton", "Loading name");
  const senderMail = text("p", "s", "");
  const senderLink = el("a", "btn ghost", "<span>Sender settings</span>");
  senderLink.href = "/settings/sender";
  senderCard.querySelector(".k").prepend(senderDot);
  senderCard.append(senderName, senderMail, senderLink);

  const stat = (key, id) => {
    const node = card("stat", key);
    node.append(text("p", "v skeleton", "000"), text("p", "s", ""));
    node.dataset.id = id;
    return node;
  };
  const sentCard = stat("Sent today", "sent");
  const opsCard = stat("Send operations", "ops");
  const groupsCard = stat("Recipient groups", "groups");
  const quotaMetric = (label, id) => {
    const metric = el("div", "quota-metric");
    const labelNode = text("span", "q-label", label);
    const valueNode = text("strong", "q-value skeleton", "—");
    metric.dataset.metric = id;
    metric.append(labelNode, valueNode);
    return { metric, labelNode, valueNode };
  };
  const setMetric = (metric, value) => {
    metric.valueNode.textContent = value;
    metric.valueNode.classList.remove("skeleton");
  };
  const allowanceCard = card("allowance", "Brevo allowance");
  const quotaGrid = el("div", "quota-grid");
  const quotaRemaining = quotaMetric("Remaining today", "remaining");
  const quotaLimit = quotaMetric("Daily limit", "daily-limit");
  const quotaReset = quotaMetric("Reset", "reset");
  quotaGrid.append(quotaRemaining.metric, quotaLimit.metric, quotaReset.metric);
  const allowanceNote = text("p", "s", "Checking the Brevo account allowance…");
  const chart = el("div", "bars");
  const chartNote = text("p", "s", "");
  allowanceCard.append(quotaGrid, allowanceNote, chart, chartNote);

  const queueCard = card("dark queue", "Queue status");
  const queueGrid = el("div", "queue-grid");
  const queueProcessing = quotaMetric("Processing", "processing");
  const queueWaiting = quotaMetric("Waiting", "waiting");
  const queueFailed = quotaMetric("Failed · 30 days", "failed");
  const queueNotSent = quotaMetric("Not sent · 30 days", "not-sent");
  const queueUnknown = quotaMetric("Needs review", "unknown");
  queueGrid.append(queueProcessing.metric, queueWaiting.metric, queueFailed.metric, queueNotSent.metric, queueUnknown.metric);
  const queueNote = text("p", "s", "Loading persisted queue status…");
  queueCard.append(queueGrid, queueNote);
  const setStat = (node, value, sub) => {
    const v = node.querySelector(".v");
    v.textContent = value;
    v.classList.remove("skeleton");
    node.querySelector(".s").textContent = sub;
  };

  const activity = card("activity half", "Recent sends");
  const actList = el("div");
  actList.append(text("p", "s", "Loading…"));
  activity.append(actList);

  const links = card("links half", "Shortcuts");
  for (const [href, label, icon] of [["/settings/recipients", "Contacts & groups", "users"], ["/history", "Send history", "clock"], ["/compose", "Drafts & templates", "file"]]) {
    const row = el("a", "shortcut", "");
    row.href = href;
    row.append(el("span", "", svg(icon) + "<span></span>"));
    row.querySelector("span span").textContent = label;
    row.insertAdjacentHTML("beforeend", svg("arrow"));
    links.append(row);
  }

  const guide = card("guide", "How sending works");
  const steps = el("ol", "steps");
  for (const [title, body] of [["Set a sender", "Verify the address you send from."], ["Write and review", "Paste addresses or pick a group."], ["Send and watch", "Progress, failures and reasons show as they happen."], ["Check history", "Accepted is not the same as delivered or replied."]]) {
    const item = el("li");
    item.append(text("strong", "", title), text("span", "", body));
    steps.append(item);
  }
  guide.append(steps);

  const bento = el("div", "bento");
  bento.append(allowanceCard, queueCard, senderCard, sentCard, opsCard, groupsCard, activity, links, guide);
  wrap.append(hero, bento);
  main.append(wrap);

  const ago = (iso) => {
    const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (!Number.isFinite(seconds)) return "";
    if (seconds < 60) return "just now";
    if (seconds < 3600) return Math.floor(seconds / 60) + " min ago";
    if (seconds < 86400) return Math.floor(seconds / 3600) + " h ago";
    return Math.floor(seconds / 86400) + " d ago";
  };

  fetch("/api/composition/context").then((r) => (r.ok ? r.json() : Promise.reject())).then((context) => {
    const sender = context.sender || {};
    const configured = Boolean(sender.display_name && sender.sender_email);
    senderName.textContent = configured ? sender.display_name : "Not set up yet";
    senderName.classList.remove("skeleton");
    senderMail.textContent = configured ? sender.sender_email + (sender.sender_verified ? " · verified" : " · awaiting verification") : "Add a sender to start sending.";
    senderDot.classList.add(configured && sender.sender_verified ? "ok" : "bad");
    setStat(groupsCard, String((context.groups || []).length), "ready to select when composing");
  }).catch(() => {
    senderName.textContent = "Unavailable";
    senderName.classList.remove("skeleton");
    setStat(groupsCard, "—", "could not load");
  });

  fetch("/api/provider/quota").then((r) => (r.ok ? r.json() : Promise.reject())).then((quota) => {
    const hasDailyLimit = Number.isFinite(quota.dailyLimit);
    setStat(sentCard, quota.usedToday === null ? "—" : String(quota.usedToday), hasDailyLimit ? "all Brevo email sends today" : "daily usage not reported by this plan");
    quotaLimit.labelNode.textContent = hasDailyLimit ? "Daily limit" : "Daily cap";
    setMetric(quotaLimit, hasDailyLimit ? String(quota.dailyLimit) : "Not reported");
    quotaRemaining.labelNode.textContent = hasDailyLimit ? "Remaining today" : "Provider credits";
    setMetric(quotaRemaining, String(quota.remainingCredits));
    quotaReset.labelNode.textContent = quota.periodEndsAt && !hasDailyLimit ? "Period ends" : "Reset";
    setMetric(quotaReset, quota.periodEndsAt && !hasDailyLimit ? new Date(quota.periodEndsAt).toLocaleDateString() : hasDailyLimit ? "Daily" : "Not reported");
    const checkedAt = String(quota.checkedAt || "");
    const checkedTime = checkedAt.length >= 16 ? checkedAt.slice(11, 16) + " UTC" : "time unavailable";
    const freshness = quota.stale ? "stale snapshot · new sends paused" : quota.cached ? "cached snapshot" : "live provider check";
    allowanceNote.textContent = quota.planLabel + " plan · checked " + checkedTime + " · " + freshness + ". " + quota.resetDescription;
  }).catch(() => {
    setStat(sentCard, "—", "Brevo account usage unavailable");
    setMetric(quotaLimit, "Unavailable");
    setMetric(quotaRemaining, "Unavailable");
    setMetric(quotaReset, "Unavailable");
    allowanceNote.textContent = "Brevo allowance could not be checked. New submissions are paused until the provider quota can be verified.";
  });

  fetch("/api/operational-summary").then((r) => (r.ok ? r.json() : Promise.reject())).then((summary) => {
    setMetric(queueProcessing, String(summary.processing ?? 0));
    setMetric(queueWaiting, String(summary.waiting ?? 0));
    setMetric(queueFailed, String(summary.failedLast30Days ?? 0));
    setMetric(queueNotSent, String(summary.notSentLast30Days ?? 0));
    setMetric(queueUnknown, String(summary.unknownNeedsReview ?? 0));
    queueNote.textContent = "Failed and not-sent counts cover the last 30 days. Unknown outcomes need review before retry.";
  }).catch(() => {
    for (const metric of [queueProcessing, queueWaiting, queueFailed, queueNotSent, queueUnknown]) setMetric(metric, "—");
    queueNote.textContent = "Queue status is unavailable right now.";
  });


  fetch("/api/send-operations?limit=100").then((r) => (r.ok ? r.json() : Promise.reject())).then((result) => {
    const operations = result.operations || [];
    setStat(opsCard, String(operations.length), operations.length ? "last one " + ago(operations[0].createdAt) : "no recent operations");
    // One bar per recent send, oldest on the left, scaled by how many recipients it had.
    const recent = operations.length > 1 ? operations.slice(0, 24).reverse() : [];
    const max = Math.max(1, ...recent.map((op) => Number(op.recipientTotal) || 0));
    chart.replaceChildren(...recent.map((op, index) => {
      const bar = el("i", index === recent.length - 1 ? "on" : "");
      bar.style.height = (8 + 92 * (Number(op.recipientTotal) || 0) / max) + "%";
      bar.title = (op.subject || "Untitled") + ": " + op.recipientTotal;
      return bar;
    }));
    chartNote.textContent = recent.length ? "Recipients in each of your last " + recent.length + " sends, newest on the right." : "";
    actList.replaceChildren();
    if (!operations.length) {
      actList.append(text("p", "s", "No sends yet. Your first message will show up here."));
      return;
    }
    for (const op of operations.slice(0, 5)) {
      const row = el("a", "act-row");
      row.href = "/history";
      const info = el("div");
      info.append(text("strong", "", op.subject || "Untitled"), text("small", "", op.recipientTotal + " recipient" + (op.recipientTotal === 1 ? "" : "s") + " · " + ago(op.createdAt)));
      row.append(info, text("span", "status " + String(op.status || "").toLowerCase(), op.status || "unknown"));
      actList.append(row);
    }
  }).catch(() => {
    setStat(opsCard, "—", "history unavailable");
    actList.replaceChildren(text("p", "s", "Send history is not available right now."));
  });
})();
