// small reader for .mmdb files
import fs from 'fs';
export function open(f){
 const b=fs.readFileSync(f), mk=Buffer.from([0xab,0xcd,0xef,...Buffer.from('MaxMind.com')]), m=b.lastIndexOf(mk)+mk.length;
 function dec(o,base){ let c=b[o++], t=c>>5; 
  if(t===1){const s=(c>>3)&3,v=c&7;let p; if(s===0){p=(v<<8)|b[o];o+=1}else if(s===1){p=((v<<16)|(b[o]<<8)|b[o+1])+2048;o+=2}else if(s===2){p=((v<<24)|(b[o]<<16)|(b[o+1]<<8)|b[o+2])+526336;o+=3}else{p=b.readUInt32BE(o);o+=4} return [dec(base+p,base)[0],o]}
  if(t===0)t=7+b[o++]; let n=c&31; if(n===29)n=29+b[o++];else if(n===30){n=285+b.readUInt16BE(o);o+=2}else if(n===31){n=65821+b.readUIntBE(o,3);o+=3}
  if(t===2){return[b.toString('utf8',o,o+n),o+n]} if(t===3)return[b.readDoubleBE(o),o+8]; if(t===15)return[b.readFloatBE(o),o+4]; if(t===14)return[!!n,o];
  if(t===7){const r={};for(let i=0;i<n;i++){let k,v;[k,o]=dec(o,base);[v,o]=dec(o,base);r[k]=v}return[r,o]}
  if(t===11){const r=[];for(let i=0;i<n;i++){let v;[v,o]=dec(o,base);r.push(v)}return[r,o]}
  if(t===4)return[b.subarray(o,o+n),o+n]; let v=0;for(let i=0;i<n;i++)v=v*256+b[o+i];return[v,o+n]}
 const meta=dec(m,m)[0], N=meta.node_count, R=meta.record_size, S=R/4, base=N*S+16;
 const kid=(n,s)=>{const o=n*S; if(R===24)return b.readUIntBE(o+s*3,3); if(R===32)return b.readUInt32BE(o+s*4); return s?((b[o+3]&15)<<24)|b.readUIntBE(o+4,3):((b[o+3]>>4)<<24)|b.readUIntBE(o,3)};
 return {meta,N,kid,rec:x=>dec(base+x-N-16,base)[0]};
}
