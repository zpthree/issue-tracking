<script lang="ts">
 import {onMount,onDestroy} from 'svelte';
 import type {PDFDocumentProxy,PDFPageProxy} from 'pdfjs-dist/legacy/build/pdf.mjs';
 export let doc:PDFDocumentProxy;
 export let number:number;
 export let zoom:number;
 export let placing=false;
 export let ready:(number:number,canvas:HTMLCanvasElement|null)=>void;
 export let visible:(number:number,ratio:number)=>void;
 export let place:(event:MouseEvent,number:number)=>void;
 export let failed:(message:string)=>void;
 let sheet:HTMLDivElement,canvas:HTMLCanvasElement,page:PDFPageProxy|undefined;
 let width=600,height=800,near=false,rendered=false,task:any,version=0,destroyed=false;
 $: if(page&&near&&zoom)void render(zoom);
 async function render(scale:number){
  const current=++version;const previous=task;previous?.cancel();ready(number,null);rendered=false;
  try{
   if(previous)await previous.promise.catch(()=>{});
   if(current!==version||destroyed||!page)return;
   const viewport=page.getViewport({scale});const ratio=Math.min(window.devicePixelRatio||1,2,3000/Math.max(viewport.width,viewport.height));
   canvas.width=Math.round(viewport.width*ratio);canvas.height=Math.round(viewport.height*ratio);
   task=page.render({canvas,canvasContext:canvas.getContext('2d')!,viewport,transform:[ratio,0,0,ratio,0,0]});await task.promise;
   if(current===version&&!destroyed){rendered=true;ready(number,canvas);}
  }catch(cause){if(current===version&&!destroyed&&(cause as Error).name!=='RenderingCancelledException')failed((cause as Error).message);}
 }
 onMount(()=>{
  void doc.getPage(number).then(value=>{if(!destroyed){page=value;const viewport=page.getViewport({scale:1});width=viewport.width;height=viewport.height;}}).catch(cause=>failed(cause.message));
  const observer=new IntersectionObserver(entries=>{near=entries[0].isIntersecting;},{root:sheet.closest('.workspace'),rootMargin:'800px'});observer.observe(sheet);
  const tracker=new IntersectionObserver(entries=>visible(number,entries[0].intersectionRatio),{root:sheet.closest('.workspace'),threshold:[0,.1,.25,.5,.75,1]});tracker.observe(sheet);
  return()=>{observer.disconnect();tracker.disconnect();};
 });
 onDestroy(()=>{destroyed=true;version++;task?.cancel();ready(number,null);});
</script>
<!-- svelte-ignore a11y_no_static_element_interactions a11y_click_events_have_key_events -->
<div bind:this={sheet} class="sheet" class:placing id={'pdf-page-'+number} style:width={width*zoom+'px'} style:height={height*zoom+'px'} onclick={event=>{if(rendered)place(event,number);}}>
 <canvas bind:this={canvas} aria-label={'PDF page '+number}></canvas>
 {#if !rendered}<span class="loading">Loading page {number}…</span>{/if}
 <slot/>
</div>
<style>
 .sheet{position:relative;margin:0 auto 24px;background:white;box-shadow:0 3px 18px #0003;flex-shrink:0}.placing{cursor:crosshair}canvas{width:100%;height:100%;display:block}.loading{position:absolute;top:20px;left:20px;color:#555}
</style>
