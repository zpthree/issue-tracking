<script lang="ts">
 import {peekPin} from '../../src/lib/peek-pin';
 import ThemeToggle from '../../src/lib/ThemeToggle.svelte';
 import PdfPage from './PdfPage.svelte';
 import MentionText from '../../src/lib/MentionText.svelte';
 import {onMount,onDestroy,afterUpdate,tick} from 'svelte';
 import {getDocument,GlobalWorkerOptions,type PDFDocumentProxy} from 'pdfjs-dist/legacy/build/pdf.mjs';
 import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
 GlobalWorkerOptions.workerSrc=workerUrl;
 let source='',projectName='',reports:Record<string,any>[]=[],doc:PDFDocumentProxy|undefined,showResolved=false;
 let jumpPage:number|undefined=1;
 $: jumpPage=pageNumber;
 let pageNumber=1,zoom=1,loading=true,busy=false,error='',notice='',documentId='';
 let title='',description='',placing=false,draft:{x:number;y:number;pageNumber:number}|null=null,selected:Record<string,any>|null=null,comments:Record<string,any>[]=[],comment='';
 let profileBase='',theme='system',connector='';
 let mentionable:Record<string,any>[]=[];
 $: mentionQuery=/(?:^|\s)@([^\s]*)$/.exec(comment)?.[1];
 $: mentionSuggestions=mentionQuery===undefined?[]:mentionable.filter(person=>[person.username,person.firstName,person.lastName].some(value=>value?.toLowerCase().startsWith(mentionQuery!.toLowerCase()))).slice(0,6);
 let frame=0,peekUntil=0;
 function peek(){peekUntil=performance.now()+300;scheduleConnector();}
 function feedbackNumber(report:Record<string,any>){return report.feedbackNumber??'–';}
 async function changeTheme(value:string){try{await chrome.storage.local.set({theme:value});theme=value;document.documentElement.dataset.theme=value;}catch(cause){error=(cause as Error).message;}}
 function updateConnector(){
  frame=0;if(performance.now()<peekUntil)scheduleConnector();const pin=document.querySelector('.pin.active'),anchor=document.querySelector('.selected-feedback h3'),workspace=document.querySelector('.workspace'),aside=document.querySelector('aside');
  if(!pin||!anchor||!workspace||!aside){connector='';return;}
  const p=pin.getBoundingClientRect(),a=anchor.getBoundingClientRect(),w=workspace.getBoundingClientRect(),side=aside.getBoundingClientRect();
  const x=p.x+p.width/2,y=p.y+p.height/2,endX=a.left,endY=a.y+a.height/2;
  if(x<w.left||x>w.right||y<Math.max(0,w.top)||y>Math.min(innerHeight,w.bottom)||endY<Math.max(0,side.top)||endY>Math.min(innerHeight,side.bottom)){connector='';return;}
  const bend=Math.max(40,Math.abs(endX-x)*.45);connector=`M ${x} ${y} C ${x+bend} ${y}, ${endX-bend} ${endY}, ${endX} ${endY}`;
 }
 function scheduleConnector(){if(!frame)frame=requestAnimationFrame(updateConnector);}
 afterUpdate(scheduleConnector);
 onMount(()=>{
  theme=document.documentElement.dataset.theme||'system';
  const changed=(changes:Record<string,chrome.storage.StorageChange>,area:string)=>{if(area==='local'&&changes.theme)theme=changes.theme.newValue||'system';};
  chrome.storage.onChanged.addListener(changed);
  document.addEventListener('pin-peek',peek);document.addEventListener('scroll',scheduleConnector,true);window.addEventListener('resize',scheduleConnector);
  const observer=new ResizeObserver(scheduleConnector);document.querySelectorAll('main,.workspace,aside').forEach(node=>observer.observe(node));
  return()=>{chrome.storage.onChanged.removeListener(changed);document.removeEventListener('pin-peek',peek);document.removeEventListener('scroll',scheduleConnector,true);window.removeEventListener('resize',scheduleConnector);observer.disconnect();cancelAnimationFrame(frame);};
 });
 let loadTask:any,pendingReport='';
 let canvases:Record<number,HTMLCanvasElement>={};
 const visibility=new Map<number,number>();
 function ready(number:number,canvas:HTMLCanvasElement|null){if(canvas)canvases[number]=canvas;else delete canvases[number];canvases={...canvases};}
 function visible(number:number,ratio:number){visibility.set(number,ratio);const best=[...visibility].sort((a,b)=>b[1]-a[1])[0];if(best?.[1]>0)pageNumber=best[0];}
 $: visibleReports=showResolved?reports:reports.filter(report=>report.status!=='resolved');
 $: resolvedCount=reports.filter(report=>report.status==='resolved').length;
 $: pins=visibleReports.filter(report=>report.pdfPin?.documentId===documentId);
 $: oldPins=visibleReports.filter(report=>report.pdfPin&&report.pdfPin.documentId!==documentId);
 async function request(type:string,values:Record<string,unknown>={}){const result=await chrome.runtime.sendMessage({type,...values});if(result.error)throw new Error(result.error);return result;}
 async function refresh(){const context=await request('pdf-context');source=context.page;projectName=context.projectName;reports=context.reports;pendingReport=context.pendingReport||'';}
 onMount(()=>{void (async()=>{try{await refresh();await loadLocal();}catch(cause){error=(cause as Error).message;}finally{loading=false;}})();});
 onDestroy(()=>{void loadTask?.destroy();});
 async function openBytes(bytes:ArrayBuffer){
  if(bytes.byteLength>100*1024*1024)throw new Error('Choose a PDF smaller than 100 MB.');
  documentId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(n=>n.toString(16).padStart(2,'0')).join('');
  if(loadTask)await loadTask.destroy();
  doc=undefined;draft=null;selected=null;pageNumber=1;canvases={};visibility.clear();await tick();
  loadTask=getDocument({data:new Uint8Array(bytes),isEvalSupported:false,cMapUrl:chrome.runtime.getURL('pdf-assets/cmaps/'),cMapPacked:true,standardFontDataUrl:chrome.runtime.getURL('pdf-assets/standard_fonts/'),wasmUrl:chrome.runtime.getURL('pdf-assets/wasm/')});
  doc=await loadTask.promise;await tick();if(pendingReport){const report=reports.find(item=>item._id===pendingReport);if(report){if(report.status==='resolved')showResolved=true;await select(report);}}
 }
 async function loadLocal(){
  try{const response=await fetch(source);if(!response.ok)throw new Error('File unavailable');await openBytes(await response.arrayBuffer());}
  catch{throw new Error('Choose the same PDF below, or enable file access and try again. The PDF stays on this computer.');}
 }
 async function grantAccess(){error='';try{
  if(!await chrome.permissions.request({origins:['file:///*']}))throw new Error('File access was declined. You can choose the PDF instead.');
  if(!await chrome.extension.isAllowedFileSchemeAccess())throw new Error('In chrome://extensions → Field Notes → Details, enable “Allow access to file URLs”, then try again.');
  loading=true;await loadLocal();
 }catch(cause){error=(cause as Error).message;}finally{loading=false;}}
 async function choose(event:Event){
  const file=(event.currentTarget as HTMLInputElement).files?.[0];if(!file)return;error='';loading=true;
  try{if(file.name!==decodeURIComponent(new URL(source).pathname.split('/').at(-1)!))throw new Error('Choose the same file named in the URL above.');await openBytes(await file.arrayBuffer());}catch(cause){error=(cause as Error).message;}finally{loading=false;}
 }
 async function navigate(next:number){if(!doc||!Number.isInteger(next)||next<1||next>doc.numPages)return;pageNumber=next;await tick();document.getElementById('pdf-page-'+next)?.scrollIntoView({block:'start',behavior:'instant'});}
 function resize(amount:number){zoom=Math.max(.5,Math.min(2,zoom+amount));}
 function place(event:MouseEvent,number:number){if(!placing||!canvases[number]||busy)return;const rect=event.currentTarget instanceof HTMLElement?event.currentTarget.getBoundingClientRect():null;if(!rect)return;draft={pageNumber:number,x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))};placing=false;selected=null;notice='';}
 function screenshot(){
  const canvas=draft&&canvases[draft.pageNumber];if(!canvas)throw new Error('Wait for the pinned page to finish rendering.');
  const shot=document.createElement('canvas');
  for(const limit of [1400,1000,700]){const ratio=Math.min(1,limit/Math.max(canvas.width,canvas.height));shot.width=Math.max(1,Math.round(canvas.width*ratio));shot.height=Math.max(1,Math.round(canvas.height*ratio));shot.getContext('2d')!.drawImage(canvas,0,0,shot.width,shot.height);const data=shot.toDataURL('image/png');if(data.length<2700000)return data;}
  throw new Error('This page screenshot is too large.');
 }
 async function save(){if(!draft||!canvases[draft.pageNumber])return;busy=true;error='';try{
  await request('pdf-create',{title,description,pdfPin:{...draft,documentId},screenshot:screenshot()});
  draft=null;title='';description='';notice='Feedback saved.';await refresh();
 }catch(cause){error=(cause as Error).message;}finally{busy=false;}}
 async function select(report:Record<string,any>){error='';try{if(report.pdfPin?.documentId===documentId&&report.pdfPin.pageNumber!==pageNumber)await navigate(report.pdfPin.pageNumber);const detail=await request('pdf-detail',{id:report._id});selected=detail.report;comments=detail.comments;mentionable=detail.mentionable||[];profileBase=detail.profileBase||'';draft=null;comment='';}catch(cause){error=(cause as Error).message;}}
 async function reply(){if(!selected)return;busy=true;error='';try{await request('pdf-comment',{id:selected._id,body:comment});await select(selected);}catch(cause){error=(cause as Error).message;}finally{busy=false;}}
</script>
<svelte:head><title>PDF review · Field Notes</title></svelte:head>
<header><div class="file-info"><b>{projectName||'Field Notes'} · PDF review</b><small class="file-path" title={source}>{source}</small></div>{#if doc}<nav aria-label="PDF controls"><form class="page-jump" onsubmit={event=>{event.preventDefault();if(jumpPage!==undefined){void navigate(jumpPage);}}}><label>Page <input aria-label="Page number" type="number" inputmode="numeric" min="1" max={doc.numPages} step="1" required bind:value={jumpPage}/></label><span>of {doc.numPages}</span></form><button aria-label="Zoom out" disabled={busy||zoom<=.5} onclick={()=>resize(-.25)}>−</button><span>{Math.round(zoom*100)}%</span><button aria-label="Zoom in" disabled={busy||zoom>=2} onclick={()=>resize(.25)}>+</button><button class="primary" disabled={busy} onclick={()=>{placing=!placing;draft=null;selected=null;}}>{placing?'Cancel pin':'Place pin'}</button></nav>{/if}<div class="appearance"><ThemeToggle value={theme} onChange={changeTheme}/></div></header>
{#if error}<p class="error" role="alert">{error}</p>{/if}
{#if loading}<p role="status">Loading PDF…</p>{/if}
{#if !doc&&!loading}<section class="load"><h1>Open the local PDF</h1><p>The PDF stays on this computer. Saving feedback shares a screenshot of the pinned page.</p><button onclick={grantAccess}>Enable file access and retry</button><label>Or choose this PDF<input type="file" accept=".pdf,application/pdf" onchange={choose} disabled={!source}/></label></section>{/if}
<main class:hidden={!doc}>
 <div class="workspace">
  {#if placing}<p class="hint">Click the page to place your pin.</p>{/if}
  {#if doc}{#each Array(doc.numPages) as _,index}
   <PdfPage {doc} number={index+1} {zoom} {placing} {ready} {visible} {place} failed={message=>error=message}>
    {#each pins.filter(report=>report.pdfPin.pageNumber===index+1) as report}<button use:peekPin title="Drag aside to peek underneath" class="pin" class:active={selected?._id===report._id} style:left={report.pdfPin.x*100+'%'} style:top={report.pdfPin.y*100+'%'} aria-label={'Open feedback: '+report.title} onclick={(event)=>{event.stopPropagation();void select(report);}}>{feedbackNumber(report)}</button>{/each}
    {#if draft?.pageNumber===index+1}<span class="pin draft" style:left={draft.x*100+'%'} style:top={draft.y*100+'%'}>+</span>{/if}
   </PdfPage>
  {/each}{/if}
 </div>
 <aside><h2>Feedback</h2><small>The PDF stays local. Saved pins include a screenshot of the page.</small>
  {#if notice}<p role="status">{notice}</p>{/if}
  {#if draft}<form onsubmit={(event)=>{event.preventDefault();save();}}><h3>New pin · Page {draft.pageNumber}</h3><label>Title<input bind:value={title} required maxlength="200"/></label><label>Details<textarea bind:value={description} rows="4" maxlength="10000"></textarea></label><button class="primary" disabled={busy||!canvases[draft.pageNumber]}>Save feedback</button><button type="button" disabled={busy} onclick={()=>draft=null}>Cancel</button></form>{/if}
  {#if selected}<section class="selected-feedback"><h3><span class="feedback-number">{feedbackNumber(selected)}</span> {selected.title}</h3><p class="description">{selected.description}</p>{#each comments as entry}<p class="comment"><MentionText body={entry.body} mentions={entry.mentions||[]} {profileBase} external/></p>{/each}<form onsubmit={(event)=>{event.preventDefault();reply();}}><label>Reply<textarea bind:value={comment} required maxlength="5000"></textarea></label>{#if mentionSuggestions.length}<div aria-label="Mention suggestions">{#each mentionSuggestions as person}<button type="button" onclick={()=>{comment=comment.replace(/@[^\s]*$/,'@'+person.username+' ');}}>@{person.username}</button>{/each}</div>{/if}<small>Type @ to tag a project participant.</small><button disabled={busy}>Post reply</button></form></section>{/if}
  {#if resolvedCount}<label class="resolved-toggle"><input type="checkbox" bind:checked={showResolved} onchange={()=>{if(!showResolved&&selected?.status==='resolved')selected=null;}}/> Show resolved ({resolvedCount})</label>{/if}
  {#if oldPins.length}<p>{oldPins.length} pin(s) belong to a different version of this PDF. Their notes remain available below.</p>{/if}
  <div class="reports">{#each visibleReports as report}<button class="report" class:active={selected?._id===report._id} aria-pressed={selected?._id===report._id} disabled={busy} onclick={()=>select(report)}><b><span class="feedback-number">{feedbackNumber(report)}</span> {report.title}</b><small>{report.pdfPin?'Page '+report.pdfPin.pageNumber:'File note'} · {report.status.replace('_',' ')}</small></button>{:else}<p>{resolvedCount&&!showResolved?'All feedback on this PDF is resolved.':'No feedback yet. Choose Place pin to start.'}</p>{/each}</div>
 </aside>
</main>
{#if connector}<svg class="pin-connector" aria-hidden="true"><path d={connector}/></svg>{/if}
<style>
 .page-jump{display:flex;align-items:center;gap:8px}.page-jump label{display:flex;align-items:center;gap:8px;margin:0}.page-jump input{width:76px;margin:0;padding:7px 8px;font-size:16px}
 :global(*){scrollbar-width:thin;scrollbar-color:var(--fn-scroll) transparent}
 :global(*::-webkit-scrollbar){width:6px;height:6px}
 :global(*::-webkit-scrollbar-track){background:transparent}
 :global(*::-webkit-scrollbar-thumb){background:var(--fn-scroll);border-radius:999px}
 :global(*::-webkit-scrollbar-thumb:hover){background:var(--fn-muted)}
 :global(*::-webkit-scrollbar-corner){background:transparent}
 .pin-connector{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10;overflow:visible}.pin-connector path{fill:none;stroke:var(--fn-accent-ink);stroke-width:2;opacity:.8}.feedback-number{display:inline-grid;place-items:center;min-width:26px;height:26px;padding:0 5px;border-radius:50%;background:var(--fn-accent);color:white;font-size:12px;vertical-align:middle;margin-right:5px}.report.active{border-color:var(--fn-accent);background:var(--fn-soft)}.selected-feedback{border-top:1px solid var(--fn-border);margin-top:20px}.selected-feedback h3{line-height:1.5}
 :global(body){margin:0;font:14px system-ui;background:var(--fn-canvas);color:var(--fn-ink)}:global(*){box-sizing:border-box}header{padding:16px 24px;background:var(--fn-surface);border-bottom:1px solid var(--fn-border);display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:16px;align-items:center}.file-info{min-width:0}.file-info b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.file-path{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.appearance{grid-column:3;justify-self:end}small{display:block;color:var(--fn-muted);margin-top:5px}nav{grid-column:2;display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap}button{cursor:pointer;padding:9px 12px;border:1px solid var(--fn-border);border-radius:7px;background:var(--fn-surface);color:var(--fn-ink);font:inherit}button:disabled{opacity:.5;cursor:default}.primary{background:var(--fn-accent);color:white}main{display:grid;grid-template-columns:minmax(0,1fr) 340px;height:calc(100dvh - 100px)}.workspace{overflow:auto;padding:32px}.pin{position:absolute;transform:translate(-50%,-50%);display:grid;place-items:center;width:28px;height:28px;padding:0;border:2px solid white;border-radius:50%;background:var(--fn-accent);color:white;font-weight:bold;box-shadow:0 1px 6px #0008}.pin.active{outline:4px solid #fa383f66}.draft{pointer-events:none}aside{padding:20px;overflow:auto;background:var(--fn-surface);border-left:1px solid var(--fn-border)}h2{margin-top:0}label{display:block;margin:16px 0}input,textarea{display:block;width:100%;padding:10px;margin-top:6px;border:1px solid var(--fn-border);border-radius:6px;background:var(--fn-canvas);color:var(--fn-ink);font:inherit}.report{display:block;text-align:left;width:100%;margin-top:10px}.description,.comment{white-space:pre-wrap;overflow-wrap:anywhere}.comment{border-top:1px solid var(--fn-border);padding-top:12px}.error{padding:12px;background:var(--fn-error-bg);color:var(--fn-error-ink)}.load{max-width:650px;margin:40px auto;padding:24px}.hint{position:sticky;top:0;z-index:2;margin-top:0;padding:10px;background:var(--fn-surface)}.hidden{display:none}@media(max-width:1000px){header{grid-template-columns:minmax(0,1fr) auto;padding:12px 16px}.appearance{grid-column:2;grid-row:1}nav{grid-column:1 / -1;grid-row:2}.file-info{grid-column:1;grid-row:1}}@media(max-width:800px){main{grid-template-columns:1fr;height:auto}.workspace{max-height:65dvh}aside{border-left:0}.load{margin:20px}}
.resolved-toggle{display:inline-flex;align-items:center;gap:8px;margin:12px 0 4px;font-size:12px;color:var(--fn-muted);cursor:pointer;user-select:none}
.resolved-toggle input{display:inline-block;width:15px;height:15px;margin:0;padding:0;flex:none;accent-color:var(--fn-accent)}
textarea{resize:vertical}
</style>
