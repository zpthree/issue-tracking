<script lang="ts">
 import ThemeToggle from '../../src/lib/ThemeToggle.svelte';
 import {onMount} from 'svelte';
 let ready=false,busy=false,paired=false,activeByDefault=false,hideBubble=false,permissionGranted=false,message='',projectName='',shortcut='Not assigned';
 let theme='system',savingTheme=false;
 let firstName='',lastName='',username='',profileMessage='',profileBusy=false;
 async function saveProfile(){profileBusy=true;profileMessage='';try{const result=await chrome.runtime.sendMessage({type:'save-profile',firstName,lastName,username});if(result.error)throw new Error(result.error);username=result.user.username;profileMessage='Profile saved.';}catch(error){profileMessage=(error as Error).message;}finally{profileBusy=false;}}
 async function saveTheme(value:string){savingTheme=true;message='';try{const result=await chrome.runtime.sendMessage({type:'save-theme',theme:value});if(result.error)throw new Error(result.error);theme=value;}catch(error){message=(error as Error).message;}finally{savingTheme=false;}}
 let origins:string[]=[],patterns:string[]=[];
 async function loadShortcut(){try{shortcut=(await chrome.commands.getAll()).find(command=>command.name==='set-pin')?.shortcut||'Not assigned';}catch{shortcut='Not assigned';}}
 onMount(()=>{
  void (async()=>{try{
   const result=await chrome.runtime.sendMessage({type:'preferences'});if(result.error)throw new Error(result.error);
   ({paired,activeByDefault,hideBubble=false,permissionGranted,origins,patterns}=result);projectName=result.projectName||'';
   if(paired){const profile=await chrome.runtime.sendMessage({type:'profile'});if(profile.error)throw new Error(profile.error);firstName=profile.user.firstName||'';lastName=profile.user.lastName||'';username=profile.user.username||'';}
  }catch(error){message=(error as Error).message;}finally{ready=true;}})();
  void chrome.storage.local.get('theme').then(saved=>{theme=saved.theme==='light'||saved.theme==='dark'?saved.theme:'system';});
  void loadShortcut();window.addEventListener('focus',loadShortcut);return ()=>window.removeEventListener('focus',loadShortcut);
 });
 async function save(){
  busy=true;message='';
  try{
   // Keep the permission request in the button's user gesture.
   if(activeByDefault&&!hideBubble&&!await chrome.permissions.request({origins:patterns}))throw new Error('Site access was declined. Your saved setting has not changed.');
   const result=await chrome.runtime.sendMessage({type:'save-preferences',activeByDefault,hideBubble});if(result.error)throw new Error(result.error);
   permissionGranted=activeByDefault;message='Settings saved.';
  }catch(error){message=(error as Error).message;}finally{busy=false;}
 }
</script>

<main>
 <p class="brand">Field Notes</p><h1>Settings</h1>
 {#if paired}<section aria-labelledby="profile-heading"><h2 id="profile-heading">Your profile</h2><form onsubmit={(event)=>{event.preventDefault();saveProfile();}}><label>First name<input class="profile-input" bind:value={firstName} autocomplete="given-name" maxlength="80" required/></label><label>Last name<input class="profile-input" bind:value={lastName} autocomplete="family-name" maxlength="80" required/></label><label>Username<input class="profile-input" bind:value={username} autocomplete="username" minlength="3" maxlength="32" pattern={'[A-Za-z][A-Za-z0-9_]{2,31}'} required/></label><p>Use 3–32 letters, numbers, or underscores, starting with a letter. Comments tag you as @{username}.</p><button disabled={profileBusy}>Save profile</button>{#if profileMessage}<p role="status">{profileMessage}</p>{/if}</form></section>{/if}
 <section aria-labelledby="appearance-heading"><h2 id="appearance-heading">Appearance</h2><ThemeToggle value={theme} disabled={savingTheme} onChange={saveTheme}/><p>System follows your device’s appearance. Changes apply immediately to the extension and feedback sidebar.</p></section>
 <section aria-labelledby="activation-heading">
  <h2 id="activation-heading">Automatic activation</h2>
  {#if !ready}<p>Loading settings…</p>
  {:else if !paired}<p>Sign in from the extension icon to configure automatic activation.</p>
  {:else}
   <label class="toggle"><input type="checkbox" bind:checked={hideBubble} disabled={busy}/> Hide feedback tab</label>
   <p>Use the extension button to toggle a temporary sidebar on the right. It closes when you reload or leave the page. Automatic activation is paused while the tab is hidden.</p>
   <label class="toggle"><input type="checkbox" bind:checked={activeByDefault} disabled={busy||hideBubble||!origins.length}/> Active by default</label>
   <p>Show the feedback tab on any website, including after restarting your browser. The sidebar stays collapsed until you open it.</p>
   <p>When off, click the extension icon to activate a newly opened site.</p>
   {#if projectName}<h3>{projectName}</h3>{/if}
   <p>Capture notes on any website and save them to this project.</p>
   {#if activeByDefault&&!hideBubble&&!permissionGranted}<p>Chrome will ask you to allow access to all websites when you save.</p>{/if}
   <button onclick={save} disabled={busy}>{busy?'Saving…':'Save settings'}</button>
  {/if}
  {#if message}<p role="status">{message}</p>{/if}
 </section>
 <section aria-labelledby="shortcut-heading">
  <h2 id="shortcut-heading">Pinning shortcut</h2>
  <p>Place a feedback pin: <kbd>{shortcut}</kbd></p>
  <p>Choose your preferred key combination in Chrome’s extension shortcut settings.</p>
  <p>For screenshot capture after an automatic start, use this shortcut or click the extension toolbar icon once.</p>
  <button onclick={()=>chrome.tabs.create({url:'chrome://extensions/shortcuts'})}>Change shortcut</button>
 </section>
 <p class="note">Settings are saved in this browser.</p>
</main>

<style>
 :global(body){margin:0;background:var(--fn-canvas);color:var(--fn-ink);font:15px/1.6 system-ui}main{max-width:620px;margin:48px auto;padding:0 24px}.brand{font-weight:600;color:var(--fn-accent-ink);margin:0}h1{margin:4px 0 24px;font-size:30px}h2{font-size:19px;margin:0 0 16px}h3{font-size:14px;margin-bottom:4px}section{background:var(--fn-surface);border:1px solid var(--fn-border);border-radius:12px;padding:24px;margin:20px 0}p{color:var(--fn-muted)}.toggle{display:flex;gap:12px;align-items:center;font-weight:600}input{width:18px;height:18px;accent-color:var(--fn-accent)}button{border:0;border-radius:7px;padding:11px 16px;background:var(--fn-accent);color:white;font:600 14px system-ui;cursor:pointer}button:disabled{opacity:.5;cursor:default}kbd{background:var(--fn-soft);border:1px solid var(--fn-border);border-radius:5px;padding:4px 8px}.note{font-size:13px}button:focus-visible,input:focus-visible{outline:3px solid var(--fn-focus);outline-offset:3px}
.profile-input{display:block;box-sizing:border-box;width:100%;height:auto;padding:10px;margin:6px 0 16px;border:1px solid var(--fn-border);border-radius:6px;background:var(--fn-surface);color:var(--fn-ink);font:16px system-ui}</style>
