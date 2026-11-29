export function dragBubble(bubble:HTMLButtonElement,onSide:(side:'left'|'right')=>void,viewport=()=>innerWidth){
 let drag:{id:number;x:number;left:number;width:number;moved:boolean}|undefined;
 let suppressClick=false;
 const reset=()=>{bubble.style.transform='';bubble.classList.remove('dragging');};
 bubble.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary)return;
  const rect=bubble.getBoundingClientRect();suppressClick=false;
  drag={id:event.pointerId,x:event.clientX,left:rect.left,width:rect.width,moved:false};
  bubble.setPointerCapture(event.pointerId);
 });
 bubble.addEventListener('pointermove',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  const dx=event.clientX-drag.x;
  if(!drag.moved&&Math.abs(dx)<6)return;
  drag.moved=true;suppressClick=true;bubble.classList.add('dragging');
  const left=Math.max(0,Math.min(viewport()-drag.width,drag.left+dx));
  bubble.style.transform=`translateX(${left-drag.left}px)`;
 });
 bubble.addEventListener('pointerup',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  const previous=drag;drag=undefined;reset();
  if(bubble.hasPointerCapture(event.pointerId))bubble.releasePointerCapture(event.pointerId);
  if(previous.moved){
   const center=previous.left+event.clientX-previous.x+previous.width/2;
   onSide(center<viewport()/2?'left':'right');
  }
 });
 const cancel=(event:PointerEvent)=>{if(drag?.id===event.pointerId){drag=undefined;reset();}};
 bubble.addEventListener('pointercancel',cancel);bubble.addEventListener('lostpointercapture',cancel);
 // Swallow the browser's click after a drag, but preserve keyboard activation.
 bubble.addEventListener('click',event=>{if(suppressClick&&event.detail!==0){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}},true);
 bubble.addEventListener('keydown',event=>{
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
   event.preventDefault();onSide(event.key==='ArrowLeft'?'left':'right');
  }
 });
}
