import {initializeTheme} from './theme';
import {mount} from 'svelte';import Popup from './Popup.svelte';void initializeTheme().finally(()=>mount(Popup,{target:document.getElementById('app')!}));
