## Iris performance runtime profile

A separate workflow profiles the pinned Iris batch sender at 1, 10, 100, 1,000 and 5,000 synthetic recipients using the same in-process TinySMTPServer used by the reference's own SMTP integration tests. It records wall time, CPU time, messages/second, SMTP session count, stored-message count, Python tracemalloc peak and process peak RSS.

The profile has no pacing delay, TLS or external provider/network latency. It is an environment-specific observation of the reference implementation, not a Simple Mailer performance target.
