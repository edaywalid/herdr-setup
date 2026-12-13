# Phone Remote Control & Idle Alerts

Monitor, approve, stop, or reply to coding agents running on your Mac directly from your phone — over any Wi-Fi or cellular connection — without exposing anything to the public internet.

---

## How It Works

```mermaid
sequenceDiagram
    participant Agent as Coding Agent (hc)
    participant Alert as phone-alerts.js
    participant Ntfy as ntfy.sh
    participant Phone as Phone Browser (Tailscale)
    participant Remote as herdr-remote.py (:7429)

    Agent->>Alert: Status -> blocked / done (Mac idle > 2m)
    Alert->>Ntfy: Generic ping (program + space name ONLY)
    Ntfy->>Phone: Push notification with Open link
    Phone->>Remote: GET / (Tailscale 100.64.0.0/10 + Auth Cookie)
    Remote->>Agent: Read live screen tail & summary
    Remote-->>Phone: Render action cards (Approve / Deny / Stop / Reply)
    Phone->>Remote: POST action
    Remote->>Agent: hc send (exact keystroke / reply)
```

### Security Model
- **Network allowlist**: `tools/herdr-remote.py` rejects every connection outside `127.0.0.1` and Tailscale's CGNAT range (`100.64.0.0/10`).
- **One-time 6-digit pairing**: Tokens never cross `ntfy.sh` or chat apps. Your Mac generates a short-lived 6-digit pairing code (valid for 10 minutes, max 5 attempts, single-use) that exchanges for an `HttpOnly` cookie backed by `tools/remote-token.txt` (`chmod 600`, gitignored).
- **Zero-leak push alerts**: Notifications sent to `ntfy.sh` contain only the program name and space name — never terminal output, code, or tokens.

---

## 1. Setup & Pairing

1. Ensure [Tailscale](https://tailscale.com) is installed and connected on both your Mac and your phone.
2. Verify the background service is running:
   ```sh
   ./tools/doctor.sh
   # Expect: ✓ com.herdr.remote  loaded
   ```
3. On your Mac, request a one-time 6-digit pairing code:
   ```sh
   curl -s http://127.0.0.1:7429/api/pair-code && echo
   ```
4. On your phone (with Tailscale connected), open:
   ```text
   http://<your-mac-tailscale-name>:7429/pair
   ```
5. Enter the 6-digit code. Your phone receives the session cookie and redirects to the live Agent dashboard.

---

## 2. Optional Push Notifications (`ntfy.sh`)

To receive push alerts when an agent finishes or blocks while you've been away from your Mac for more than 2 minutes:

1. Install the **ntfy** app on iOS or Android and subscribe to a long, unguessable topic name (e.g. `herdr-<random-hex>`).
2. Save that topic name on your Mac (gitignored):
   ```sh
   echo "herdr-your-random-topic" > ~/.config/herdr-app/mods/ccswap-watch/ntfy-topic.txt
   ```
3. To disable push alerts at any time, simply delete the file:
   ```sh
   rm ~/.config/herdr-app/mods/ccswap-watch/ntfy-topic.txt
   ```

---

## 3. Keep-Awake Service (`com.herdr.keepawake`)

Long-running agent sessions and phone remote access stay alive automatically:
- `tools/keep-awake.sh` polls `hc ls --json` and runs `caffeinate -i -s` whenever at least one agent is `working`, plus a **10-minute grace period** afterward.
- Your display can still sleep normally.
- To pause keep-awake temporarily:
  ```sh
  touch ~/.config/herdr-app/tools/keep-awake.off    # pause
  rm ~/.config/herdr-app/tools/keep-awake.off       # resume
  ```
