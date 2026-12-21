import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {executePublicTool} from '../lib/tools.mjs';
import {handoffResource,connectionPage,resolveDestination} from '../lib/secure-handoff.mjs';
import handler from '../api/router.mjs';
const origin='https://preview.example.invalid';
const principal={userId:'fixture',scope:['mada:workspace']};

test('Text-only clients receive a same-environment guide with no change to the output schema',async t=>{
  const branch=process.env.VERCEL_BRANCH_URL;
  delete process.env.VERCEL_BRANCH_URL;
  t.after(()=>{if(branch!==undefined)process.env.VERCEL_BRANCH_URL=branch;});
  const old=process.env.MADA_PUBLIC_BASE_URL;
  process.env.MADA_PUBLIC_BASE_URL=origin;
  t.after(()=>{if(old===undefined)delete process.env.MADA_PUBLIC_BASE_URL;else process.env.MADA_PUBLIC_BASE_URL=old});
  const result=await executePublicTool('mada_connection_help',{},principal);
  assert.deepEqual(Object.keys(result.structuredContent).sort(),['pairing','projects','revoke']);
  for(const text of [result.structuredContent.pairing,result.content[0].text]){
    assert.ok(text.includes(origin+'/connection.html'));
  }
  assert.ok(result.content[0].text.includes('[Guide de connexion Mada Commander]('+origin+'/connection.html)'));
  assert.match(result.content[0].text,/Never claim the panel is visible/);
  const server=createServer(handler);
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  for(const path of ['/connection.html?return=https://untrusted.invalid','/api/router?route=connection']){
    const response=await fetch(base+path);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(response.headers.get('x-frame-options'),'DENY');
    assert.equal(await response.text(),connectionPage(origin));
  }
  assert.equal((await fetch(base+'/connection.html',{method:'POST'})).status,405);
});
test('The guide refuses arguments and missing permissions',async()=>{
  for(const [args,user] of [[{},{}],[{otp:'invalid-fixture'},principal],[{url:'https://untrusted.invalid'},principal]]){
    const response=await executePublicTool('mada_connection_help',args,user);
    assert.equal(response.isError,true);
    assert.doesNotMatch(JSON.stringify(response),/invalid-fixture|untrusted.invalid/);
  }
});
test('Host and standalone guide stay on Preview, with no input or terminal on the standalone page',()=>{
  const widget=handoffResource(origin).contents[0];
  assert.equal(widget._meta.ui.domain,origin);
  assert.ok(widget._meta['openai/widgetCSP'].redirect_domains.includes(origin));
  for (const key of ['connect_domains','resource_domains','frame_domains']) {
    assert.deepEqual(widget._meta['openai/widgetCSP'][key],[]);
  }
  for(const html of [widget.text,connectionPage(origin)]){
    assert.ok(html.includes(origin+'/#connect'));
    assert.ok(!html.includes('mada-commander-public-mcp.vercel.app'));
  }
  assert.doesNotMatch(connectionPage(origin),/<(?:input|textarea|form|iframe)\b|portal-manual|shell-line/i);
  for(const method of ['otp','local','alternative'])assert.equal(resolveDestination('google',method),null);
  assert.throws(()=>connectionPage('javascript:alert(1)'));
});

import vm from 'node:vm';
test('Guide session logic, OTP, cancel during check and reset (simulated DOM)',async()=>{
  const nodes={},links=[],calls=[];
  const html=connectionPage(origin);
  for(const [,id] of html.matchAll(/ id="([a-z]+)"/g)){
    nodes[id]={value:id==='method'?'login':'',disabled:false,hidden:false,textContent:'',
      addEventListener(name,handler){this[name]=handler}};
  }
  const document={getElementById:id=>nodes[id],createElement:()=>({click(){links.push(this.href)}})};
  const window={location:new URL(origin),addEventListener(){}};window.parent=window;
  let response;
  const fetch=async(path,options)=>{calls.push([path,options.mode,options.redirect]);return response};
  vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],{window,document,fetch,AbortSignal,URL});
  const {method,service,verify,session,open,cancel,reset,done,target}=nodes;
  assert.equal(service.value,'mada');
  assert.ok(!verify.hidden);
  await open.click();
  assert.deepEqual(links,[origin+'/#connect']);
  for(const [ok,authenticated,re] of [[true,true,/Session Mada active/],[true,false,/Aucune session/],[false,true,/indisponible/],[true,'true',/indisponible/]]){
    response={ok,json:async()=>({authenticated,email:'private@example.invalid'})};
    await verify.click();
    assert.match(session.textContent,re);
    assert.doesNotMatch(session.textContent,/private/);
  }
  assert.deepEqual(calls,Array(4).fill(['/api/auth/session','same-origin','error']));
  response={ok:true,json:async()=>({authenticated:true})};
  const pending=verify.click();
  cancel.click();reset.click();await pending;
  assert.equal(session.textContent,'');
  assert.equal(service.value,'current');
  method.value='otp';method.change();
  assert.ok(open.disabled && verify.hidden);
  await open.click();await verify.click();
  assert.equal(links.length,1);
  assert.equal(calls.length,5);
  service.value='openai';method.value='key';method.change();
  assert.equal(target.textContent,'https://platform.openai.com/api-keys');
  await done.click();
  assert.match(nodes.message.textContent,/Aucune action/);
});

test("Preview guide and panel share the deployment origin with inherited defaults",async t=>{
 const values={VERCEL_ENV:"preview",VERCEL_BRANCH_URL:"test-guide.vercel.app",MADA_PUBLIC_BASE_URL:origin,MADA_COMMANDER_DATABASE_URL:"",GOOGLE_OAUTH_CLIENT_ID:"",GOOGLE_OAUTH_CLIENT_SECRET:""};
 for(const [key,value] of Object.entries(values)){
  const old=process.env[key];process.env[key]=value;
  t.after(()=>{if(old===undefined)delete process.env[key];else process.env[key]=old;});
 }
 const output=await executePublicTool("mada_connection_help",{},principal);
 const expected="https://test-guide.vercel.app";
 assert.ok(output.structuredContent.pairing.includes(expected+"/connection.html"));
 const server=createServer(handler);server.listen(0,"127.0.0.1");await once(server,"listening");
 t.after(()=>new Promise(r=>server.close(r)));
 const response=await fetch("http://127.0.0.1:"+server.address().port+"/connection.html");
 assert.equal(await response.text(),connectionPage(expected));
});

test('Standalone account checks tolerate older engines, redact details and ignore a cancelled response',async()=>{
 const nodes={},calls=[];
 const html=connectionPage(origin);
 for(const [,id] of html.matchAll(/ id="([a-z]+)"/g))nodes[id]={value:id==='method'?'login':'',addEventListener(n,f){this[n]=f}};
 const window={location:new URL(origin),addEventListener(){}};window.parent=window;
 let status=200;
 const fetch=async(path,opts)=>{
   calls.push([path,opts.mode,opts.redirect]);
   return {ok:status===200,status,json:async()=>({connections:[{persistent:true,clientId:'hidden-id'}],agents:[{connected:true,name:'hidden-agent'},{connected:false}]})};
 };
 vm.runInNewContext('Object.hasOwn=undefined;'+html.split('<script>')[1].split('</script>')[0],{window,document:{getElementById:id=>nodes[id]},URL,fetch});
 const {devices,session,cancel,method}=nodes;
 assert.deepEqual(calls,[]);
 await devices.click();
 assert.deepEqual(calls,[['/api/oauth/connections','same-origin','error'],['/api/agent/list','same-origin','error']]);
 assert.match(session.textContent,/OAuth.*1.*associés.*2.*En ligne : 1/);
 assert.doesNotMatch(session.textContent,/hidden-/);
 status=401;await devices.click();assert.match(session.textContent,/Connectez-vous/);
 status=503;await devices.click();assert.match(session.textContent,/indisponible/);
 method.value='otp';method.change();assert.ok(devices.hidden);
 await devices.click();assert.equal(calls.length,6);
 method.value='login';method.change();status=200;
 const pending=devices.click();cancel.click();await pending;
 assert.equal(session.textContent,'');assert.ok(devices.hidden);
});
