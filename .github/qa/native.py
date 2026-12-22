import ssl,base64,hashlib,os,sys,pathlib,subprocess as sp,pexpect,secrets,json,urllib.request as u,uuid
base=os.environ["MADA_PUBLIC_BASE_URL"]
if not __debug__ or os.environ.get('GITHUB_ACTIONS')!='true':raise SystemExit(2)
assert base=="https://127.0.0.1:18790" and '@127.0.0.1:17892/postgres' in os.environ['MADA_COMMANDER_DATABASE_URL']
sid,key=secrets.token_hex(32),secrets.token_hex(32)
seed="""
import {query,closePool} from './lib/db.mjs'
import {hashToken,REQUIRED_SCOPE} from './lib/security.mjs'
import fs from 'node:fs'
const [sid,key,id]=JSON.parse(fs.readFileSync(0,'utf8'))
await query('INSERT INTO mada_public_users(id,google_sub,email,display_name,email_verified) VALUES ($1,$2,$3,$4,true)',[id,id,id+'@example.invalid','Local QA'])
await query("INSERT INTO mada_web_sessions(token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '10 minutes')",[hashToken(sid),id])
await query("INSERT INTO mada_oauth_access_tokens(token_hash,user_id,client_id,scope,resource,expires_at) VALUES ($1,$2,$3,$4,$5,now()+interval '10 minutes')",[hashToken(key),id,'local-test',[REQUIRED_SCOPE],process.env.MADA_PUBLIC_BASE_URL])
await closePool()
"""
sp.run(['node','--input-type=module','-e',seed],input=json.dumps([sid,key,str(uuid.uuid4())]),text=True,check=True,stderr=sp.DEVNULL)
home=pathlib.Path(sys.argv[1])/'qa';demo=home/'demo';demo.mkdir(parents=True)
env=dict(NODE_EXTRA_CA_CERTS=os.environ['CERT'],MADA_ENABLE_NATIVE_BUILD='1',PATH=os.environ['PATH'],HOME=str(home),LANG='C.UTF-8')
env.update({k:os.environ[k] for k in ('ANDROID_HOME','ANDROID_SDK_ROOT','JAVA_HOME','RUSTUP_HOME') if k in os.environ})
cmd=['node' ,str(pathlib.Path.cwd()/'agent.mjs')]
def cli(*a):
 sp.run(cmd+list(a),env=env,stdout=sp.DEVNULL,stderr=sp.DEVNULL,timeout=110,check=True)
def post(path,data):
 h={'Origin':base,'Content-Type':'application/json'}
 if path=='/mcp':h['Authorization']='Bearer '+key
 else:h['Cookie']='mada_commander_session='+sid
 return json.load(u.build_opener(u.ProxyHandler({}),u.HTTPSHandler(context=ssl.create_default_context(cafile=os.environ["CERT"]))).open(u.Request(base+path,json.dumps(data).encode(),headers=h),timeout=8))
def rpc(name,**args):
 r=post('/mcp',dict(jsonrpc='2.0',id=1,method='tools/call',params=dict(name='mada_'+name,arguments=args)))['result']
 if r.get('isError'):raise ValueError('admission')
 return r['structuredContent']
def check(name,verify,**args):
 print('START mada_'+name)
 job=rpc(name,**ref,**args)['jobId']
 cli('run','--once')
 r=rpc('job_status',jobId=job)
 assert r['status']=='succeeded',name
 payload=r['result']
 assert payload['operation']==name and verify(payload['data']),name
 print('PASS mada_'+name)
s=sp.Popen(['node','--input-type=module','-e',"""import https from 'node:https';import fs from 'node:fs';import {handleRequest} from './api/router.mjs';https.createServer({key:fs.readFileSync(process.env.KEY),cert:fs.readFileSync(process.env.CERT)},handleRequest).listen(18790,'127.0.0.1',()=>console.log('ready'))"""],stdout=sp.PIPE,stderr=sp.DEVNULL)
try:
 assert s.stdout.readline()
 c=pexpect.spawn(cmd[0],cmd[1:]+['pair',base],env=env,encoding='utf8',echo=False,timeout=10)
 c.expect_exact('(hidden): ');c.sendline(post('/api/agent/pair-code',{})['pairCode']);c.expect(pexpect.EOF);c.close()
 assert c.exitstatus==0
 cli('project-add','demo','Demo',str(demo));cli('status')
 ref=dict(projectId='demo',agentId=next(a['agentId'] for a in rpc('list_projects')['projects'] if a['projectId']=='demo'))
 import zipfile
 for file,source in [('main.rs','fn main() {}'),('Mada.java','public class Mada {public static void main(String[] args) {}}'),('wasm.c','int mada_add(int x,int y){return x+y;}')]:
  (demo/file).write_text(source)
 for lang,file,out,magic in [('rust','main.rs','test.bin',b'\x7fELF'),('java','Mada.java','test.jar',b'PK'),('wasm','wasm.c','test.wasm',b'\0asm')]:
  if lang!='wasm':
   check('software_'+lang+'_check',lambda r:r['ok'] and not r['built'],relativeFile=file)
  extra={'mainClass':'Mada'} if lang=='java' else {}
  check('software_'+lang+'_build',lambda r:r['ok'] and r['built'] and not r['executed'] and (demo/out).read_bytes().startswith(magic),relativeFile=file,destination=out,**extra)
 check('software_jar_info',lambda r:r['classes']==1 and r['manifest'],relativeFile='test.jar')
 # Structural AAB fixture only, never distribute or sign it.
 with zipfile.ZipFile(demo/'fixture.aab','w') as z:
  for f in ['base/manifest/AndroidManifest.xml','base/dex/classes.dex','BundleConfig.pb']:z.writestr(f,b'QA')
 check('android_aab_info',lambda r:r['modules']==['base'] and r['bundleConfig'] and r['dexFiles']==1,relativeFile='fixture.aab',limit=30)
 check('android_project_create',lambda r:(demo/'sample').is_dir(),directory='sample',packageName='mg.mada.fixture',appName='Mada Fixture')
 check('android_build_apk',lambda r:r['signature']['verified'] and r['sha256']==hashlib.sha256((demo/'fixture.apk').read_bytes()).hexdigest(),directory='sample',destination='fixture.apk',signing='ephemeral_debug')
 check('android_apk_info',lambda r:r['packageName']=='mg.mada.fixture' and r['targetSdk']=='35',relativeFile='fixture.apk')
 check('android_apk_contents',lambda r:r['dexFiles']>=1 and r['manifest'],relativeFile='fixture.apk',limit=50)
 check('android_apk_verify',lambda r:r['verified'],relativeFile='fixture.apk')
finally:
 s.terminate();s.wait(timeout=10)
