import {initializeTheme} from './theme';
import {mount} from 'svelte';
import Settings from './Settings.svelte';
void initializeTheme().finally(()=>mount(Settings,{target:document.getElementById('app')!}));
