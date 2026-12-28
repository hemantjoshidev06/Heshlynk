import {readPack} from './language-packs.js';
import {localModel,translateLine} from './local-model.js';
import {packages} from './model-index.js';

// No message or result is logged, persisted or included in a network request.
const loaded=new Map();
async function load(id){
 if(!Object.hasOwn(packages,id))throw Error('Unknown direction');
 if(!loaded.has(id)){
  if(loaded.size>=2)loaded.delete(loaded.keys().next().value);
  loaded.set(id,localModel(...await readPack(id)));
 }
 return loaded.get(id);
}
self.onmessage=async({data})=>{
 try{
  const {route,text}=data;
  if(!Array.isArray(route)||!route.length||route.length>2||typeof text!=='string'||text.length>10000)throw Error();
  let result=text;
  for(const id of route)result=translateLine(await load(id),result,id);
  self.postMessage({text:result});
 }catch{self.postMessage({})}
};
