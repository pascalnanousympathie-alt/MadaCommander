import test from "node:test";
import assert from "node:assert/strict";
import {failureDetails,curlTiming,boundedRequestTimeout} from "../scripts/soak-diagnostics.mjs";
test("nested transport cause codes are retained without raw errors",()=>{
 const secret="do-not-log-raw-error";
 const err=new TypeError(secret,{cause:new AggregateError([
  Object.assign(new Error(secret),{code:"ECONNRESET"}),
  Object.assign(new Error(secret),{code:"EAI_AGAIN"}),
  Object.assign(new Error(secret),{code:"UNRECOGNIZED_SECRET"})
 ],secret)});
 assert.deepEqual(failureDetails(err),{category:"transport-or-response",causeCodes:["ECONNRESET","EAI_AGAIN"]});
 assert.ok(!JSON.stringify(failureDetails(err)).includes(secret));
});
test("timeout and assertion classifications",()=>{
 assert.equal(failureDetails({name:"TimeoutError"}).category,"timeout");
 assert.deepEqual(failureDetails({name:"AssertionError",code:"ERR_ASSERTION"}),{category:"runtime-check-failed",causeCodes:["ERR_ASSERTION"]});
});
test("cyclic causes are bounded and deduplicated",()=>{
 const err={name:"TypeError",code:"UND_ERR_SOCKET"};err.cause=err;err.errors=[err,err];
 assert.deepEqual(failureDetails(err).causeCodes,["UND_ERR_SOCKET"]);
});
test("curl TLS timing parses without response bodies",()=>{
 assert.deepEqual(curlTiming("200 0 0.010 0.020 0.030 1.5",0),{
  exitCode:0,httpStatus:200,tlsVerifyResult:0,dnsMs:10,connectMs:20,tlsMs:30,totalMs:1500});
});
test("connection failure preserves exit code without fake HTTP result",()=>{
 const r=curlTiming("000 0 0.001 0.000 0.000 4.002",28);
 assert.equal(r.exitCode,28);assert.equal(r.httpStatus,null);assert.equal(r.totalMs,4002);
});
test("malformed output and unrecognized codes cannot leak",()=>{
 const r=curlTiming("credential-like-content","ENOENT");
 assert.equal(r.exitCode,null);assert.equal(r.httpStatus,null);assert.equal(r.totalMs,null);
 assert.ok(!JSON.stringify(r).includes("credential-like-content"));
});

test("soak request timeout defaults to 30 seconds and remains bounded",()=>{
 assert.equal(boundedRequestTimeout(undefined),30000);
 assert.equal(boundedRequestTimeout("5000"),5000);
 assert.equal(boundedRequestTimeout("60000"),60000);
 for(const value of ["4999","60001","0","1.5","abc"," 30000","30000ms","999999"])
  assert.throws(()=>boundedRequestTimeout(value),/Invalid bounded request timeout/);
});
