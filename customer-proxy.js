import {next} from '@vercel/functions';
import {handleCustomerEntry,protectedProduct} from './shared/customer-entry.js';
export default async function customerProxy(request) {
  const target=process.env.FLOWNOTE_TARGET||'standalone';
  const result=await handleCustomerEntry(request,{target});
  if(result)return result;
  const response=next();
  if(protectedProduct(request.url,target))response.headers.set('Cache-Control','private, no-store');
  return response;
}
