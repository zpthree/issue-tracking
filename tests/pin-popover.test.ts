import test from 'node:test';
import assert from 'node:assert/strict';
import {pinPopoverPosition} from '../extension/src/pin-popover';
test('pin feedback opens to the right when room is available',()=>{
 assert.deepEqual(pinPopoverPosition(200,150,340,400,1200,800),{left:222,top:130});
});
test('pin feedback flips left near the right edge and stays above the bottom edge',()=>{
 assert.deepEqual(pinPopoverPosition(1150,760,340,400,1200,800),{left:788,top:388});
});
test('pin feedback stays within small viewports and the top edge',()=>{
 const p=pinPopoverPosition(190,5,366,500,390,600);
 assert.deepEqual(p,{left:12,top:12});
});
