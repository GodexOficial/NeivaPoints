// NeivaPoints hosting adaptation. The decompressed official engine is SHA-256 checked.
export async function loadPhotoEngine(init, expectedHash) {
  try {
    const response = await fetch(new URL('./app/photocraft-engine.wasm.br', import.meta.url));
    if (!response.ok) throw new Error('Não foi possível baixar o PhotoCraft. Tente novamente.');
    let bytes;
    if (/\bbr\b/i.test(response.headers.get('Content-Encoding') || '')) {
      window.neivaPhotoDecoder = 'http';
      bytes = new Uint8Array(await response.arrayBuffer());
    } else {
      let native;
      try { if (!new URLSearchParams(location.search).has('brotli-wasm')) native = new DecompressionStream('brotli'); } catch { /* Older browsers use the local decoder below. */ }
      if (native) { window.neivaPhotoDecoder = 'native'; bytes = new Uint8Array(await new Response(response.body.pipeThrough(native)).arrayBuffer()); }
      else {
        const decoder = await import('../brotli/brotli_dec_wasm.js');
        await decoder.default();
        window.neivaPhotoDecoder = 'wasm';
        bytes = decoder.decompress(new Uint8Array(await response.arrayBuffer()));
      }
    }
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('');
    if (hash !== expectedHash) throw new Error('O arquivo do PhotoCraft está incompleto ou foi alterado. Atualize a página.');
    await init({module_or_path: bytes});
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Não foi possível iniciar o PhotoCraft.';
    const show = () => { const label = document.getElementById('photocraft_loading'); if (label) label.textContent = message; };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show, {once:true}); else show();
    if (parent !== window) parent.postMessage({type:'photocraft:failed',error:message},location.origin);
    throw error;
  }
}
