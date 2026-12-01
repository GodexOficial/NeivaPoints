import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,Settings2} from 'lucide-react';
import './photocraft.css';

type Renderer='auto'|'webgl'|'cpu';
type PhotoWindow=Window&{neivaPhotoHasUnsaved?:()=>boolean};


export function PhotoCraftApp({onBack}:{onBack:()=>void}) {
  const iframe=useRef<HTMLIFrameElement>(null),dialog=useRef<HTMLDialogElement>(null);
  const [ready,setReady]=useState(false),[error,setError]=useState('');
  const [renderer,setRenderer]=useState<Renderer>('auto'),[pending,setPending]=useState<Renderer|'back'|null>(null);
  useEffect(()=>{
    const root=document.getElementById('root'),inert=root?.inert,overflow=document.body.style.overflow;
    if(root)root.inert=true;document.body.style.overflow='hidden';
    const receive=(event:MessageEvent)=>{
      if(event.origin!==location.origin||event.source!==iframe.current?.contentWindow)return;
      if(event.data?.type==='photocraft:ready'&&event.data.version==='0.23.1'){setReady(true);setError('');}
      if(event.data?.type==='photocraft:failed'){setReady(false);setError(typeof event.data.error==='string'?event.data.error.slice(0,2000):'Não foi possível iniciar o PhotoCraft.');}
    };
    window.addEventListener('message',receive);
    return()=>{window.removeEventListener('message',receive);if(root)root.inert=inert||false;document.body.style.overflow=overflow;};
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
  const url=new URL(`${import.meta.env.BASE_URL}photocraft/0.23.1/index.html`,document.baseURI);
  if(renderer!=='auto')url.searchParams.set(renderer,'');
  return createPortal(<main className="craft-shell photocraft-shell" aria-label="PhotoCraft">
    {error&&<div className="craft-message craft-error" role="alert">{error}</div>}
    <div className="craft-editor">
      {!ready&&!error&&<div className="craft-loading" role="status">Preparando PhotoCraft… O editor só é baixado quando você o abre.</div>}
      <iframe key={renderer} ref={iframe} title="Editor PhotoCraft" src={url.href} allow="clipboard-read; clipboard-write; fullscreen" allowFullScreen/>
    </div>
    <footer className="photo-controls" aria-label="Controles do PhotoCraft">
      <button type="button" className="photo-back" onClick={()=>request('back')} title="Voltar aos aplicativos"><ArrowLeft size={16}/>Voltar</button>
      <span className="photo-status" role="status">{ready?'PhotoCraft':'Carregando editor…'}</span>
      <details className="photo-options">
        <summary title="Modo gráfico e informações"><Settings2 size={16}/><span>Modo gráfico</span></summary>
        <div className="photo-options-panel">
          <label className="photo-renderer">Modo gráfico<select aria-label="Modo gráfico" value={renderer} onChange={e=>request(e.target.value as Renderer)}><option value="auto">Automático</option><option value="webgl">Compatibilidade WebGL</option><option value="cpu">CPU</option></select></label>
          <p>Use Salvar ou Exportar no menu Arquivo para baixar seu trabalho. As imagens não são salvas automaticamente no navegador.</p>
        </div>
      </details>
    </footer>
    <dialog ref={dialog} className="photo-exit-dialog" onCancel={()=>setPending(null)} onClose={()=>setPending(null)} aria-labelledby="photo-exit-title">
      <h2 id="photo-exit-title">Salve seu trabalho antes de continuar</h2>
      <p>O PhotoCraft identifica alterações sem confirmação de salvamento. Baixe sua imagem ou projeto pelo menu Arquivo antes de sair ou trocar o modo gráfico.</p>
      <div><button type="button" autoFocus onClick={()=>{dialog.current?.close();setPending(null);}}>Continuar editando</button><button type="button" onClick={()=>pending&&run(pending)}>Continuar sem salvar</button></div>
    </dialog>
  </main>,document.body);
}
