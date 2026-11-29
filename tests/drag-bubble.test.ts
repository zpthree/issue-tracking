import test from 'node:test';
import assert from 'node:assert/strict';
import {dragBubble} from '../extension/src/drag-bubble';

function setup(){
 const target=new EventTarget(),sides:string[]=[],classes=new Set<string>();let captured=false;
 const bubble=Object.assign(target,{
  style:{transform:''},classList:{add:(name:string)=>classes.add(name),remove:(name:string)=>classes.delete(name)},
  getBoundingClientRect:()=>({left:924,width:56}),
  setPointerCapture:()=>{captured=true;},hasPointerCapture:()=>captured,releasePointerCapture:()=>{captured=false;}
 });
 dragBubble(bubble as unknown as HTMLButtonElement,side=>sides.push(side),()=>1000);
 const fire=(type:string,values:Record<string,unknown>={})=>{
  const event=new Event(type,{cancelable:true});Object.assign(event,{pointerId:1,button:0,isPrimary:true,clientX:950,...values});target.dispatchEvent(event);return event;
 };
 return {fire,bubble,sides,classes};
}
test('drag follows the pointer, snaps left, and suppresses the release click',()=>{
 const w=setup();w.fire('pointerdown');w.fire('pointermove',{clientX:70});
 assert.equal(w.bubble.style.transform,'translateX(-880px)');assert.ok(w.classes.has('dragging'));
 w.fire('pointerup',{clientX:70});assert.deepEqual(w.sides,['left']);assert.equal(w.bubble.style.transform,'');
 assert.equal(w.fire('click',{detail:1}).defaultPrevented,true);
});
test('small pointer movements preserve a normal click without changing sides',()=>{
 const w=setup();w.fire('pointerdown');w.fire('pointermove',{clientX:947});w.fire('pointerup',{clientX:947});
 assert.deepEqual(w.sides,[]);assert.equal(w.fire('click',{detail:1}).defaultPrevented,false);
});
test('dragging back to the right half snaps right and clamps movement to the viewport',()=>{
 const w=setup();w.fire('pointerdown');w.fire('pointermove',{clientX:1600});
 assert.equal(w.bubble.style.transform,'translateX(20px)');w.fire('pointerup',{clientX:1600});assert.deepEqual(w.sides,['right']);
});
test('cancelled drag restores position without saving and preserves keyboard activation',()=>{
 const w=setup();w.fire('pointerdown');w.fire('pointermove',{clientX:70});w.fire('pointercancel');
 assert.equal(w.bubble.style.transform,'');assert.deepEqual(w.sides,[]);
 assert.equal(w.fire('click',{detail:0}).defaultPrevented,false);
 w.fire('keydown',{key:'ArrowLeft'});w.fire('keydown',{key:'ArrowRight'});assert.deepEqual(w.sides,['left','right']);
});
