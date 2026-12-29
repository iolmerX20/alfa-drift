// npm install --prefix /tmp/drift-tools sharp@0.35.5
// NODE_PATH=/tmp/drift-tools/node_modules node scripts/pack-road-v51.cjs --write
// Re-run check-startup-sizes.cjs --write after changing any source map.
const fs=require('node:fs'),path=require('node:path')
const root=path.join(__dirname,'..','public')
async function build(){
 const write=process.argv.includes('--write')
 for(const name of ['Diffuse','Rough','nor_gl']){
  const src=path.join(root,name+'.jpg')
  for(const [w,quality] of [[512,93],[768,94]]){
   const file=path.join(root,'art',name+'-'+w+'.webp')
   if(write)await require('sharp')(src).resize(w,w).webp({quality,effort:6,smartSubsample:true}).toFile(file)
   const buf=fs.readFileSync(file)
   if(buf.toString('ascii',8,16)!=='WEBPVP8 '||buf.readUInt16LE(26)!==w||buf.readUInt16LE(28)!==w||
      buf.length>=fs.statSync(src).size)throw Error('Incorrect map '+file)
   console.log(name,w,buf.length)
  }
 }
}
build().catch(e=>{console.error(e);process.exitCode=1})
