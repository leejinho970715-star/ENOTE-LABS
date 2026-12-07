import {issueEntry,verifyEntry} from '../server/customer-pass.js';
import {createHash,randomUUID} from 'node:crypto';
const attempts=new Map();

export const entryCookie='__Host-enote-customer-entry';
const csrfCookie='__Host-enote-entry-csrf';
const entryPath='/customer-access/';
const productPath=/^\/(flownote|projectflow|agencyflow|follonote|crewmemo|suite)(\/|$)/;
export function protectedProduct(url,target='company') {
  let path;try{path=decodeURIComponent(new URL(url).pathname).replace(/\/+/g,'/');}catch{return true;}
  return productPath.test(path)||/^\/(workspace|account\.html|csv\.html)(\/|$)/.test(path)||(path==='/'&&target!=='company');
}
export function safeDestination(value,origin,target='company') {
  const fallback=target==='company'?'/flownote/workspace/':'/workspace/';
  if(!value||!value.startsWith('/')||value.startsWith('//')||value.includes('\\'))return fallback;
  try{const u=new URL(value,origin);return u.origin===origin&&protectedProduct(u,target)?u.pathname+u.search:fallback;}catch{return fallback;}
}
function cookieToken(request,name=entryCookie) {
  const cookie=request.headers.get('cookie')||'';
  return cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)||'';
}
function headers(extra={}) {return {'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'same-origin',...extra};}
function redirect(path,extra={}) {return new Response(null,{status:303,headers:headers({Location:path,...extra})});}
function escape(value) {return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function page(destination,error='',status=200,csrf=randomUUID().replaceAll('-','')) {
  const nonce=randomUUID().replaceAll('-','');
  return new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>고객 전용 입장 | ENOTE-LABS</title><style>
  @font-face{font-family:Pretendard;src:url('/assets/PretendardVariable.woff2'),url('/PretendardVariable.woff2');font-display:swap}*{box-sizing:border-box}body{margin:0;min-height:100dvh;background:#fbf6f0;color:#30251f;font:16px/1.65 Pretendard,system-ui,sans-serif;display:grid;place-items:center;padding:28px 18px}main{width:min(100%,520px);background:white;border:1px solid #eed9c8;border-radius:24px;padding:clamp(24px,6vw,44px);box-shadow:0 20px 70px #ad591514}a{color:#b94e1b}.brand{font-weight:800;text-decoration:none;letter-spacing:.08em}.eyebrow{color:#b94e1b;letter-spacing:.1em;font-size:14px;font-weight:700;margin-top:32px}h1{font-size:clamp(28px,6vw,36px);line-height:1.3;margin:12px 0 20px;word-break:keep-all}p{overflow-wrap:anywhere}form{display:grid;gap:14px;margin-top:28px}label{display:grid;gap:9px;font-weight:600}input,button{width:100%;min-height:52px;font:inherit;border-radius:12px}input{padding:12px 15px;border:1px solid #d8c4b4;min-width:0}button{border:0;background:#c45721;color:white;font-weight:700;cursor:pointer;padding:12px 18px}input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #f9b17e;outline-offset:3px}.products{display:flex;flex-wrap:wrap;gap:8px;margin:24px 0}.products span{font-size:14px;padding:6px 10px;background:#fff2e6;border-radius:8px}.hint{font-size:14px;color:#75675d;margin:20px 0}.error{padding:12px;border-radius:10px;background:#fff0ea;color:#9e301a}.back{display:inline-flex;align-items:center;min-height:48px;margin-top:8px}</style></head><body><main><a class="brand" href="https://enote-labs.vercel.app/">ENOTE-LABS</a><p class="eyebrow">CUSTOMER ACCESS</p><h1>고객 전용 입장</h1><p>이용이 협의된 고객에게만<br>전용 입장 비밀번호를 안내해 드립니다.</p><div class="products"><span>Flownote · ERP</span><span>Follonote · CRM</span><span>ProjectFlow · PMS</span><span>Crewmemo · 그룹웨어</span></div>${error?`<p class="error" role="alert">${escape(error)}</p>`:''}<p id="entry-feedback" role="alert" hidden></p><form method="post" action="${entryPath}"><input type="hidden" name="csrf" value="${csrf}"><input type="hidden" name="next" value="${escape(destination)}"><label>전용 입장 비밀번호<input name="password" type="password" autocomplete="current-password" required maxlength="200" autofocus></label><button type="submit">제품으로 입장하기</button></form><p class="hint">입장 후 회사 자료는 기존 계정의 로그인과 권한에 따라 표시됩니다. 입장 확인은 최대 1시간 유지됩니다.</p><a class="back" href="https://enote-labs.vercel.app/#contact">이용 상담하기 ↗</a></main><script nonce="${nonce}">
document.querySelector('form').addEventListener('submit',async function(event){
 event.preventDefault();const button=this.querySelector('button'),feedback=document.querySelector('#entry-feedback');if(button.disabled)return;
 button.disabled=true;button.textContent='입장 확인 중…';feedback.hidden=true;
 try{const response=await fetch(this.action,{method:'POST',credentials:'same-origin',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(this))});const data=await response.json();if(!response.ok)throw new Error(data.error||'입장하지 못했습니다.');const target=new URL(data.next,location.origin);if(target.origin!==location.origin)throw new Error('이동 주소를 확인하지 못했습니다.');location.assign(target.href);}
 catch(error){feedback.textContent=error.message||'연결 상태를 확인한 뒤 다시 시도해 주세요.';feedback.className='error';feedback.hidden=false;button.disabled=false;button.textContent='제품으로 입장하기';}
});
</script></body></html>`,{status,headers:headers({'Set-Cookie':`${csrfCookie}=${csrf}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600`,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':`default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; script-src 'nonce-${nonce}'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`})});
}
export async function handleCustomerEntry(request,{target='company',credentials}={}) {
  const url=new URL(request.url),isEntry=url.pathname===entryPath||url.pathname==='/customer-access';
  if(!isEntry&&!protectedProduct(url,target))return null;
  const suppliedCsrf=cookieToken(request,csrfCookie);
  const csrf=/^[a-f0-9]{32}$/.test(suppliedCsrf)?suppliedCsrf:randomUUID().replaceAll('-','');
  const render=(destination,error='',status=200)=>page(destination,error,status,csrf);
  const wantsJson=(request.headers.get('accept')||'').includes('application/json');
  const reject=(destination,error,status)=>wantsJson?Response.json({error},{status,headers:headers()}):render(destination,error,status);
  if(isEntry&&request.method==='POST') {
    const contentType=request.headers.get('content-type')||'';
    if(!contentType.startsWith('application/x-www-form-urlencoded')||Number(request.headers.get('content-length')||0)>2048)return reject(safeDestination(null,url.origin,target),'입력 형식이 올바르지 않습니다.',400);
    const raw=await request.text();if(raw.length>2048)return reject(safeDestination(null,url.origin,target),'입력 내용이 너무 깁니다.',400);
    const form=new URLSearchParams(raw),destination=safeDestination(form.get('next'),url.origin,target),password=form.get('password')||'';
    const requestOrigin=request.headers.get('origin');
    const matchingCsrf=/^[a-f0-9]{32}$/.test(suppliedCsrf)&&form.get('csrf')===suppliedCsrf;
    if(requestOrigin!==url.origin&&!((!requestOrigin||requestOrigin==='null')&&matchingCsrf))return reject(destination,'요청한 페이지에서 다시 입장해 주세요.',403);
    if(password.length<1||password.length>200)return reject(destination,'입장 비밀번호를 입력해 주세요.',400);
    const ip=request.headers.get('x-vercel-forwarded-for')||request.headers.get('x-forwarded-for')||'unknown';
    const client=createHash('sha256').update(ip).digest('hex');
    const now=Date.now();for(const [key,a] of attempts)if(a.until<=now)attempts.delete(key);
    const a=attempts.get(client)||{count:0,until:now+600000};
    if(a.count>=5)return reject(destination,'입장 시도가 많습니다. 10분 후 다시 시도해 주세요.',429);
    try{
      const token=issueEntry(password,url.host,Date.now(),credentials);
      if(!token){a.count++;if(attempts.size<2048||attempts.has(client))attempts.set(client,a);return reject(destination,'입장 비밀번호를 확인해 주세요.',401);}
      attempts.delete(client);
      const cookieHeaders={'Set-Cookie':`${entryCookie}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600`};
      return wantsJson?Response.json({next:destination},{headers:headers(cookieHeaders)}):redirect(destination,cookieHeaders);
    }catch{return reject(destination,'입장 확인에 실패했습니다. 잠시 후 다시 시도해 주세요.',503);}
  }
  const destination=safeDestination(isEntry?url.searchParams.get('next'):url.pathname+url.search,url.origin,target);
  if(verifyEntry(cookieToken(request),url.host,Date.now(),credentials))return isEntry?redirect(destination):null;
  if(isEntry)return render(destination);
  return redirect(entryPath+'?next='+encodeURIComponent(destination));
}
