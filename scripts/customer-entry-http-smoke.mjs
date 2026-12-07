import assert from 'node:assert/strict';
const password=process.env.ENOTE_CUSTOMER_PASSWORD;
if(!password)throw new Error('Set ENOTE_CUSTOMER_PASSWORD privately.');
const sites=process.env.ENOTE_ENTRY_QA_ORIGIN?[[process.env.ENOTE_ENTRY_QA_ORIGIN,['/flownote/workspace/','/projectflow/workspace/','/follonote/workspace/','/crewmemo/workspace/']]]:[
 ['https://enote-labs.vercel.app',['/flownote/workspace/','/projectflow/workspace/','/follonote/workspace/','/crewmemo/workspace/']],
 ['https://flow-note-psi.vercel.app',['/workspace/','/account.html','/csv.html']],
 ['https://agencyflow-studio-dun.vercel.app',['/projectflow/workspace/','/follonote/workspace/','/crewmemo/workspace/']],
];
for(const [origin,paths] of sites){
 for(const path of paths){const r=await fetch(origin+path,{redirect:'manual'});assert.equal(r.status,303,'Anonymous entry must be blocked: '+origin+path);assert.match(r.headers.get('location'),/^\/customer-access\//);}
 const page=await fetch(origin+'/customer-access/?next='+encodeURIComponent(paths[0]));const html=await page.text();assert.equal(page.status,200);assert(html.includes('이용이 협의된 고객'));assert(!html.includes(password));
 const submit=pass=>fetch(origin+'/customer-access/',{method:'POST',redirect:'manual',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password:pass,next:paths[0]})});
 const denied=await submit('wrong-qa-password');assert.equal(denied.status,401);assert(!(denied.headers.get('set-cookie')||'').includes('__Host-enote-customer-entry='));
 const accepted=await submit(password);assert.equal(accepted.status,303);assert.equal(accepted.headers.get('location'),paths[0]);
 const cookie=accepted.headers.get('set-cookie');assert(cookie);for(const attr of ['Secure','HttpOnly','SameSite=Lax','Path=/'])assert(cookie.includes(attr));assert(!cookie.includes(password));
 for(const path of paths){const r=await fetch(origin+path,{headers:{Cookie:cookie.split(';')[0]},redirect:'manual'});assert.equal(r.status,200,'Authorized product must load: '+origin+path);assert.match(r.headers.get('cache-control'),/no-store/);}
 const forged=await fetch(origin+paths[0],{headers:{Cookie:'__Host-enote-customer-entry=forged'},redirect:'manual'});assert.equal(forged.status,303);
 const encoded=origin===sites[0][0]?'/%66lownote/workspace/':paths[0];const encodedDenied=await fetch(origin+encoded,{redirect:'manual'});assert.equal(encodedDenied.status,303);
 console.log(JSON.stringify({origin,protectedRoutes:paths.length,missingPassword:'blocked',wrongPassword:'blocked',correctPassword:'passed',privateCookie:'passed',forgery:'blocked',passwordExposed:false}));
}
if(!process.env.ENOTE_ENTRY_QA_ORIGIN){const home=await fetch('https://enote-labs.vercel.app/');assert.equal(home.status,200);assert((await home.text()).includes('전용 입장 비밀번호'));console.log('Public ENOTE-LABS landing remains accessible.');}
