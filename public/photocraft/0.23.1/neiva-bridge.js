// A small same-origin adapter for files dropped outside the native document canvas.
// Native editing, Save and Export remain entirely within the official PhotoCraft engine.
const notify = data => { if (parent !== window) parent.postMessage(data, location.origin); };
window.neivaPhotoHasUnsaved = () => {
  const event = new Event('beforeunload', {cancelable:true});
  window.dispatchEvent(event);
  return event.defaultPrevented;
};
window.addEventListener('message', event => {
  if (event.source !== parent || event.origin !== location.origin || !window.neivaPhotoReady) return;
  const packet = event.data;
  if (!packet || packet.type !== 'photocraft:open' || typeof packet.name !== 'string' || !(packet.bytes instanceof ArrayBuffer) || !packet.bytes.byteLength || packet.bytes.byteLength > 50 * 1024 * 1024) return;
  const canvas = document.getElementById('photocraft_canvas');
  if (!canvas) return;
  const files = new DataTransfer();
  files.items.add(new File([packet.bytes], packet.name.split(/[\\/]/).at(-1), {type:'application/octet-stream'}));
  // On the document area a drop becomes a layer; on the menu corner it opens a new file.
  for (const type of ['dragover','drop']) canvas.dispatchEvent(new DragEvent(type, {bubbles:true,cancelable:true,dataTransfer:files,clientX:2,clientY:2}));
  canvas.focus({preventScroll:true});
});
const watch = () => {
  const stopped = document.getElementById('photocraft_stopped');
  let reported = false;
  const observer = new MutationObserver(() => {
    if (stopped && !stopped.hidden && !reported) { reported = true; notify({type:'photocraft:failed',error:stopped.textContent.trim()}); }
    if (!document.getElementById('photocraft_loading') && !window.neivaPhotoReady) {
      window.neivaPhotoReady = true;
      notify({type:'photocraft:ready',version:'0.23.1'});
    }
  });
  observer.observe(document.body, {childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',watch,{once:true}); else watch();
