// Builds the private city list for the like counter (Supabase storage bucket "geo") from the free DB-IP Lite files.
// 1. get dbip-city-lite-YYYY-MM.mmdb and dbip-asn-lite-YYYY-MM.mmdb from https://db-ip.com/db/lite.php (CC BY 4.0, credit on /privacy/)
// 2. node tools/geo/build.mjs <folder with both> <output folder> <YYYY-MM>    3. upload all files to the bucket "geo"
import fs from 'fs'; import {open} from './mm.mjs';
const [,,D,O,M="2026-12"]=process.argv, C=open(`${D}/dbip-city-lite-${M}.mmdb`), A=open(`${D}/dbip-asn-lite-${M}.mmdb`);
// networks of cloud, hosting, VPN and relay companies: shown as "Unknown (VPN/proxy)", never as a place
const HOST=/amazon|\baws\b|google (cloud|llc)|microsoft|azure|cloudflare|akamai|\bapple\b|icloud|private relay|fastly|digitalocean|hetzner|\bovh\b|linode|oracle|alibaba|tencent|vultr|choopa|constant company|leaseweb|m247|datacamp|cdn77|contabo|scaleway|hostinger|hostwinds|namecheap|godaddy|rackspace|ionos|strato (ag|gmbh)|host europe|netcup|clouvider|packethub|mullvad|nordvpn|proton ag|tzulo|quadranet|psychz|colocrossing|hosting|\bvpn\b|\bvps\b|data ?cent(er|re)s?\b|\bservers?\b|\bcloud\b/i;
const asn=new Map(), city=new Map(), places=new Map(); let txt=[], off=0, orgs=new Map();
const place=s=>{let i=places.get(s);if(i===undefined){i=off;places.set(s,i);const l=s+'\n';txt.push(l);off+=Buffer.byteLength(l)}return i};
place('\t\t'); const PROXY=place('!\t\t');                    // 0 = unknown, PROXY = hosting network
const isHost=x=>{if(x<=A.N)return false;let v=asn.get(x);if(v===undefined){const o=String(A.rec(x).autonomous_system_organization||'');v=HOST.test(o);asn.set(x,v);if(v)orgs.set(o,1)}return v};
const cid=x=>{if(x<=C.N)return 0;let v=city.get(x);if(v===undefined){const r=C.rec(x),cc=r.country?.iso_code||'',cn=(r.country?.names?.en||'').trim().replace(/^Undefined$/,'').replace(/^The /,''),ct=(r.city?.names?.en||'').replace(/\s*\([^()]*\)\s*$/,'').trim();v=cn?place(`${cc}\t${cn}\t${ct}`):0;city.set(x,v)}return v};
function build(cr,ar,bits,start0,name,w){let out=Buffer.allocUnsafe(1<<27),n=0,last=-1;const step=w+4;
 const emit=(hi,id)=>{if(id===last)return;last=id;out.writeUIntBE(Number(hi),n,w);out.writeUInt32BE(id,n+w);n+=step};
 const go=(c,a,d,s)=>{const cl=c>=C.N,al=a>=A.N;
  if((cl&&al)||d===bits||(al&&isHost(a))){while(c<C.N&&d===bits)c=C.kid(c,0);emit(s,!al?cid(c):isHost(a)?PROXY:cid(c));return}
  const h=1n<<BigInt(bits-d-1);go(cl?c:C.kid(c,0),al?a:A.kid(a,0),d+1,s);go(cl?c:C.kid(c,1),al?a:A.kid(a,1),d+1,s+h)};
 go(cr,ar,start0.d,start0.s);out=out.subarray(0,n);const P=step*2048*1024; for(let i=0,k=0;i<n;i+=P,k++)fs.writeFileSync(`${O}/${name}-${k}.bin`,out.subarray(i,i+P)); // parts of 1024 blocks (storage allows 50 MB a file)

 const ix=[];for(let i=0;i<n;i+=step*2048)ix.push(out.readUIntBE(i,w));return{n:n/step,ix}}
let c=0,a=0;for(let i=0;i<96;i++){c=C.kid(c,0);a=A.kid(a,0)} const v4=build(c,a,32,{d:0,s:0n},'v4',4);
c=0;a=0;for(const b of [0,0,1]){c=C.kid(c,b);a=A.kid(a,b)} const v6=build(c,a,48,{d:3,s:1n<<45n},'v6',6);
fs.writeFileSync(`${O}/places.txt`,txt.join('')); fs.writeFileSync(`${O}/index.json`,JSON.stringify({source:`DB-IP.com Lite, ${M}, CC BY 4.0`,proxy:PROXY,block:2048,part:1024,v4,v6}));
console.log('v4',v4.n,'v6',v6.n,'places',places.size,'host orgs',orgs.size); console.log([...orgs.keys()].filter((_,i)=>i%150==0).join(' | '));
