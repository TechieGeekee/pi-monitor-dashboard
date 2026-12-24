# Security

Pi Monitor can stop services, kill processes and power off your Pi. Treat its login like an SSH login.

## Recommendations

- Keep it on your home network or behind a VPN such as Tailscale or WireGuard. Don't forward its port to the internet.
- If you must expose it, put it behind an HTTPS reverse proxy and set `TRUST_PROXY=true`.
- Use a long, unique `ADMIN_PASSWORD` and a random `SESSION_SECRET`.
- Give the SSH user only the `sudo` rights it needs (see the README).

## How it works

- There is one account, set through environment variables. After 10 failed logins, an IP address is blocked for 15 minutes.
- SSH passwords and private keys are encrypted in the database (AES-256-GCM, key derived from `SESSION_SECRET`) and are never sent back to the browser. Anyone with both the database and `SESSION_SECRET` can decrypt them.
- The Discord webhook URL is stored unencrypted.

## Known limitations

- SSH host keys are not verified, so an attacker already on your network could impersonate the Pi. Key authentication limits the damage, because a password could be captured.

## Reporting a vulnerability

Please use **Security → Report a vulnerability** on GitHub instead of opening a public issue.
