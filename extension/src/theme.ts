import '../../src/lib/theme.css';

export async function initializeTheme(){
 const apply=(value:unknown)=>{document.documentElement.dataset.theme=value==='light'||value==='dark'?value:'system';};
 const {theme}=await chrome.storage.local.get('theme');apply(theme);
 chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.theme)apply(changes.theme.newValue);});
}
