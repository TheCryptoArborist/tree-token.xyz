import { getDeployStore } from '@netlify/blobs';

const URL_CMC = 'https://pro-api.coinmarketcap.com/v3/fear-and-greed/latest';
const TTL = 900_000;
const KEY = 'latest';
const labels = new Set(['extreme fear','fear','neutral','greed','extreme greed']);

function valid(row, now) {
  return row && Number.isInteger(row.value) && row.value >= 0 && row.value <= 100 &&
    typeof row.value_classification === 'string' && labels.has(row.value_classification.trim().toLowerCase()) &&
    typeof row.update_time === 'string' && Number.isFinite(Date.parse(row.update_time)) &&
    Date.parse(row.update_time) <= now + 60_000;
}
function reply(status, payload, ttl = 0, retry = 0) {
  const headers = {'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
    'Netlify-CDN-Cache-Control':ttl > 0 ? 'public, durable, s-maxage=' + ttl : 'no-store'};
  if (retry) headers['Retry-After'] = String(retry);
  return Response.json(payload, {status, headers});
}
function success(row, seconds, delayed = false) {
  return reply(200, {data:row,status:{error_code:0},delayed},seconds);
}
function unavailable(status = 503, retry = 60) {
  return reply(status,{status:{error_code:1,error_message:'CoinMarketCap reading unavailable'}},0,retry);
}
function cachedOrUnavailable(record, now, status = 503, retry = 60) {
  return valid(record?.row,now) ? success(record.row,0,true) : unavailable(status,retry);
}
export function createHandler({openStore = () => getDeployStore('cmc-sentiment-v1'), readKey = () => process.env.CMC_PRO_API_KEY, request = fetch, clock = Date.now} = {}) {
  return async function handler(req) {
    if (req.method !== 'GET') return reply(405,{status:{error_code:1}});
    if (new URL(req.url).search) return reply(400,{status:{error_code:1}});
    if (!readKey()) return unavailable();
    try {
      const store = openStore();
      const entry = await store.getWithMetadata(KEY,{type:'json',consistency:'strong'});
      const now = clock();
      const old = entry?.data;
      if (valid(old?.row,now) && Number.isFinite(old.fetchedAt) && now-old.fetchedAt < TTL && now>=old.fetchedAt) {
        return success(old.row,Math.max(1,Math.floor((TTL-(now-old.fetchedAt))/1000)));
      }
      if (Number.isFinite(old?.nextAttempt) && old.nextAttempt>now) {
        return cachedOrUnavailable(old,now,old.rateLimited ? 429 : 503,Math.ceil((old.nextAttempt-now)/1000));
      }
      // Claim this refresh with a conditional cache write. Concurrent losers never call CMC.
      const claim = await store.setJSON(KEY,{...old,nextAttempt:now+60_000,rateLimited:false},
        entry ? {onlyIfMatch:entry.etag} : {onlyIfNew:true});
      if (!claim.modified || !claim.etag) {
        const latest = await store.get(KEY,{type:'json',consistency:'strong'});
        return cachedOrUnavailable(latest,clock(),503,60);
      }
      let result;
      try {
        const upstream = await request(URL_CMC,{headers:{'X-CMC_PRO_API_KEY':readKey(),'Accept':'application/json'},signal:AbortSignal.timeout(10_000),redirect:'error'});
        const body = await upstream.json().catch(()=>null);
        if (upstream.status===429) {
          const header = upstream.headers.get('Retry-After');
          const seconds = header && /^\d+$/.test(header) ? Number(header) : 60;
          const wait = Number.isFinite(seconds) ? Math.max(60,seconds) : 60;
          result = {...old,nextAttempt:clock()+wait*1000,rateLimited:true};
        } else if (upstream.ok && (body?.status?.error_code===0 || body?.status?.error_code==='0') && valid(body.data,clock())) {
          const {value,value_classification,update_time}=body.data;
          const fetchedAt=clock();
          result={row:{value,value_classification,update_time},fetchedAt,nextAttempt:fetchedAt+TTL,rateLimited:false};
        } else {
          result={...old,nextAttempt:clock()+TTL,rateLimited:false};
        }
      } catch {
        result={...old,nextAttempt:clock()+TTL,rateLimited:false};
      }
      const saved=await store.setJSON(KEY,result,{onlyIfMatch:claim.etag});
      if(!saved.modified) return cachedOrUnavailable(await store.get(KEY,{type:'json',consistency:'strong'}),clock());
      const end=clock();
      if(valid(result.row,end) && Number.isFinite(result.fetchedAt) && end-result.fetchedAt<TTL && end>=result.fetchedAt) {
        return success(result.row,Math.max(1,Math.floor((TTL-(end-result.fetchedAt))/1000)));
      }
      return cachedOrUnavailable(result,end,result.rateLimited?429:503,Math.max(60,Math.ceil((result.nextAttempt-end)/1000)));
    } catch {
      // Fail closed: cache faults must not turn public traffic into uncached API calls.
      return unavailable();
    }
  };
}
export default createHandler();
