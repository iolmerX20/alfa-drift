const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync('public/game.js','utf8')
const loader=source.slice(source.indexOf('function restoreMesh('),source.indexOf('let initialData='))
async function check(car,mode,expected){
 const requested=[]
 async function resource(path){
  const file=path.split('?')[0];requested.push(file)
  const corrupt=mode==='broken'&&file.endsWith('.pack')
  return new Response(corrupt?'incomplete':fs.readFileSync('public/'+file))
 }
 const modelData=vm.runInNewContext(loader+'\nmodelData',{
  performance,Blob,AbortController,setTimeout,clearTimeout,TextDecoder,Response,DecompressionStream:mode==='legacy'?undefined:DecompressionStream,fetch:resource
 })
 const decoded=await modelData(car,'high')
 const raw=fs.readFileSync('public/'+car+'.bin')
 assert.ok(Buffer.from(decoded).equals(raw),car+' must keep all vertices, normals and indices')
 assert.deepEqual(requested,expected)
}
async function run(){
 await check('italia','normal',['./italia.pack'])
 await check('italia','broken',['./italia.pack','./italia.bin'])
 await check('italia','legacy',['./italia.bin'])
 await check('antons','normal',['./antons.pack'])
 await check('antons','broken',['./antons.pack','./antons.bin'])
 await check('antons','legacy',['./antons.bin'])
 await check('concept','normal',['./concept.bin'])
 console.log('PASS byte-exact meshes, fallback after a damaged download and legacy browser support')
}
run().catch(err=>{console.error(err);process.exitCode=1})
