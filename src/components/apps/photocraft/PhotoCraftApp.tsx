import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,ImagePlus} from 'lucide-react';
import './photocraft.css';

type Renderer='auto'|'webgl'|'cpu';
type PhotoWindow=Window&{neivaPhotoHasUnsaved?:()=>boolean};
const extensions=['psd','psb','pcraft','png','jpg','jpeg','webp','gif','bmp','tif','tiff','ora','svg','heic','heif','tga','ico','qoi','pnm','ppm','pgm','pbm','exr','hdr','fits','fit','fts','pdn','xcf','kra','af','afdesign','afphoto','afpub'];

export function PhotoCraftApp({onBack}:{onBack:()=>void}) {
  const iframe=useRef<HTMLIFrameElement>(null),input=useRef<HTMLInputElement>(null),dialog=useRef<HTMLDialogElement>(null);
  const mounted=useRef(true);
  const [ready,setReady]=useState(false),[error,setError]=useState('');
  const [renderer,setRenderer]=useState<Renderer>('auto'),[pending,setPending]=useState<Renderer|'back'|null>(null),[opening,setOpening]=useState(false);
  useEffect(()=>{
    mounted.current=true;
    const root=document.getElementById('root'),inert=root?.inert,overflow=document.body.style.overflow;
    if(root)root.inert=true;document.body.style.overflow='hidden';
    const receive=(event:MessageEvent)=>{
      if(event.origin!==location.origin||event.source!==iframe.current?.contentWindow)return;
      if(event.data?.type==='photocraft:ready'&&event.data.version==='0.23.1'){setReady(true);setError('');}
      if(event.data?.type==='photocraft:failed'){setReady(false);setError(typeof event.data.error==='string'?event.data.error.slice(0,2000):'Não foi possível iniciar o PhotoCraft.');}
    };
    window.addEventListener('message',receive);
    return()=>{mounted.current=false;window.removeEventListener('message',receive);if(root)root.inert=inert||false;document.body.style.overflow=overflow;};
  },[]);
  useEffect(()=>{if(pending)dialog.current?.showModal();},[pending]);
  const run=(action:Renderer|'back')=>{
    setPending(null);dialog.current?.close();
    if(action==='back'){onBack();return;}
    setReady(false);setError('');setRenderer(action);
  };
  const request=(action:Renderer|'back')=>{
    let unsaved=true;
    try{unsaved=!!(iframe.current?.contentWindow as PhotoWindow|null)?.neivaPhotoHasUnsaved?.();}catch{/* Confirm before leaving when the frame is unavailable. */}
    if(unsaved)setPending(action);else run(action);
  };
  const open=async(file?:File)=>{
    if(!file)return;
    setOpening(true);setError('');
    try{
      if(!ready)throw Error('Aguarde o editor iniciar.');
      if(!file.size||file.size>50*1024*1024)throw Error('Escolha um arquivo com conteúdo e até 50 MB.');
      if(!extensions.includes(file.name.split('.').at(-1)?.toLowerCase()||''))throw Error('Escolha uma imagem ou um projeto compatível, como PSD, PSB, PCraft ou ORA.');
      const frame=iframe.current?.contentWindow,bytes=await file.arrayBuffer();
      if(!mounted.current||!frame||iframe.current?.contentWindow!==frame)return;
      frame.postMessage({type:'photocraft:open',name:file.name,bytes},location.origin,[bytes]);
    }catch(e){if(mounted.current)setError(e instanceof Error?e.message:'Não foi possível abrir o arquivo.');}
    finally{if(mounted.current)setOpening(false);if(input.current)input.current.value='';}
  };
  const url=new URL(`${import.meta.env.BASE_URL}photocraft/0.23.1/index.html`,document.baseURI);
  if(renderer!=='auto')url.searchParams.set(renderer,'');
  return createPortal(<main className="craft-shell photocraft-shell" aria-label="PhotoCraft">
    <header className="craft-hostbar">
      <button type="button" onClick={()=>request('back')}><ArrowLeft size={18}/>Voltar</button>
      <strong>PhotoCraft <small>Editor de imagens · 0.23.1</small></strong>
      <span className="craft-status" role="status">{ready?'Editor pronto':'Carregando editor…'}</span>
      <button type="button" disabled={!ready||opening} onClick={()=>input.current?.click()}><ImagePlus size={18}/>{opening?'Abrindo…':'Abrir imagem'}</button>
      <label className="photo-renderer">Modo gráfico<select aria-label="Modo gráfico" value={renderer} disabled={opening} onChange={e=>request(e.target.value as Renderer)}><option value="auto">Automático</option><option value="webgl">Compatibilidade WebGL</option><option value="cpu">CPU</option></select></label>
      <input ref={input} type="file" hidden accept={extensions.map(extension=>'.'+extension).join(',')} onChange={e=>void open(e.target.files?.[0])}/>
    </header>
    <div className="photo-save-note">Crie pelo menu Arquivo. Use Salvar ou Exportar para baixar seu trabalho. Esta versão não salva imagens automaticamente no navegador.</div>
    {error&&<div className="craft-message craft-error" role="alert">{error}</div>}
    <div className="craft-editor">
      {!ready&&!error&&<div className="craft-loading" role="status">Preparando PhotoCraft… O editor só é baixado quando você o abre.</div>}
      <iframe key={renderer} ref={iframe} title="Editor PhotoCraft" src={url.href} allow="clipboard-read; clipboard-write; fullscreen" allowFullScreen/>
    </div>
    <dialog ref={dialog} className="photo-exit-dialog" onCancel={()=>setPending(null)} onClose={()=>setPending(null)} aria-labelledby="photo-exit-title">
      <h2 id="photo-exit-title">Salve seu trabalho antes de continuar</h2>
      <p>O PhotoCraft identifica alterações sem confirmação de salvamento. Baixe sua imagem ou projeto pelo menu Arquivo antes de sair ou trocar o modo gráfico.</p>
      <div><button type="button" autoFocus onClick={()=>{dialog.current?.close();setPending(null);}}>Continuar editando</button><button type="button" onClick={()=>pending&&run(pending)}>Continuar sem salvar</button></div>
    </dialog>
  </main>,document.body);
}
