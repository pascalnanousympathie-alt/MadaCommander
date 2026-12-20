// Read-only validation for the published Free interface. No login flow,
// cookies, device commands, job submissions or environment-based endpoints.
import assert from "node:assert/strict";
import {PUBLIC_TOOLS} from "../lib/tools.mjs";

const origin="https://mada-commander-public-mcp.vercel.app";
const request=async (path,options={})=>fetch(origin+path,{
  ...options,redirect:"error",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(25000)
});
let id=0;
async function rpc(method,params={}){
  const response=await request("/mcp",{
    method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},
    body:JSON.stringify({jsonrpc:"2.0",id:++id,method,params})
  });
  assert.equal(response.status,200);
  const body=await response.json();
  assert.ok(body.id===id&&body.jsonrpc==="2.0"&&body.result&&!body.error);
  return body.result;
}

async function main(){
  switch(process.argv[2]){
    case "initialize":{
      const r=await rpc("initialize",{protocolVersion:"2025-06-18",capabilities:{},
        clientInfo:{name:"mada-free-release-check",version:"1.0.0"}});
      assert.equal(r.protocolVersion,"2025-06-18");
      assert.ok(r.serverInfo?.name==="mada-commander-public"&&r.capabilities?.tools);
      await rpc("ping");
      break;
    }
    case "catalogue":{
      const {tools}=await rpc("tools/list");
      assert.equal(tools?.length,190);
      assert.equal(new Set(tools.map(t=>t.name)).size,190);
      const expected=new Set(PUBLIC_TOOLS.map(t=>t.name));
      assert.equal(expected.size,190);
      for(const t of tools){
        assert.ok(expected.has(t.name));
        assert.ok(t.inputSchema?.type==="object"&&t.outputSchema?.type==="object");
        assert.ok(t.securitySchemes?.some(s=>s.type==="oauth2"&&s.scopes?.includes("mada:workspace")));
        assert.ok(["readOnlyHint","openWorldHint","destructiveHint"].every(k=>typeof t.annotations?.[k]==="boolean"));
      }
      break;
    }
    case "authorization":{
      const response=await request("/mcp",{
        method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},
        body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"mada_agent_status",arguments:{}}})
      });
      assert.equal(response.status,401);
      await response.body?.cancel();
      break;
    }
    case "release":{
      const response=await request("/downloads/agent-release.json");
      assert.equal(response.status,200);
      const m=await response.json();
      assert.ok(m.name==="mada-commander-agent"&&m.version==="0.1.8"&&m.catalogueCount===190);
      assert.ok(m.filename==="mada-commander-agent-0.1.8.tgz"&&Number.isSafeInteger(m.bytes)&&m.bytes>0);
      const file=await request("/downloads/"+m.filename,{method:"HEAD"});
      assert.equal(file.status,200);
      break;
    }
    default:throw Error("Choose a single public check.");
  }
}
try{await main();}
catch{
  // Gate failures are reported without upstream content or request metadata.
  console.error("The public interface did not satisfy this check.");
  process.exitCode=1;
}
