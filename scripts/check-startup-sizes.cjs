// The loader registers only files requested by the current profile. Keep the
// byte sizes next to the reader so even a response without Content-Length
// has a denominator. Run with --write after replacing an asset.
const fs=require('node:fs'),path=require('node:path')
const root=path.join(__dirname,'..','public'),target=path.join(root,'loading.js')
const source=fs.readFileSync(target,'utf8')
const sizes={}
for(const dir of ['','fleet','art','art/metro','art/motors']){
 for(const file of fs.readdirSync(path.join(root,dir)).sort()){
  if(!/\.(glb|bin|pack|webp|jpg)(\.gz|\.pack)?(\.part\d+)?$/.test(file))continue
  if(['bay.glb.gz','cedars.webp','midnight.webp','garage-51.webp','estuary.webp','swell.webp','push.webp','osin.jpg'].includes(file))continue
  const key=path.posix.join(dir,file)
  sizes[key]=fs.statSync(path.join(root,key)).size
 }
}
const updated=source.replace(/const startupSizes=\{[^}]*\}/,'const startupSizes='+JSON.stringify(sizes,null,1))
if(!source.includes('const startupSizes={'))throw Error('Missing startup size table')
if(process.argv.includes('--write'))fs.writeFileSync(target,updated)
else if(source!==updated)throw Error('Stale asset sizes. Run node scripts/check-startup-sizes.cjs --write')
console.log(Object.keys(sizes).length,'startup file sizes verified')
