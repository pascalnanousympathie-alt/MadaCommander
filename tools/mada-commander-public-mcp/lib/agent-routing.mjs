import {createHash} from "node:crypto";

// Operator-managed, reversible routing for machines already consolidated locally.
// Only digests of random agent IDs. Never maps one token to another identity.
export function routing(id,value=process.env.MADA_AGENT_ROUTING){
 if(typeof id!=="string"||!id||!value)return "normal";
 const digest=createHash("sha256").update(id).digest("hex");
 for(const pair of value.split(",")){
  if(!/^[a-f0-9]{64}:[a-f0-9]{64}$/.test(pair))continue;
  const [previous,current]=pair.split(":");
  if(previous===current)continue;
  if(digest===previous)return "inactive";
  if(digest===current)return "primary";
 }
 return "normal";
}
export const routedName=a=>routing(a.id)==="primary"?"Mada Commander":a.name;
