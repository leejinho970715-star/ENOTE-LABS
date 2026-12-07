import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scryptSync,createPrivateKey,createPublicKey} from 'node:crypto';
import {Script} from 'node:vm';
import {issueEntry,verifyEntry} from '../server/customer-pass.js';
import {handleCustomerEntry,protectedProduct,safeDestination,entryCookie} from '../shared/customer-entry.js';
const password='unit-test-password-only',salt=Buffer.alloc(32,7),seed=scryptSync(password,salt,32,{N:16384,r:8,p:1,maxmem:64*1024*1024});
const key=createPrivateKey({key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),seed]),format:'der',type:'pkcs8'});
const credentials={salt:salt.toString('base64'),publicKey:createPublicKey(key).export({type:'spki',format:'der'}).toString('base64')};
const origin='https://enote-labs.vercel.app';
function post(body,extra={}){return new Request(origin+'/customer-access/',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded',...extra},body:new URLSearchParams(body)});}
test('all four product routes, direct HTML and encoded routes require entry; landing stays public',async()=>{
 for(const path of ['/flownote/workspace/','/projectflow/workspace/index.html','/follonote/workspace/','/crewmemo/workspace/','/suite/','/%66lownote/workspace/','/flownote%2fworkspace/','/workspace/','/csv.html','/account.html']){
  assert(protectedProduct(origin+path));const response=await handleCustomerEntry(new Request(origin+path));assert.equal(response?.status,303);assert.match(response.headers.get('location'),/^\/customer-access\//);
 }
 assert.equal(await handleCustomerEntry(new Request(origin+'/')),null);
 assert.equal(protectedProduct('https://flow-note-psi.vercel.app/','standalone'),true);
});
test('password proof rejects wrong password, forged payload, expiry and different hosts',()=>{
 const now=Date.now(),token=issueEntry(password,'enote-labs.vercel.app',now,credentials);assert(token);
 assert(verifyEntry(token,'enote-labs.vercel.app',now,credentials));assert.equal(issueEntry('wrong','enote-labs.vercel.app',now,credentials),null);
 assert.equal(verifyEntry(token,'other.example',now,credentials),false);assert.equal(verifyEntry(token,'enote-labs.vercel.app',now+3600001,credentials),false);
 const parts=token.split('.');parts[1]=Buffer.from(JSON.stringify({host:'enote-labs.vercel.app',exp:9999999999})).toString('base64url');assert.equal(verifyEntry(parts.join('.'),'enote-labs.vercel.app',now,credentials),false);
});
test('valid entry sets private host-only cookie and permits the requested product',async()=>{
 const r=await handleCustomerEntry(post({password,next:'/follonote/workspace/?mode=cloud'}),{credentials});assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/follonote/workspace/?mode=cloud');
 const cookie=r.headers.get('set-cookie');for(const attr of ['HttpOnly','Secure','SameSite=Lax','Path=/'])assert(cookie.includes(attr));assert(!cookie.includes(password));assert(!cookie.includes('Domain='));
 assert.equal(await handleCustomerEntry(new Request(origin+'/crewmemo/workspace/',{headers:{Cookie:cookie.split(';')[0]}}),{credentials}),null);
});
test('browser fetch submission receives JSON and the page script uses a matching CSP nonce',async()=>{
 const accepted=await handleCustomerEntry(post({password,next:'/projectflow/workspace/'},{Accept:'application/json'}),{credentials});
 assert.equal(accepted.status,200);assert.deepEqual(await accepted.json(),{next:'/projectflow/workspace/'});assert(accepted.headers.get('set-cookie')?.includes('HttpOnly'));
 const denied=await handleCustomerEntry(post({password:'wrong'},{Accept:'application/json'}),{credentials});assert.equal(denied.status,401);assert((await denied.json()).error);
 const response=await handleCustomerEntry(new Request(origin+'/customer-access/'));
 const html=await response.text(),script=html.match(/<script nonce="([^"]+)">([\s\S]*?)<\/script>/);assert(script);
 assert(response.headers.get('content-security-policy')?.includes("'nonce-"+script[1]+"'"));new Script(script[2]);
 assert(html.includes('입장 확인 중…'));
});
test('wrong password and forged cookies never open a product',async()=>{
 const r=await handleCustomerEntry(post({password:'incorrect',next:'/flownote/workspace/'}),{credentials});assert.equal(r.status,401);assert(!(r.headers.get('set-cookie')||'').includes(entryCookie+'='));assert((await r.text()).includes('이용이 협의된 고객'));
 const denied=await handleCustomerEntry(new Request(origin+'/projectflow/workspace/',{headers:{Cookie:entryCookie+'=forged'}}),{credentials});assert.equal(denied.status,303);
});
test('CSRF, open redirects and oversized input are rejected',async()=>{
 assert.equal((await handleCustomerEntry(post({password},{Origin:'https://attacker.example'}),{credentials})).status,403);
 for(const next of ['https://attacker.example/','//attacker.example/','/\\attacker.example/','/customer-access/'])assert.equal(safeDestination(next,origin),'/flownote/workspace/');
 assert.equal((await handleCustomerEntry(post({password:'x'.repeat(3000)}),{credentials})).status,400);
});
test('a browser with an opaque or omitted Origin must prove possession of the form CSRF cookie',async()=>{
 const page=await handleCustomerEntry(new Request(origin+'/customer-access/'));
 const html=await page.text(),csrf=html.match(/name="csrf" value="([^"]+)"/)?.[1];assert(csrf);
 const cookie=page.headers.get('set-cookie')?.split(';')[0];assert(cookie);
 for(const requestOrigin of ['null','']){
  const headers={'Content-Type':'application/x-www-form-urlencoded',Cookie:cookie,Accept:'application/json',...(requestOrigin?{Origin:requestOrigin}:{})};
  const request=new Request(origin+'/customer-access/',{method:'POST',headers,body:new URLSearchParams({password,csrf})});
  assert.equal((await handleCustomerEntry(request,{credentials})).status,200);
 }
 for(const bad of [undefined,'mismatch']){
  const request=new Request(origin+'/customer-access/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Origin:'null',Cookie:cookie},body:new URLSearchParams({password,...(bad?{csrf:bad}:{})})});
  assert.equal((await handleCustomerEntry(request,{credentials})).status,403);
 }
 assert.equal((await handleCustomerEntry(post({password,csrf},{Origin:'https://attacker.example',Cookie:cookie}),{credentials})).status,403);
});
test('repeated wrong attempts receive a bounded rate-limit response',async()=>{
 let response;for(let i=0;i<6;i++)response=await handleCustomerEntry(post({password:'incorrect'},{'x-vercel-forwarded-for':'unit-test-rate-limit'}),{credentials});assert.equal(response.status,429);
});
