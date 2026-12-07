import {scryptSync,createPrivateKey,createPublicKey,sign,verify,timingSafeEqual,randomUUID} from 'node:crypto';
import credentials from './customer-entry-public.json' with {type:'json'};

// The deployed verifier is public. The private signing key is derived only
// while the customer submits the password; neither secret is stored in Git.
export function passwordKey(password,config=credentials) {
  const seed=scryptSync(password,Buffer.from(config.salt,'base64'),32,{N:16384,r:8,p:1,maxmem:64*1024*1024});
  try {
    const key=createPrivateKey({key:Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),seed]),format:'der',type:'pkcs8'});
    const actual=createPublicKey(key).export({format:'der',type:'spki'}),expected=Buffer.from(config.publicKey,'base64');
    return actual.length===expected.length&&timingSafeEqual(actual,expected)?key:null;
  } finally {seed.fill(0);}
}
export function issueEntry(password,host,now=Date.now(),config=credentials) {
  const key=passwordKey(password,config);if(!key)return null;
  const iat=Math.floor(now/1000),payload=Buffer.from(JSON.stringify({aud:'enote-customer-entry',host,iat,exp:iat+3600,nonce:randomUUID()})).toString('base64url');
  const signature=sign(null,Buffer.from('v1.'+payload),key).toString('base64url');
  return 'v1.'+payload+'.'+signature;
}
export function verifyEntry(token,host,now=Date.now(),config=credentials) {
  try {
    if(!token||token.length>2048)return false;
    const [version,payload,signature,...extra]=token.split('.');
    if(version!=='v1'||extra.length||!payload||!signature||!/^[-_a-zA-Z0-9]+$/.test(payload+signature))return false;
    const key=createPublicKey({key:Buffer.from(config.publicKey,'base64'),format:'der',type:'spki'});
    if(!verify(null,Buffer.from(version+'.'+payload),key,Buffer.from(signature,'base64url')))return false;
    const claims=JSON.parse(Buffer.from(payload,'base64url').toString('utf8')),seconds=Math.floor(now/1000);
    return claims.aud==='enote-customer-entry'&&claims.host===host&&Number.isSafeInteger(claims.exp)&&Number.isSafeInteger(claims.iat)&&claims.iat<=seconds+30&&claims.exp>seconds&&claims.exp-claims.iat===3600;
  }catch{return false;}
}
