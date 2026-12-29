import test from 'node:test';
import assert from 'node:assert/strict';
import {photoPosition,chatPhoto} from './heshlynk/portrait.js';

test('landscape screenshots and tall photos fit completely, pan within the zoomed pixels and reset on zoom out',()=>{
 for(const [w,h] of [[360,800],[800,360],[1400,960]]){
  for(const [iw,ih] of [[1920,1080],[700,1900],[720,720],[120,32]]){
   assert.deepEqual(photoPosition(w,h,iw,ih,1,1000,-600),{scale:1,x:0,y:0});
   for(const z of [.5,1.5,3,6,12]){
    const {scale,x,y}=photoPosition(w,h,iw,ih,z,1e5,-1e5);
    const fit=Math.min(w/iw,h/ih)*scale;
    assert.ok(scale>=1&&scale<=8);
    assert.ok(Math.abs(x-Math.max(0,iw*fit-w)/2)<.001);
    assert.ok(Math.abs(y+Math.max(0,ih*fit-h)/2)<.001);
   }
  }
 }
 assert.deepEqual(photoPosition(360,800,0,0,3,50,50),{scale:1,x:0,y:0});
});

function fixture(t){
 for(const name of ['ResizeObserver','MutationObserver']){
  const previous=Object.getOwnPropertyDescriptor(globalThis,name);
  Object.defineProperty(globalThis,name,{configurable:true,value:class{observe(){} disconnect(){}}});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else delete globalThis[name]});
 }
 const el=(tag,cls='',text='')=>({tag,cls,text,children:[],style:{},classList:{toggle(){}},
  append(...nodes){for(const child of nodes){this.children.push(child);child.parent=this}},
  remove(){this.parent.children=this.parent.children.filter(x=>x!==this)},
  setAttribute(name,value){this[name]=value},removeAttribute(name){delete this[name]},focus(){},
  contains(other){return other===this||this.children.includes(other)}});
 const dialog=el('dialog'),button=(text,onclick,cls)=>Object.assign(el('button',cls,text),{onclick});
 dialog.showModal=()=>{dialog.open=true};
 dialog.close=()=>{dialog.open=false;dialog.onclose()};
 let saved=0;
 const bars=[],file=new Blob(['photo'],{type:'image/png'});
 function open(once=false){
  chatPhoto(dialog,file,{el,button,immersive:v=>bars.push(v),once,onSave:()=>saved++});
  return dialog.children;
 }
 return {dialog,open,bars,saved:()=>saved};
}
test('photo viewer hides saving until holding and opening More, unwinds Back and releases the object URL',async t=>{
 const {dialog,open,bars,saved}=fixture(t);
 const [frame,controls]=open();
 const url=frame.children[0].src;
 assert.equal(controls.children.length,2);
 assert.equal(controls.children.some(x=>x.cls==='photoSave'),false);
 frame.oncontextmenu({preventDefault(){},pointerType:'mouse'});
 const more=controls.children.at(-1);assert.equal(more.cls,'photoMore');
 assert.equal(controls.children.some(x=>x.cls==='photoSave'),false);
 more.onclick();assert.equal(controls.children.at(-1).cls,'photoSave');
 controls.children.at(-1).onclick();assert.equal(saved(),1);
 frame.oncontextmenu({preventDefault(){},pointerType:'mouse'});
 dialog.photoBack();assert.ok(dialog.open);assert.equal(controls.children.length,2);
 dialog.photoBack();assert.equal(dialog.open,false);
 assert.deepEqual(bars,[true,false]);assert.equal(dialog.children.length,0);
 await assert.rejects(fetch(url));
});
test('view-once photos cannot expose a save control by pointer or keyboard',t=>{
 const {dialog,open,saved}=fixture(t);
 const [frame,bar]=open(true);
 frame.oncontextmenu({preventDefault(){},pointerType:'mouse'});
 dialog.onkeydown({target:dialog,key:'F10',shiftKey:true,preventDefault(){}});
 assert.ok(!bar.children.some(x=>x.cls==='photoSave'||x.cls==='photoMore'));
 assert.equal(saved(),0);dialog.photoBack();assert.equal(dialog.open,false);
});
