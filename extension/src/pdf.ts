import {initializeTheme} from './theme';
import {mount} from 'svelte';
import PdfReview from './PdfReview.svelte';
void initializeTheme().finally(()=>mount(PdfReview,{target:document.getElementById('app')!}));
