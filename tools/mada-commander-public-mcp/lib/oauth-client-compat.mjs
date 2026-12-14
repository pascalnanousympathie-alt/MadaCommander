// Explicitly opted-in MCP clients. No arbitrary metadata fetch, dynamic
// registration, wildcard callback, or shared credential is introduced.
const clients = Object.freeze({
  "https://claude.ai/oauth/mcp-oauth-client-metadata": { key: "claude", name: "Claude Web / Desktop", kind: "web" },
  "https://claude.ai/oauth/claude-code-client-metadata": { key: "claude-code", name: "Claude Code", kind: "native" },
  "https://chatgpt.com/oauth/codex/client.json": { key: "codex", name: "Codex", kind: "native" }
});
export function additionalCimdClient(id) {
  return typeof id === "string" && Object.hasOwn(clients, id) ? clients[id] : null;
}
export function additionalCimdEnabled(id, env = process.env) {
  const client = additionalCimdClient(id);
  return Boolean(client && String(env.MADA_OAUTH_ADDITIONAL_CIMD_CLIENTS || "").split(",").map(v => v.trim()).includes(client.key));
}
function loopback(uri, managed = false) {
  if (typeof uri !== "string") return null;
  const m = /^http:\/\/(localhost|127\.0\.0\.1)(?::([1-9][0-9]{0,4}))?(\/(?:oauth\/)?callback)$/.exec(uri);
  if (!m || m[0] !== uri || (m[2] && Number(m[2]) > 65535) || (!managed && m[3] !== "/callback")) return null;
  return { host: m[1], port: m[2] || "", path: m[3] };
}
export function additionalCimdRedirect(id, uri) {
  const client = additionalCimdClient(id);
  if (!client) return false;
  return client.kind === "web" ? uri === "https://claude.ai/api/mcp/auth_callback" : Boolean(loopback(uri));
}
export function additionalCimdRedirectMatches(id, requested, registered) {
  if (!additionalCimdRedirect(id, requested) || !additionalCimdRedirect(id, registered)) return false;
  if (requested === registered) return true;
  const a = loopback(requested), b = loopback(registered);
  return Boolean(a && b && a.host === b.host && a.path === b.path && !b.port && a.port);
}
// Manually provisioned public clients use reserved IDs and exact callbacks.
// Removing a managed client also blocks its already issued grants.
export function isManagedClientId(id) {
  return typeof id === "string" && /^mada-client-[a-z0-9][a-z0-9-]{0,47}$/.test(id) && !/\s/.test(id);
}
function safeRegisteredRedirect(uri) {
  if (typeof uri !== "string" || uri.length > 2048 || /[\s\\*]/.test(uri) || /%2a/i.test(uri)) return false;
  if (loopback(uri, true)) return true;
  try {
    const u = new URL(uri);
    return u.protocol === "https:" && u.href === uri && !u.username && !u.password && !u.search && !u.hash;
  } catch { return false; }
}
export function managedClients(env = process.env) {
  const raw = env.MADA_OAUTH_MANAGED_CLIENTS_JSON || "";
  if (!raw || typeof raw !== "string" || raw.length > 32768) return [];
  try {
    const records = JSON.parse(raw);
    if (!Array.isArray(records) || records.length > 32) return [];
    const seen = new Set();
    for (const row of records) {
      if (!row || typeof row !== "object" || !isManagedClientId(row.clientId)
        || seen.has(row.clientId) || typeof row.name !== "string"
        || !/^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,63}$/.test(row.name) || /[\r\n]/.test(row.name)
        || !Array.isArray(row.redirectUris) || !row.redirectUris.length || row.redirectUris.length > 8
        || new Set(row.redirectUris).size !== row.redirectUris.length
        || row.redirectUris.some(uri => !safeRegisteredRedirect(uri))) return [];
      seen.add(row.clientId);
    }
    return records;
  } catch { return []; }
}
export function managedClient(id, env = process.env) {
  return isManagedClientId(id) ? managedClients(env).find(row => row.clientId === id) || null : null;
}
export function managedRedirectAllowed(id, uri, env = process.env) {
  return Boolean(managedClient(id, env)?.redirectUris.includes(uri));
}
export function clientDisabled(id, cimdEnabled, env = process.env) {
  if (additionalCimdClient(id)) return !cimdEnabled || !additionalCimdEnabled(id, env);
  if (isManagedClientId(id)) return !managedClient(id, env);
  return false;
}
export function approvedClientLabel(id, env = process.env) {
  return additionalCimdClient(id)?.name || managedClient(id, env)?.name || null;
}
