import importlib.util
import json
import os
import resource
import sys
import time
import tracemalloc
from pathlib import Path

ROOT = Path("../reference/iris")
sys.path.insert(0, str(ROOT))
from iris.mailer import CONNECTION_NONE, EmailTemplate, SmtpSettings, send_bulk
from iris.parsers import Recipient

spec = importlib.util.spec_from_file_location("iris_smtp_test_support", ROOT / "tests" / "test_smtp_integration.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
TinySMTPServer = module.TinySMTPServer

revision = os.environ.get("IRIS_SOURCE_REVISION", "unknown")
results = {
    "reference": "Iris",
    "sourceRevision": revision,
    "environment": {"runner": "GitHub Actions ubuntu-24.04", "python": sys.version, "smtp": "in-process TinySMTPServer", "tls": "disabled", "sendDelaySeconds": 0},
    "profile": [],
    "capturedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    "limitations": [
        "Local in-process SMTP server only; no provider/network latency or recipient delivery.",
        "Message payloads are small synthetic text messages without attachments.",
        "Peak RSS is process high-water mark; tracemalloc peak is per-profile after reset_peak()."
    ]
}

tracemalloc.start()
for count in (1, 10, 100, 1000, 5000):
    server = TinySMTPServer()
    server.start()
    recipients = [Recipient(f"Company {i}", f"recipient{i}@example.test") for i in range(count)]
    settings = SmtpSettings(host="127.0.0.1", port=server.port, connection_type=CONNECTION_NONE, timeout=10, send_delay=0)
    template = EmailTemplate(sender="sender@example.test", subject="Notice for {COMPANY}", body="Hello {COMPANY}; synthetic performance test.")
    tracemalloc.reset_peak()
    start_wall = time.perf_counter()
    start_cpu = time.process_time()
    result = send_bulk(settings, template, recipients)
    elapsed = time.perf_counter() - start_wall
    cpu = time.process_time() - start_cpu
    current_bytes, peak_bytes = tracemalloc.get_traced_memory()
    record = {
        "recipientCount": count,
        "sentCount": result.sent_count,
        "errorCount": result.error_count,
        "smtpSessions": server.sessions,
        "messagesStoredByServer": len(server.messages),
        "elapsedSeconds": round(elapsed, 6),
        "cpuSeconds": round(cpu, 6),
        "messagesPerSecond": round(result.sent_count / elapsed, 2) if elapsed else None,
        "tracemallocCurrentBytes": current_bytes,
        "tracemallocPeakBytes": peak_bytes,
        "processPeakRssKiB": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    }
    results["profile"].append(record)
    server.stop()
    if result.sent_count != count or result.error_count != 0 or server.sessions != 1 or len(server.messages) != count:
        raise RuntimeError(f"Profile integrity check failed for batch size {count}: {record}")

out = Path("Reverse Engineering Workspace/captures")
out.mkdir(parents=True, exist_ok=True)
(out / "iris-performance.json").write_text(json.dumps(results, indent=2) + "\n")
(out / "iris-performance.log").write_text("\n".join(json.dumps(x) for x in results["profile"]) + "\n")
print(json.dumps(results, indent=2))
