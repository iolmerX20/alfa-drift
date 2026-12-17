// Build the compact mesh streams directly from the shipping .bin files.
// Keep the JSON header, then separate the low and high bytes of signed deltas
// for each position/normal component and the triangle indices. No requantising.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const base=path.join(__dirname,'..','public')
function pack(name){
 const raw=fs.readFileSync(path.join(base,name+'.bin'))
 const size=raw.readUInt32LE(0),parts=JSON.parse(raw.toString('utf8',4,4+size))
 let at=4+size+(size&1)
 const out=Buffer.from(raw)
 function encode(count,stride){
  for(let col=0;col<stride;col++){
   let last=0,start=at+col*count*2
   for(let i=0;i<count;i++){
    const v=raw.readInt16LE(at+2*(i*stride+col))
    const d=(v-last)<<16>>16,code=(d<<1)^(d>>15)
    out[start+i]=code&255;out[start+count+i]=code>>8
    last=v
   }
  }
  at+=count*stride*2
 }
 for(const [,,,vertices,indices] of parts){encode(vertices,6);encode(indices,1)}
 if(at!==raw.length)throw Error('Unexpected mesh layout')
 const packed=zlib.gzipSync(out,{level:9})
 fs.writeFileSync(path.join(base,name+'.pack'),packed)
 console.log(name,raw.length,'->',packed.length)
}
pack('italia')
pack('antons')
pack('concept')
