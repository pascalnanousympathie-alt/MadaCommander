import assert from "node:assert/strict";

const canonical = "https://mada-commander-public-mcp.vercel.app";
export function httpsOrigin(value, label) {
  let url;
  try { url = new URL(value); } catch { throw new Error(label + " must be an HTTPS origin"); }
  assert.ok(url.protocol === "https:" && url.pathname === "/" && !url.username &&
    !url.password && !url.search && !url.hash, label + " must be an HTTPS origin without credentials, path, query or fragment");
  return url.origin;
}

export function smokeOrigins(env) {
  const expected = httpsOrigin(env.MADA_PUBLIC_BASE_URL || canonical, "MADA_PUBLIC_BASE_URL");
  const request = httpsOrigin(env.MADA_SMOKE_REQUEST_ORIGIN || expected, "MADA_SMOKE_REQUEST_ORIGIN");
  return { expected, request };
}

export function checkDiscoveryMetadata(path, data, expected) {
  if (path === "/.well-known/oauth-authorization-server") {
    assert.equal(data.issuer, expected, "OAuth issuer mismatch");
    assert.equal(data.authorization_endpoint, expected + "/oauth/authorize");
    assert.equal(data.token_endpoint, expected + "/oauth/token");
    assert.equal(data.client_id_metadata_document_supported, true);
  } else if (path === "/.well-known/oauth-protected-resource") {
    assert.equal(data.resource, expected, "OAuth resource mismatch");
    assert.deepEqual(data.authorization_servers, [expected]);
  } else {
    throw new Error("Unexpected discovery endpoint");
  }
  assert.ok(Array.isArray(data.scopes_supported) && data.scopes_supported.includes("mada:workspace"),
    "Required OAuth scope missing");
}

export function challengeExpectation(env, required) {
  if (!required) return null;
  const value = env.MADA_SMOKE_EXPECTED_DOMAIN_CHALLENGE;
  assert.ok(typeof value === "string" && value.length > 0 && value === value.trim() &&
    !/[\r\n]/.test(value) && !value.startsWith("{"),
    "Expected portal challenge required in MADA_SMOKE_EXPECTED_DOMAIN_CHALLENGE");
  return value;
}
export function verifyChallengeBody(response, body, expected) {
  assert.equal(response.status, 200);
  assert.ok(/^text\/plain(?:;|$)/i.test(response.headers.get("content-type") || ""),
    "Domain challenge must be plain text");
  // Never include either challenge value in an assertion error or a log.
  assert.ok(body === expected, "Domain challenge does not match the issued value");
}
