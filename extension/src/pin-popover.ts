// Keep the feedback card near its pin while fitting inside the visible page.
export function pinPopoverPosition(x:number,y:number,width:number,height:number,viewportWidth:number,viewportHeight:number) {
 const margin=12,gap=22;
 const maxLeft=Math.max(margin,viewportWidth-width-margin);
 const preferred=x+gap+width<=viewportWidth-margin?x+gap:x-gap-width;
 return {left:Math.max(margin,Math.min(preferred,maxLeft)),top:Math.max(margin,Math.min(y-20,Math.max(margin,viewportHeight-height-margin)))};
}
