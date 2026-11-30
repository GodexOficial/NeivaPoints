const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),folder=path.join(root,'public/photocraft/0.23.1'),manifestPath=path.join(root,'public/photocraft/manifest.json');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function files(dir,prefix=''){return Object.fromEntries(fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?Object.entries(files(path.join(dir,e.name),prefix+e.name+'/')):[[prefix+e.name,hash(fs.readFileSync(path.join(dir,e.name)))]]));}
const manifest=fs.existsSync(manifestPath)?JSON.parse(fs.readFileSync(manifestPath)):{name:'PhotoCraft',version:'0.23.1',source:'https://github.com/storytold/photocraft',release:'https://github.com/storytold/photocraft/releases/tag/v0.23.1',archiveSha256:'3a498eb517bca6cec89f9c6b1fc6448269a05428c8a3a4637c16817da157f03c',originalFiles:files(folder)};
const app=path.join(folder,'app'),target=path.join(app,'photocraft-engine.wasm.br');
const parts=fs.readdirSync(app).filter(name=>/\.part-[a-z]+$/.test(name)).sort();
const raw=parts.length?zlib.gunzipSync(Buffer.concat(parts.map(name=>{const bytes=fs.readFileSync(path.join(app,name));if(manifest.originalFiles['app/'+name]!==hash(bytes))throw Error('Official PhotoCraft part hash mismatch');return bytes;}))):zlib.brotliDecompressSync(fs.readFileSync(target));
const expected=manifest.originalWasmSha256||hash(raw);
if(hash(raw)!==expected)throw Error('Official PhotoCraft engine hash mismatch');
const cached=path.join(root,'output/size-audit/photocraft/engine.br');
const packed=fs.existsSync(cached)?fs.readFileSync(cached):zlib.brotliCompressSync(raw,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:9}});
if(hash(zlib.brotliDecompressSync(packed))!==expected)throw Error('PhotoCraft compression verification failed');
fs.writeFileSync(target,packed);
let html=fs.readFileSync(path.join(folder,'index.html'),'utf8');
html=html.replace(/<script type="module">[\s\S]*?<\/script>/,`<script type="module">\nimport './neiva-bridge.js';\nimport './neiva-locale.js';\nimport init from './app/photocraft-web.js';\nimport {loadPhotoEngine} from './neiva-loader.js';\nawait loadPhotoEngine(init, '${expected}');\n</script>`)
 .replace(/<link rel="(?:modulepreload|preload)"[^>]+>/g,'').replace('<html lang="en">','<html lang="pt-BR">').replace('Loading PhotoCraft&hellip;','Carregando PhotoCraft&hellip;');
fs.writeFileSync(path.join(folder,'index.html'),html);
const glue=path.join(app,'photocraft-web.js');
// Change ES import URLs only. Wasm import-module keys must keep their original names.
fs.writeFileSync(glue,fs.readFileSync(glue,'utf8').split('\n').map(line=>/^import\b/.test(line)?line.replaceAll("'./snippets/","'../snippets/").replaceAll('"./snippets/','"../snippets/'):line.replaceAll('../snippets/','./snippets/')).join('\n'));
for(const name of [...parts.map(n=>'app/'+n),'app/parts.txt',...fs.readdirSync(folder).filter(n=>/^photocraft-web-boot-.*\.(?:js|wasm)$/.test(n))]){const file=path.resolve(folder,name);if(!file.startsWith(folder+path.sep))throw Error('Unsafe package path');if(fs.existsSync(file))fs.unlinkSync(file);}
manifest.originalWasmSha256=expected;manifest.engineBytes=raw.length;manifest.compressedBytes=packed.length;manifest.upstreamModified=true;
manifest.modifications=['2026-11-30: Brotli level 9 loader with local decoder fallback; original engine bytes unchanged.','2026-11-30: correct upstream app JS snippet imports to ../snippets; same-origin file-drop adapter and Portuguese preferences.'];
manifest.files=files(folder);fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({engineBytes:raw.length,compressedBytes:packed.length,originalWasmSha256:expected}));
