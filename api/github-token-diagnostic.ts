import { timingSafeEqual } from "node:crypto";

const OWNER = "REMAREMA6";
const REPO = "simple-mailer";
const WORKFLOW = "token-diagnostic.yml";
const API = "https://api.github.com";

function equalSecret(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function page() {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GitHub token diagnostic</title>
<style>
body{font:16px system-ui,sans-serif;background:#101827;color:#edf2f7;margin:0;padding:32px}
main{max-width:560px;margin:8vh auto;background:#182437;padding:28px;border-radius:16px}
input,button{box-sizing:border-box;width:100%;padding:14px;margin-top:12px;border-radius:8px;font:inherit}
input{background:#0d1726;color:white;border:1px solid #52627a}button{background:#8bb8ff;color:#102039;border:0;font-weight:700;cursor:pointer}
pre{white-space:pre-wrap;overflow-wrap:anywhere}
small{color:#b8c5d8}
</style></head>
<body><main><h1>GitHub token diagnostic</h1>
<p>This checks the Vercel-stored GitHub token and dispatches a harmless workflow. It does not send email or access Gmail.</p>
<form id="form"><label for="key">Temporary diagnostic key</label><input id="key" type="password" autocomplete="off" required>
<button type="submit">Run diagnostic</button></form><pre id="result" aria-live="polite"></pre>
<script>
document.getElementById("form").addEventListener("submit",async(e)=>{
 e.preventDefault();const out=document.getElementById("result");out.textContent="Checking…";
 try{const r=await fetch(location.pathname,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({key:document.getElementById("key").value})});
 const data=await r.json();out.textContent=JSON.stringify(data,null,2);}
 catch{out.textContent="Request failed. Check the deployment and try again.";}
});
</script></main></body></html>`;
}

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");

  if (req.method === "GET") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(page());
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const expectedKey = process.env.GITHUB_TOKEN_DIAGNOSTIC_KEY ?? "";
  const suppliedKey = typeof req.body?.key === "string" ? req.body.key : "";
  if (expectedKey.length < 40 || !equalSecret(suppliedKey, expectedKey)) {
    return res.status(401).json({ error: "Diagnostic authorization failed." });
  }

  const token = process.env.GITHUB_ACTIONS_TOKEN ?? "";
  if (!token) return res.status(503).json({ error: "GITHUB_ACTIONS_TOKEN is not configured for this deployment." });

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "simple-mailer-github-token-diagnostic"
  };

  async function github(path: string, init?: RequestInit) {
    return fetch(`${API}${path}`, { ...init, headers: { ...headers, ...(init?.headers ?? {}) } });
  }

  const results: Record<string, string | number> = {};
  try {
    const identity = await github("/user");
    results.authentication = identity.ok ? "AUTHENTICATED" : `FAILED_HTTP_${identity.status}`;
    if (!identity.ok) return res.status(200).json(results);

    const repository = await github(`/repos/${OWNER}/${REPO}`);
    results.repositoryAccess = repository.ok ? "ACCESS_OK" : `FAILED_HTTP_${repository.status}`;
    if (!repository.ok) return res.status(200).json(results);

    const workflow = await github(`/repos/${OWNER}/${REPO}/actions/workflows/${WORKFLOW}`);
    results.workflowAccess = workflow.ok ? "ACCESS_OK" : `FAILED_HTTP_${workflow.status}`;
    if (!workflow.ok) return res.status(200).json(results);

    const dispatch = await github(`/repos/${OWNER}/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref: "main" })
    });
    results.workflowDispatch = dispatch.status === 204 ? "DISPATCH_ACCEPTED" : `FAILED_HTTP_${dispatch.status}`;
    results.dispatchHttpStatus = dispatch.status;
    return res.status(200).json(results);
  } catch {
    return res.status(502).json({ ...results, error: "GitHub API request failed before all checks completed." });
  }
}
