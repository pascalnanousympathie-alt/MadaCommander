import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {previewLinks} from "../lib/preview-links.mjs";
const html = await readFile(new URL("../index.html",import.meta.url),"utf8");
const origin = "https://mada-commander-public-mcp-git-test-nanou3.vercel.app";
const env = {VERCEL_ENV:"preview",MADA_PUBLIC_BASE_URL:origin+"/"};
test("Preview advertises its own endpoint in clipboard, IDE and account links",()=>{
  const page = previewLinks(html,env);
  assert.ok(page.includes('id="mcpEndpoint">'+origin+'/mcp</div>'));
  assert.ok(page.includes(encodeURIComponent(origin+"/mcp")));
  assert.ok(page.includes(origin+"/#devices"));
  assert.ok(!page.includes("mada-commander-public-mcp.vercel.app"));
  assert.equal(previewLinks(html,{VERCEL_ENV:"production"}),html);
});
test("Preview ignores malformed origins and never falls back to production",()=>{
  for(const base of ["https://mada-commander-public-mcp.vercel.app","https://example.org","https://user@other.invalid/","http://localhost","https://host.invalid/path"]){
    assert.equal(previewLinks(html,{...env,MADA_PUBLIC_BASE_URL:base}),html.replaceAll("mada-commander-public-mcp.vercel.app","preview-unconfigured.invalid"));
  }
  assert.equal(previewLinks(html,{VERCEL_ENV:"preview", VERCEL_URL:new URL(origin).host}),previewLinks(html,env));
});
