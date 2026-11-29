<script lang="ts">
 import {searchSelect} from '../../src/lib/search-select';
 import {onMount} from 'svelte';
 export let page:string;
 let selectedProject='',projects:{_id:string;name:string}[]=[];
 let title='',description='',busy=false,error='',notice='',projectName='',reports:Record<string,any>[]=[],showResolved=false;
 $: visibleReports=showResolved?reports:reports.filter(report=>report.status!=='resolved');
 $: resolvedCount=reports.filter(report=>report.status==='resolved').length;
 async function request(type:string,values:Record<string,unknown>={}){
  const result=await chrome.runtime.sendMessage({type,expectedPage:page,projectId:selectedProject||undefined,...values});
  if(result.error)throw new Error(result.error);return result;
 }
 async function refresh(){const result=await request('file-feedback');projectName=result.projectName;projects=result.projects||[];selectedProject=result.projectId||'';reports=result.reports;}
 onMount(()=>{void refresh().catch(cause=>error=cause.message);});
 async function review(){error='';try{await request('pdf-open');window.close();}catch(cause){error=(cause as Error).message;}}
 async function submit(){
  busy=true;error='';notice='';
  try{await request('file-create',{title,description});title='';description='';notice='Feedback saved.';await refresh();}
  catch(cause){error=(cause as Error).message;}finally{busy=false;}
 }
</script>
<section>
 <h2>{projectName||'File feedback'}</h2>
 <p class="path">{page}</p>
 {#if projects.length>1}<label>Save feedback to<select use:searchSelect={selectedProject} bind:value={selectedProject} disabled={busy} onchange={()=>{error='';void refresh().catch(cause=>error=cause.message);}}><option value="" disabled>Choose a project</option>{#each projects as project}<option value={project._id}>{project.name}</option>{/each}</select></label>{/if}
 <button type="button" disabled={!selectedProject||busy} onclick={review}>Review PDF · Place pins</button><p>Open the PDF review viewer to place pins, or leave a quick note below.</p>
 <form onsubmit={(event)=>{event.preventDefault();submit();}}>
  <label>Title<input bind:value={title} required maxlength="200" placeholder="What needs attention?"/></label>
  <label>Details<textarea bind:value={description} maxlength="10000" rows="4" placeholder="Page 3, bottom paragraph…"></textarea></label>
  <button disabled={busy||!selectedProject}>{busy?'Saving…':'Save feedback'}</button>
 </form>
 {#if error}<p role="alert">{error}</p>{/if}
 {#if notice}<p role="status">{notice}</p>{/if}
 <h3>Feedback on this file</h3>
 {#if resolvedCount}<label class="resolved-toggle"><input type="checkbox" bind:checked={showResolved}/> Show resolved ({resolvedCount})</label>{/if}
 {#each visibleReports as report}<article><b>{report.title}</b><small>{report.status.replace('_',' ')}</small><p>{report.description}</p></article>{:else}<p>{resolvedCount&&!showResolved?'All feedback on this file is resolved.':'No feedback yet.'}</p>{/each}
</section>
<style>
 h2{font-size:17px}.path{overflow-wrap:anywhere;font-size:11px}p{color:var(--fn-muted);line-height:1.5}label{display:block;margin:14px 0;font-weight:600}input,textarea{box-sizing:border-box;width:100%;display:block;padding:10px;margin-top:6px;border:1px solid var(--fn-border);border-radius:6px;background:var(--fn-surface);color:var(--fn-ink);font:inherit}.resolved-toggle{display:inline-flex;align-items:center;gap:8px;margin:6px 0 10px;font-size:12px;font-weight:500;color:var(--fn-muted);cursor:pointer;user-select:none}.resolved-toggle input{display:inline-block;width:15px;height:15px;margin:0;padding:0;flex:none;accent-color:var(--fn-accent)}button{width:100%;padding:11px;border:0;border-radius:7px;background:var(--fn-accent);color:white;cursor:pointer}button:disabled{opacity:.5}article{padding:12px 0;border-top:1px solid var(--fn-border)}small{display:block;margin-top:4px;color:var(--fn-muted)}article p{white-space:pre-wrap;overflow-wrap:anywhere}
</style>
