(() => {
  // shell.js is loaded as a deferred script before this file in each signed-in page.
  let running = false;
  let restartRequested = false;
  let timer = null;
  const banner = document.createElement("div");
  banner.id = "simple-mailer-queue-status";
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-live", "polite");
  banner.hidden = true;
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
        restartRequested = false;
        window.location.assign("/login");
        return;
      }
      if (response.status === 503) {
        running = false;
        restartRequested = false;
        banner.hidden = true;
        return;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Queue resume failed.");
      if (result.blocked) {
        show("Sending is paused while we check an account limit or message status. Check send history for details.");
        running = false;
        restartRequested = false;
        return;
      }
      if (result.shouldContinue) {
        show("Sending your messages… Keep this page open while sending is in progress.");
        schedule(1200);
        return;
      }
      if (result.hasPending) {
        show("Your messages are waiting to retry. They will resume when the app is active again.");
      } else {
        banner.hidden = true;
      }
      running = false;
      if (restartRequested) {
        restartRequested = false;
        schedule(0);
      }
    } catch {
      show("Reconnecting to Simple Mailer. Your messages are safe; we’ll resume when the app reconnects.");
      schedule(5000);
    }
  }

  function start() {
    if (running) {
      restartRequested = true;
      return;
    }
    running = true;
    show("Checking message status…");
    void run();
  }

  window.SimpleMailerQueueRunner = { start };
  document.addEventListener("simplemailer:operation-created", start);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !running) start();
  });
  start();
})();