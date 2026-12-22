# Hermes Agent — Oracle Cloud Migration Plan

**Status: planning only.** No Oracle account was accessed, no cloud resources were created, and no deployment or remote verification has occurred. This document is a cost-safe runbook for a later, explicitly approved migration.

## Goal and boundaries

Move the existing Hermes Agent to an Ubuntu Linux ARM64 VM so it can operate independently of the Windows PC. Migrate the existing agent state rather than creating a new agent. Keep Hermes private: do not expose its gateway, JSON-RPC/WebSocket backend, or API directly to the public internet.

The Windows PC remains the source of truth until the user verifies the VM and approves switching over. No paid model calls, paid OCI resources, account upgrades, or other potentially billable actions without explicit approval.

## Local baseline (observed 2026-12-22)

- Hermes Agent: **v0.22.5** (local CLI).
- Current model: `gemini-3.8-flash`; provider shown as **Google AI Studio**. `hermes status` showed the gateway stopped, no platforms configured, and zero jobs.
- `hermes config check` reports `GOOGLE_API_KEY` configured. Its value was not read or recorded. This does not establish current quota, entitlement, or future free access.
- Hermes data directory: `%LOCALAPPDATA%\hermes` (on this machine: `C:\Users\Kavin\AppData\Local\hermes`). It includes configuration, `.env`, auth, state database, sessions, memories, cron data, skills, and other runtime data. Do not copy only `config.yaml`.
- Skills: `hermes skills list` reported **52 enabled: 51 built-in and 1 local**. Data inventory found 4 files in `memories` and 352 files under the Hermes `skills` tree; this includes nested/bundled files and is not the number of enabled skills.
- `%USERPROFILE%\.hermes\skills` also exists and contains a local skills tree. The relationship between this and Hermes's main skills directory has not been established; audit it before migration.
- State database and session data exist. Their contents have not been reviewed. Config, `.env`, `auth.json`, memory, sessions, and databases are sensitive and must not be printed or committed.
- Backup command available: `hermes backup`. It creates an archive of configuration, skills, sessions, and data, excluding the Hermes codebase. A backup has **not** been created as part of this planning work.

## Cloud and cost constraints

Oracle's current [Always Free resources documentation](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) states:

- Always Free resources must be provisioned in the tenancy's **home region**.
- Ampere A1 allowance is 1,500 OCPU-hours and 9,000 GB-hours/month, equivalent to **2 OCPUs and 12 GB RAM total** for an Always Free tenancy.
- Combined boot and block volume allowance is **200 GB**, with up to five volume backups. A 50 GB boot volume counts toward that total.
- Availability is not guaranteed. OCI can reclaim an Always Free compute instance it deems idle if, over a 7-day period, CPU p95, network utilization, and (for A1) memory utilization are each below 20%.
- Capacity errors can occur; do not upgrade the account or select a paid shape/image to work around them without explicit cost approval.

These are published limits, not a guarantee of the user's regional availability, account eligibility, capacity, or zero charges for any configuration. Before creating anything, confirm **Always Free eligible** labels and projected cost in the actual Console, check service limits and current resource usage, and stop if the estimate is nonzero, unclear, or depends on a paid trial/upgrade. Do not create a load balancer, paid backup, paid IP, or other optional resource without approval. Avoid account upgrade unless the user separately approves it.

## Proposed deployment design

1. **VM:** Ubuntu ARM64 image explicitly labelled Always Free eligible; A1 Flex, initially 2 OCPUs/12 GB only if the Console confirms it is within the user's free allowance. Use a conservative boot volume (for example 50 GB), leaving headroom within the combined 200 GB limit.
2. **Identity:** Create a dedicated non-root Linux user for Hermes. Use SSH public-key authentication; keep the private key only on the user's PC, protected with a passphrase and restrictive file permissions. Disable password SSH after confirming key login works. Keep OCI account credentials and API keys out of the VM image and shell history.
3. **Network:** Prefer private access over a public service endpoint. Use a user-approved private VPN/overlay such as Tailscale or WireGuard, with SSH restricted to the user's trusted source/VPN where feasible. Do not open Hermes ports in OCI security lists. If a public IP is needed for SSH bootstrap, permit only the user's current IP and remove/close it when private access is working.
4. **Hermes service:** Install the supported Linux ARM64 Hermes release, pin/record its version, and run one Hermes process per dedicated home directory under `systemd` with least privilege, restart-on-failure, and controlled startup. Keep gateway/API listeners on loopback or the private interface only. The local `serve` command is described as a JSON-RPC/WebSocket backend defaulting to `127.0.0.1:9119`; verify the VM's actual version and listener before use. Never bind it to `0.0.0.0`.
5. **State:** Restore an encrypted, integrity-checked Hermes backup into the dedicated VM account/home. Preserve approved memories, skills, sessions and configuration. Migrate only credentials the user explicitly approves, using secure transfer and restrictive permissions; rotate/revoke keys if they may have been exposed. Avoid running Windows and VM instances as concurrent writers to the same logical agent state.
6. **Model/provider:** Re-check provider terms, free-tier eligibility, quotas, region restrictions and billing controls directly before enabling it. Do not assume Google AI Studio or any other provider remains free. Do not make a paid test call or configure a paid fallback without explicit approval. If no approved no-cost provider is available, pause rather than silently incur charges.

## Migration and verification runbook

### A. Preflight (no cloud changes)

- Confirm user approval for the target design and any model/provider.
- On Windows, create a Hermes backup with `hermes backup -o <protected-local-path>`, then confirm the archive exists, is non-empty, and can be listed/read without displaying secrets. Protect it as credential-bearing data; do not add it to Git or cloud-synced folders unless specifically approved and encrypted.
- Record Hermes version, enabled skill names, memory/session presence, current provider/model, and selected configuration values that are safe to disclose. Do not dump `config.yaml`, `.env`, `auth.json`, or full environment output.
- Audit both `%LOCALAPPDATA%\hermes\skills` and `%USERPROFILE%\.hermes\skills` for user-authored content and external skill references. Include approved material in the backup and verify on restore.
- Check the OCI Console's home region, Always Free labels, A1 and block-volume quotas, cost estimate, and current usage. Stop for any unclear or paid item.

### B. User-led OCI setup

- User creates/signs into their OCI account and selects the home region. Assistant does not access the account.
- User generates an SSH key pair locally and retains the private key locally. Add only the public key to the instance.
- In the Console, select an Ubuntu ARM64 image explicitly marked Always Free eligible and an A1 Flex shape within the allowance. Review the final resource summary and estimated cost before clicking Create.
- Configure least-access networking and SSH ingress. Do not expose Hermes service ports.
- If the desired shape is unavailable, stop and wait or reconsider with the user; do not upgrade or choose paid capacity as a workaround.

### C. Install, restore and secure (only after explicit approval)

- Verify Ubuntu release and `aarch64` architecture, update packages, create the dedicated account, and install the supported Hermes ARM64 release from the official installation instructions.
- Transfer the backup through the authenticated SSH channel, validate its checksum, and restore using the matching Hermes version's documented backup procedure. Do not put secrets in commands, terminal logs, or this repository.
- Configure provider credentials only after the user confirms the provider and cost limits. Restrict file permissions and use provider spend/quota controls where available.
- Configure `systemd`, boot persistence and private access. Confirm listeners, firewall/security-list rules, and logs contain no secrets. Set log retention and disk-usage alerts/limits.
- Keep a second, encrypted backup off the VM. Establish periodic backups and test restore; do not count a VM boot volume alone as a backup.

### D. Acceptance checks before switching over

Do not claim success until all are evidenced:

- `systemd` reports Hermes active; health check succeeds locally and through authenticated private access.
- Hermes ports are not publicly reachable; SSH key auth works and password login is disabled (after key access is verified).
- Version, configured provider/model, memories, approved local skills and required state are present. Compare enabled skill names and key non-secret settings with the baseline.
- Restart the service and reboot the VM; confirm health and state persist.
- Review service logs and disk capacity without exposing credentials.
- From the user's PC, access the private endpoint successfully. Then, with the user's consent, turn off/disconnect the PC and independently verify the VM remains reachable from another approved device or later session. A VM-side status check alone does not prove PC-off independence.
- Confirm OCI usage/cost dashboard remains within the approved Always Free limits and no unexpected resource was created.

Only after acceptance should the user designate the VM as primary. Preserve the local backup and a documented rollback path. Since OCI may reclaim idle Always Free instances, keep tested backups and accept that Always Free does not provide a contractual uptime guarantee.

## Backup, restore and rollback

- The web SQLite store can be snapshotted with `npm run backup:db`. Set `HEALTH_DB_PATH` to the live database and `HEALTH_BACKUP_DIR` to a private destination first. The script uses SQLite `VACUUM INTO` for a consistent snapshot and checks `PRAGMA integrity_check`; it never deletes older backups.
- Place the backup directory on a separate, private durable volume or transfer the resulting file to encrypted off-VM storage. A backup beside the live database protects against some corruption, but not VM or disk loss. Protect the archive and encryption key separately.
- Keep dated, encrypted backups outside the VM; protect archive and key separately. Do not store a private SSH key inside the Hermes backup.
- Before upgrades or config changes, create a new backup and record the Hermes version.
- To restore SQLite, stop the app and set `HEALTH_DB_PATH` to the destination database. Run `npm run restore:db -- <backup-file>`; the script rejects live `-wal`/`-shm` sidecars, validates the backup, stages and validates a copy, and preserves the current database as a `.pre-restore-*.sqlite` file before swapping. Start the app, verify expected row counts and exercise basic reads/writes before accepting the restore. Hermes state uses its own documented restore command.
- For rollback, stop the VM Hermes service first, then resume the Windows instance from its local state/backup. Never allow both to write to one shared state directory.
- Periodically test restore into an isolated home. Maintain the last known-good backup and verify retention against the OCI five-backup limit if OCI volume backups are used.

## Official references

- [Hermes installation](https://hermesagent.com/docs/getting-started/installation)
- [Hermes platform support](https://hermesagent.com/docs/getting-started/platform-support)
- [Hermes persistent memory](https://hermesagent.com/docs/user-guide/features/memory)
- [Hermes skills](https://hermesagent.com/docs/user-guide/features/skills)
- [Oracle Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)
- [Oracle: launching a Linux instance](https://docs.oracle.com/en-us/iaas/Content/GSG/Reference/overviewworkflow.htm)
- [Oracle: SSH key pairs](https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/managingkeypairs.htm)
- [Google Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing) — current pricing page describes a free tier for limited access/models, not a promise of ongoing quota or suitability for this deployment.
