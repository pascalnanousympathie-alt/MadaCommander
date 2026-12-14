# Mada Secure Action Center — private candidate, phase 1

The existing authenticated `mada_support` tool keeps its input/output schema and read-only annotations. MCP Apps-compatible hosts can render a static UI resource; text-only clients keep the existing support tool. The catalogue remains 190 tools.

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
