"""Run from the MCP package root with Python Playwright and Chromium."""
import subprocess, json, shutil
from playwright.sync_api import sync_playwright
origin='https://preview.example.invalid'
page_html,widget=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {connectionPage,handoffResource} from './lib/secure-handoff.mjs';
const origin='https://preview.example.invalid';
console.log(JSON.stringify([connectionPage(origin),handoffResource(origin).contents[0].text]));
"""]))
with sync_playwright() as pw:
 b=pw.chromium.launch()
 page=b.new_page(viewport={'width':360,'height':820})
 errors=[];network=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def handle(route):
    url=route.request.url
    if url==origin+'/connection.html':return route.fulfill(content_type='text/html',body=page_html)
    network.append(url)
    if url==origin+'/api/auth/session':
        return route.fulfill(status=status,json=body)
    route.abort()
 page.route('**/*',handle)
 page.goto(origin+'/connection.html')
 assert page.locator('input,textarea,form').count()==0
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 assert not network
 for status,body,message in [(200,{'authenticated':True,'email':'fixture@example.invalid'},'Session Mada active'),(200,{'authenticated':False},'Aucune session'),(200,{},'indisponible'),(503,{},'indisponible')]:
    page.click('#verify')
    page.wait_for_function("s=>document.getElementById('session').textContent.includes(s)",arg=message)
    assert 'fixture@' not in page.locator('body').inner_text()
 assert network==[origin+'/api/auth/session']*4
 page.select_option('#method','otp')
 assert page.is_disabled('#open') and page.is_hidden('#verify')
 page.select_option('#service','openai')
 page.select_option('#method','key')
 assert page.inner_text('#target')=='https://platform.openai.com/api-keys'
 page.click('#cancel')
 assert page.is_disabled('#done') and page.inner_text('#target')==''
 page.click('#reset')
 assert page.is_enabled('#service') and page.is_disabled('#open')
 print('Standalone mobile, session, OTP, key, cancel, reset PASS')
 page.set_content('<script>window.events=[];addEventListener("message",e=>{const m=e.data;if(!m.method)return;events.push(m);if(m.id)e.source.postMessage({jsonrpc:"2.0",id:m.id,result:m.method==="ui/initialize"?{protocolVersion:"2026-01-26",hostCapabilities:{openLinks:{},message:{}}}:{}}, "*")})</script><iframe style="border:0;width:330px;height:750px"></iframe>')
 page.locator('iframe').evaluate('(el,html)=>el.srcdoc=html',widget)
 frame=page.frame_locator('iframe')
 page.wait_for_function('events.some(x=>x.method==="ui/notifications/initialized")',timeout=5000)
 frame.locator('#service').select_option('vercel')
 frame.locator('#open').click()
 frame.locator('#done').click()
 page.wait_for_function('events.some(x=>x.method==="ui/message")',timeout=5000)
 assert page.evaluate('events.find(x=>x.method==="ui/open-link").params.url')=='https://vercel.com/login'
 assert not page.evaluate('events.some(x=>x.method==="tools/call")')
 assert frame.locator('input').count()==9 and frame.locator('input:visible').count()==0
 assert not errors,errors
 print('Widget initialization, approved URL, follow-up, no implicit command PASS')
 b.close()
