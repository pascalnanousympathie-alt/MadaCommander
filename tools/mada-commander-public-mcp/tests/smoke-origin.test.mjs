import test from "node:test";
import assert from "node:assert/strict";
import { httpsOrigin, smokeOrigins, checkDiscoveryMetadata, challengeExpectation, verifyChallengeBody } from "../scripts/smoke-origin.mjs";
const base = "https://canonical.example";
const candidate = "https://candidate.example";

test("default transport and issuer are identical", () => {
  assert.deepEqual(smokeOrigins({MADA_PUBLIC_BASE_URL: base}), {expected:base, request:base});
});
test("explicit candidate transport preserves the canonical issuer", () => {
  assert.deepEqual(smokeOrigins({MADA_PUBLIC_BASE_URL: base, MADA_SMOKE_REQUEST_ORIGIN:candidate}), {expected:base, request:candidate});
});
test("unsafe origins are rejected before requests", () => {
  for (const x of ["http://example.test", "https://example.test/path", "https://user:pass@example.test",
    "https://example.test/?q=1", "https://example.test/#a", "invalid"]) {
    assert.throws(() => httpsOrigin(x, "fixture"), /HTTPS origin/);
  }
});
test("authorization metadata checks the configured issuer and endpoints", () => {
  const d = {issuer:base, authorization_endpoint:base+"/oauth/authorize", token_endpoint:base+"/oauth/token",
    client_id_metadata_document_supported:true, scopes_supported:["mada:workspace"]};
  checkDiscoveryMetadata("/.well-known/oauth-authorization-server", d, base);
  assert.throws(() => checkDiscoveryMetadata("/.well-known/oauth-authorization-server", {...d,issuer:candidate},base));
  assert.throws(() => checkDiscoveryMetadata("/.well-known/oauth-authorization-server", {...d,token_endpoint:candidate+"/oauth/token"},base));
});
test("resource metadata cannot use an issuer field to mask a wrong resource", () => {
  const d = {resource:base,authorization_servers:[base],scopes_supported:["mada:workspace"]};
  checkDiscoveryMetadata("/.well-known/oauth-protected-resource",d,base);
  assert.throws(() => checkDiscoveryMetadata("/.well-known/oauth-protected-resource",{...d,issuer:base,resource:candidate},base));
  assert.throws(() => checkDiscoveryMetadata("/.well-known/oauth-protected-resource",{...d,authorization_servers:[candidate]},base));
  assert.throws(() => checkDiscoveryMetadata("/.well-known/oauth-protected-resource",{...d,scopes_supported:[]},base));
});
test("domain challenge requires an independently provided exact value", () => {
  assert.equal(challengeExpectation({},false),null);
  assert.throws(() => challengeExpectation({},true),/Expected portal challenge/);
  assert.throws(() => challengeExpectation({MADA_SMOKE_EXPECTED_DOMAIN_CHALLENGE:"line1\nline2"},true));
  assert.equal(challengeExpectation({MADA_SMOKE_EXPECTED_DOMAIN_CHALLENGE:"fixture-value"},true),"fixture-value");
});
test("domain challenge mismatch never includes either value in the error", () => {
  const r = {status:200,headers:new Headers({"content-type":"text/plain; charset=utf-8"})};
  verifyChallengeBody(r,"fixture-value","fixture-value");
  assert.throws(() => verifyChallengeBody(r,"actual-fixture","expected-fixture"), e => {
    assert.equal(e.message,"Domain challenge does not match the issued value");
    return true;
  });
  assert.throws(() => verifyChallengeBody(r,"fixture-value\n","fixture-value"));
  assert.throws(() => verifyChallengeBody({status:200,headers:new Headers({"content-type":"application/json"})},"fixture-value","fixture-value"));
});
