# Mada Secure Action Center — private candidate, phases 1–2

The existing authenticated `mada_support` tool keeps its output schema and read-only annotations; phase 2 adds optional, strictly validated reason/provider/jobId inputs to the server discovery response (empty input remains valid; the installed agent's historical offline catalogue is unchanged). MCP Apps-compatible hosts can render a static UI resource; text-only clients keep the existing support tool. The catalogue remains 190 tools.

The panel supports a non-secret choice of blocker, links to the configured official Mada account/device pages, read-only `mada_agent_status` checks and an explicit user request to re-check a previous blocker. It does not replay jobs or approve them. Opening the account dashboard is not proof of a new MCP OAuth grant. The existing OAuth authentication and all authorization, quotas and revocation checks remain unchanged.

## Boundaries

- Never request passwords, API keys, OTPs, recovery codes, pairing codes, cookies or other credentials in chat, standard form elicitation, tool arguments, job queues, screenshots or logs.
- Google authentication remains on the official provider flow. Reset/recovery, passkeys, MFA and non-Google providers use their own official interfaces, not generic imitation login forms. No such additional provider is activated by this patch.
- No user-entered URLs, credential inputs, cross-origin fetch, storage, external scripts or embedded third-party frames in the panel.
- A user click can request a status check or a fixed follow-up message, not automatically authorize a command, privilege change, payment, deployment or replay.

## Subsequent phases (not implemented)

For supported clients negotiate MCP elicitation capability. Use form mode only for non-secret typed selections/confirmations. Use URL mode or a host-native secure OAuth surface for sensitive input, with a provider-specific allowlist and no generic credential collector. Provide a text/official-link fallback.

A later resumable handoff needs an owner/client/job-bound, expiring one-time request, server-side verification, explicit consent for sensitive actions, redacted status-only results, replay rejection and revocation. A local vault integration must use a local credential manager or secure provider interface, not transfer secrets through the model; test secret non-disclosure and account isolation. Distinguish cancellation from uncertain side effects and never auto-retry non-idempotent jobs.

## Verification

Unit tests cover descriptor/permission stability, fixed-origin validation, absence of credential capture and simulated host actions. Existing HTTP integration tests cover resource discovery and read, unknown resource denial and unauthenticated support calls. Exact-commit CI and a real private ChatGPT/MCP Apps host test are required before claiming runtime compatibility. No production promotion, plugin publication, auth change or agent update.

## Phase 2 — provider routing and job-linked handoff

The support panel accepts only a closed reason/provider selection and optional canonical existing job UUID. No credential fields exist. Fixed official routes cover Mada, Google, GitHub, Microsoft, Apple, Cloudflare and Vercel; unsupported combinations explicitly fall back to the official service or local vault. A provider link is not a Mada OAuth integration. Host-denied navigation is reported instead of treated as success.

A linked job can be checked through the existing authenticated `mada_job_status` tool with `metadataOnly:true`. The SQL projection omits raw results and error summaries, enforces existing account ownership and performs no mutation. The old full-result call remains compatible. No new tool or schema migration, permission change or quota change is introduced. An explicit acknowledgement checkbox enables a user-initiated recheck message; it is never proof of provider login, never authorization for a sensitive action, and cannot automatically replay jobs. Real provider OAuth callbacks, secure local vault and URL elicitation capability negotiation remain independent later work.

The existing installer/rollback catalogue equality gate is intentionally preserved. Optional server-only MCP arguments are advertised through the same discovery adapter that adds the UI resource; the bundled agent catalogue remains byte-for-byte compatible. The server separately validates these optional arguments. Both legacy calls and live discovery are covered by regressions.

## Phase 3 — candidate-only Google/Mada verification

An optional server-only `mada_action_handoff` tool is discoverable only with `MADA_SECURE_HANDOFF_ENABLED=YES` in a non-production test or Vercel Preview. It creates a 10-minute account/client-bound request, optionally bound to an owned existing job. The worker catalogue remains 190; the enabled server advertises 191. The browser link is fixed to the canonical Mada origin and existing Google OAuth route; no user-supplied redirects or credential fields. The verified Google subject must match the already linked Mada owner, and the original client must still have an active scoped access grant. The callback atomically consumes the pending request and creates one normal web session only on match. Wrong-account, expired, cancelled, revoked and replayed requests cannot complete. Status/cancel require the same authenticated owner/client. A successful handoff does not grant new MCP permissions or run/replay a job. It verifies only Mada's existing Google identity, not unrelated Google/API access or another provider.

The migration adds nullable context fields and constraints to existing transient `mada_google_states` (no new table; existing expiry cleanup and fixed backup table inventory remain). Apply the reviewed schema only on an isolated candidate DB before enabling the flag. Production flag is explicitly blocked. Before rolling back a test environment, disable the flag, let pending requests expire, and preserve the existing backup. The private panel offers explicit Prepare, Open Google, Verify return, and Cancel controls, gated on feature availability. User confirmation remains required for any follow-up. The real Google flow still requires the owner to complete sign-in/consent on Google's page. The CI uses synthetic verified userinfo to test the database transition, not a live Google account. External provider OAuth integrations, provider-specific secret stores and standard MCP URL elicitation (requires protocol/transport negotiation) remain separate work; no universal credential capture or bypass is implemented.

The action-specific Google state is bound to an independent browser-only HttpOnly, SameSite=Lax nonce (Secure and __Host- prefixed on HTTPS). The callback consumes only Google-state rows, never the handoff request identifier. Missing or wrong browser binding fails before a code exchange. Normal Google/MCP login does not reference candidate-only columns when the feature is disabled. UI verification is bound to the linked job and expiry; it cannot be reused for another job. Tests include actual local redirect/callback rejection and simulated UI handoff, without contacting Google.
