/* Shared wording for statuses and errors, so every page says the same thing. */
(() => {
  const STATUS = {
    queued: ["Queued", "Waiting to be processed.", "No action needed. Keep the app open."],
    submitting: ["Processing", "Being handled right now.", "No action needed."],
    running: ["Processing", "Being handled right now.", "No action needed."],
    accepted: ["Accepted", "The email provider accepted it. Delivery is not confirmed yet.", "No action needed."],
    delivered: ["Delivered", "The receiving mail server accepted it.", "No action needed."],
    completed: ["Completed", "Every message was accepted or delivered.", "No action needed."],
    partial: ["Partly sent", "Some emails succeeded and others did not.", "Open the details to see which."],
    failed: ["Failed", "The email provider rejected this message. It was not sent.", "Check the address and sender, then send again."],
    bounced: ["Failed (bounced)", "It was sent, but the receiving server refused it.", "Check the address before sending to it again."],
    not_attempted: ["Blocked", "It was not sent.", "Check the reason, then send it again if you still want to."],
    cancelled: ["Cancelled", "Stopped by you. Unsent messages were not sent.", "Send again if you still want to."],
    unknown: ["Unknown", "We could not confirm the result. It may have been sent.", "Check your Brevo log before sending again."]
  };
  const entry = (value) => STATUS[value] || [value || "Unknown", "", ""];
  const badge = (value) => {
    const node = document.createElement("span");
    node.className = "status " + value;
    node.textContent = entry(value)[0];
    return node;
  };
  const explain = (value, reason) => {
    const [, what, next] = entry(value);
    let why = reason || "";
    if (/quota/i.test(why)) why = "You have used all of today's sends.";
    return [what, why, next].filter(Boolean).join(" ");
  };
  window.SM = { label: (value) => entry(value)[0], badge, explain };
})();
