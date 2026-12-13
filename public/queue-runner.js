(() => {
  let running = false;
  let timer = null;
  const banner = document.createElement("div");
  banner.id = "simple-mailer-queue-status";
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-live", "polite");
  banner.hidden = true;
  Object.assign(banner.style, {
    position: "fixed", right: "16px", bottom: "16px", zIndex: "10000",
    maxWidth: "min(440px, calc(100vw - 32px))", padding: "12px 16px",
    border: "1px solid #cbd9ce", borderRadius: "10px", background: "#ffffff",
    color: "#174d35", boxShadow: "0 8px 28px #17251f18",
    font: "600 13px/1.45 system-ui, sans-serif"
  });
  document.addEventListener("DOMContentLoaded", () => document.body.append(banner));
  if (document.body) document.body.append(banner);

  function show(message) {
    banner.textContent = message;
    banner.hidden = false;
  }

  function schedule(delay) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(run, delay);
  }

  async function run() {
    if (!running) return;
    try {
      const response = await fetch("/api/send-operations/resume-pending", {
        method: "POST", credentials: "same-origin", headers: { accept: "application/json" }
      });
      if (response.status === 401) {
        running = false;
        window.location.assign("/login");
        return;
      }
      if (response.status === 503) {
        running = false;
        banner.hidden = true;
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Queue resume failed.");
      if (result.blocked) {
        show("Processing paused: an operation needs review or quota availability. Check send history.");
        running = false;
        return;
      }
      if (result.shouldContinue) {
        show("Processing saved work. Keep this app open; closing the browser pauses processing. Reopen the app to resume.");
        schedule(1200);
        return;
      }
      if (result.hasPending) {
        show("Saved work is waiting for a safe retry. It will resume when this app is active again.");
      } else {
        banner.hidden = true;
      }
      running = false;
    } catch {
      show("Reconnecting to Simple Mailer. Your saved work remains in Neon and will resume when the app reconnects.");
      schedule(5000);
    }
  }

  function start() {
    if (running) return;
    running = true;
    show("Checking for saved work…");
    void run();
  }

  window.SimpleMailerQueueRunner = { start };
  document.addEventListener("simplemailer:operation-created", start);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !running) start();
  });
  start();
})();