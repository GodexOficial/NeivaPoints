const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.env.PHOTO_TEST_URL||'http://127.0.0.1:4187';
const eventually=async(action,timeout=60000)=>{const end=Date.now()+timeout;while(Date.now()<end){try{if(await action())return;}catch{}await new Promise(r=>setTimeout(r,150));}throw Error('PhotoCraft test timed out');};
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true}),checks=[];try{
 const check=(name,ok)=>{assert.ok(ok,name);checks.push(name);console.log('PASS',name);};
 const page=await browser.newPage({viewport:{width:1600,height:1000},locale:'en-US'}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>requests.push(r.url()));await page.route('https://**/*',r=>r.abort());
 await page.goto(base+'/tests/photocraft-regression.html?full');await page.getByRole('link',{name:'Atalho 32',exact:true}).waitFor();
 check('Adding PhotoCraft preserves all 33 existing shortcuts',await page.locator('.app-grid-slot').count()===37&&await page.getByRole('button',{name:'PhotoCraft Padrão',exact:true}).count()===1);
 check('The editor is not downloaded before its shortcut opens',!requests.some(url=>url.includes('photocraft-engine.wasm.br')));
 await page.getByRole('button',{name:'PhotoCraft Padrão',exact:true}).click();await eventually(()=>page.evaluate(()=>document.querySelector('iframe')?.contentWindow?.neivaPhotoReady===true));
 check('Compressed official PhotoCraft opens inside the system',await page.getByRole('main',{name:'PhotoCraft',exact:true}).count()===1);
 check('Portuguese native menus work in an English browser',await page.evaluate(()=>JSON.parse(document.querySelector('iframe').contentWindow.localStorage.getItem('photocraft.preferences')).interface.language)==='pt-br');
 check('Duplicate top toolbar and Open image button are removed',await page.locator('.craft-hostbar').count()===0&&await page.getByRole('button',{name:'Abrir imagem',exact:true}).count()===0);
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=320;c.height=240;const x=c.getContext('2d');x.fillStyle='#ef253a';x.fillRect(0,0,320,240);x.fillStyle='#20cf60';x.fillRect(0,0,80,240);return c.toDataURL().split(',')[1];});
 const pixels=async()=>{const png=await page.screenshot();return await page.evaluate(async data=>{const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');x.drawImage(img,0,0);const raw=x.getImageData(0,0,c.width,c.height).data;let left=c.width,right=0,top=c.height,bottom=0,count=0;for(let y=180;y<c.height-50;y++)for(let px=100;px<c.width-350;px++){const i=(y*c.width+px)*4;if(raw[i]>200&&raw[i+1]<80&&raw[i+2]>25&&raw[i+2]<110){count++;left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,y);bottom=Math.max(bottom,y);}}return{count,left,right,top,bottom};},png.toString('base64'));};
 const canvas=page.frameLocator('iframe').locator('canvas');
 const choosing=page.waitForEvent('filechooser');await canvas.press('Control+o');const chooser=await choosing;await chooser.setFiles({name:'Teste Photo.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await eventually(async()=>(await pixels()).count>30000);const image=await pixels();
 check('Native Open imports an actual image without a duplicate host button',image.count>30000);
 await canvas.press('b');
 const x=Math.round((image.left+image.right)/2),y=Math.round((image.top+image.bottom)/2);
 await page.mouse.move(x-25,y);await page.mouse.down();await page.mouse.move(x+25,y,{steps:12});await page.mouse.up();await page.mouse.move(1500,30);
 await eventually(()=>page.evaluate(()=>document.querySelector('iframe').contentWindow.neivaPhotoHasUnsaved()));
 const painted=await pixels();check('Painting changes the image pixels',painted.count<image.count-20);
 await canvas.press('Control+z');await eventually(async()=>(await pixels()).count>painted.count+20);check('Native undo restores the painting',true);
 await canvas.press('Control+Shift+z');await eventually(async()=>(await pixels()).count<image.count-20);check('Native redo restores the stroke',true);
 await page.getByRole('button',{name:'Voltar',exact:true}).click();await page.getByRole('dialog',{name:'Salve seu trabalho antes de continuar'}).waitFor();check('Returning protects unsaved work',true);await page.getByRole('button',{name:'Continuar editando',exact:true}).click();check('Cancelling exit keeps the running editor',await page.locator('iframe').count()===1);
 const download=page.waitForEvent('download',{timeout:15000});await canvas.press('Control+s');const file=await download,buffer=fs.readFileSync(await file.path());
 check('Native Save downloads a real PSD',file.suggestedFilename().endsWith('.psd')&&buffer.subarray(0,4).toString()==='8BPS'&&buffer.readUInt32BE(14)===240&&buffer.readUInt32BE(18)===320);
 await page.screenshot({path:'output/playwright/photocraft-integrated.png'});
 // Native Save for Web dialog, verified visually at this fixed desktop viewport.
 await canvas.press('Control+Alt+Shift+s');await page.waitForTimeout(700);await page.screenshot({path:'output/playwright/photocraft-export-dialog.png'});
 const exported=page.waitForEvent('download',{timeout:15000});await page.mouse.click(1144,909);const jpeg=await exported,jpegBytes=fs.readFileSync(await jpeg.path());
 check('Native export downloads a real JPEG image',/\.jpe?g$/i.test(jpeg.suggestedFilename())&&jpegBytes[0]===0xff&&jpegBytes[1]===0xd8&&jpegBytes[2]===0xff);await canvas.press('Escape');
 for(const [width,height] of [[1600,1000],[1280,720],[1024,600],[800,600],[390,844]]){
   await page.setViewportSize({width,height});
   const frame=await page.locator('iframe').boundingBox(),bar=await page.locator('.photo-controls').boundingBox(),back=await page.getByRole('button',{name:'Voltar',exact:true}).boundingBox();
   check(`Editor starts at the top and bottom controls remain visible at ${width}x${height}`,frame.y===0&&bar.height<=40&&frame.y+frame.height<=bar.y+1&&back.x>=0&&back.y+back.height<=height);
   await page.locator('.photo-options summary').click();const panel=await page.locator('.photo-options-panel').boundingBox();
   check(`Graphics settings stay inside the viewport at ${width}x${height}`,panel.x>=0&&panel.y>=0&&panel.x+panel.width<=width&&panel.y+panel.height<=height);
   await page.locator('.photo-options summary').click();
 }
 await page.setViewportSize({width:1600,height:1000});
 await page.evaluate(()=>window.postMessage({type:'photocraft:failed',error:'forged'},location.origin));check('Messages from other windows are ignored',!await page.getByText('forged',{exact:true}).count());
 await page.getByRole('button',{name:'Voltar',exact:true}).click();await page.getByRole('button',{name:'Continuar sem salvar',exact:true}).click();await page.getByRole('button',{name:'PhotoCraft Padrão',exact:true}).waitFor();check('Exit restores the application grid and body scrolling',await page.evaluate(()=>!document.getElementById('root').inert&&document.body.style.overflow!=='hidden'));
 check('No unhandled browser errors',errors.length===0);
 await page.close();
 // A host that serves .br as raw bytes still works when DecompressionStream lacks Brotli.
 const fallback=await browser.newPage({viewport:{width:1280,height:800},locale:'en-US'});
 await fallback.addInitScript(()=>{const Native=window.DecompressionStream;window.DecompressionStream=class extends Native{constructor(format){if(format==='brotli')throw new TypeError('Unsupported format');super(format);}};});
 const engine=fs.readFileSync(path.resolve('public/photocraft/0.23.1/app/photocraft-engine.wasm.br'));
 await fallback.route('**/photocraft-engine.wasm.br',r=>r.fulfill({body:engine,contentType:'application/octet-stream'}));
 await fallback.goto(base+'/photocraft/0.23.1/index.html?webgl');await eventually(()=>fallback.evaluate(()=>window.neivaPhotoReady===true));check('Local Brotli fallback boots the native editor',await fallback.evaluate(()=>window.neivaPhotoDecoder==='wasm'));await fallback.close();
 const broken=await browser.newPage();await broken.route('**/photocraft-engine.wasm.br',r=>r.fulfill({status:503,body:'Unavailable'}));await broken.goto(base+'/tests/photocraft-regression.html');await broken.getByRole('button',{name:'PhotoCraft Padrão',exact:true}).click();await broken.getByRole('alert').waitFor();check('Download failures show a usable error and preserve Back',await broken.getByRole('button',{name:'Voltar',exact:true}).isVisible());await broken.getByRole('button',{name:'Voltar',exact:true}).click();await broken.getByRole('button',{name:'PhotoCraft Padrão',exact:true}).waitFor();await broken.close();
 const corrupt=await browser.newPage();await corrupt.route('**/photocraft-engine.wasm.br',r=>r.fulfill({contentType:'application/octet-stream',body:require('node:zlib').brotliCompressSync(Buffer.from('not the official engine'))}));await corrupt.goto(base+'/tests/photocraft-regression.html');await corrupt.getByRole('button',{name:'PhotoCraft Padrão',exact:true}).click();await corrupt.getByRole('alert').waitFor();check('Engine integrity failures stop loading before compilation',(await corrupt.getByRole('alert').textContent()).includes('incompleto ou foi alterado'));await corrupt.close();
 fs.writeFileSync('output/playwright/photocraft-regression-result.json',JSON.stringify({passed:true,checks},null,2));console.log('PASS',checks.length,'checks');
}finally{await browser.close();}})().catch(error=>{console.error(error);process.exitCode=1;});
