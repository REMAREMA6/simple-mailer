import re, glob
center = {'login.html', 'signup.html', 'admin-invitations.html'}
for f in glob.glob('public/*.html'):
    h = open(f).read()
    name = f.split('/')[-1]
    h, n = re.subn(r'<style>.*?</style>', '<link rel="stylesheet" href="/static/theme.css">', h, count=1, flags=re.S)
    assert n == 1, f
    h = h.replace('<meta name="color-scheme" content="light">', '<meta name="color-scheme" content="dark">')
    if '<meta name="color-scheme"' not in h:
        h = h.replace('<link rel="stylesheet" href="/static/theme.css">', '<meta name="color-scheme" content="dark">\n  <link rel="stylesheet" href="/static/theme.css">')
    if name in center:
        assert '<body>' in h, f
        h = h.replace('<body>', '<body class="center">', 1)
    open(f, 'w').write(h)

p = 'src/server.ts'
s = open(p).read()
old = '''      || (pathname === "/login" && request.method === "GET")'''
new = '''      || (pathname === "/static/theme.css" && request.method === "GET")
      || (pathname === "/login" && request.method === "GET")'''
assert s.count(old) == 1
s = s.replace(old, new)
old_home = '<title>Simple Mailer</title><body><main><h1>Simple Mailer</h1><p>Signed in as ${escapeHtml(request.authSession.email)}</p><p><a href="/settings/sender">Sender settings</a> · <a href="/settings/recipients">Contacts & groups</a> · <a href="/compose">Compose</a> · <a href="/history">Send history</a></p><button id="logout">Sign out</button></main>'
assert s.count(old_home) == 1
new_home = '<title>Simple Mailer</title><meta name="color-scheme" content="dark"><link rel="stylesheet" href="/static/theme.css"><body><main><div class="brand">Simple Mailer</div><h1>Home</h1><p>Signed in as ${escapeHtml(request.authSession.email)}</p><nav><a href="/compose">Compose</a><a href="/history">Send history</a><a href="/settings/recipients">Contacts & groups</a><a href="/settings/sender">Sender settings</a></nav><button id="logout" class="secondary">Sign out</button></main>'
s = s.replace(old_home, new_home)
open(p, 'w').write(s)

p = 'scripts/ui-smoke.mjs'
s = open(p).read()
old = '''  if (pathname === "/static/queue-runner.js") {
    try {
      const script = await readFile(path.join(publicDir, "queue-runner.js"));
      response.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
      response.end(script);'''
new = '''  if (pathname === "/static/queue-runner.js" || pathname === "/static/theme.css") {
    try {
      const asset = pathname.endsWith(".css") ? "theme.css" : "queue-runner.js";
      const script = await readFile(path.join(publicDir, asset));
      response.writeHead(200, { "content-type": asset.endsWith(".css") ? "text/css; charset=utf-8" : "application/javascript; charset=utf-8" });
      response.end(script);'''
assert s.count(old) == 1
s = s.replace(old, new)
open(p, 'w').write(s)
print("ui applied")
