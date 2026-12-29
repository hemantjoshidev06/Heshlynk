import test from 'node:test';
import assert from 'node:assert/strict';
import {groupDirectory,memberMatches,updateGroupRule} from './heshlynk/group-settings.js';

const owner={id:'a',handle:'olive',name:'Olive',joined:1};
const member={id:'b',handle:'fern',joined:1};
const invited={id:'c',handle:'casey',joined:0};
const peers=[{...member,name:'Study partner',state:'friend',photo:'visible'},
 {id:'d',name:'Student',handle:'dev',state:'friend'},
 {id:'e',name:'Other',handle:'unaccepted',state:'request'}];

test('group settings use local names and keep the encryption roster separate',()=>{
 const roster=[invited,member,owner].map(p=>Object.freeze({...p,pub:'original'}));
 const result=groupDirectory(Object.freeze(roster),peers,owner,owner.id);
 assert.deepEqual(result.rows.map(p=>p.id),['a','b','c']);
 assert.equal(result.joined,2);
 assert.equal(result.rows[0].owner,true);
 assert.equal(result.rows[0].self,true);
 assert.equal(result.rows[1].name,'Study partner');
 assert.equal(result.rows[1].photo,'visible');
 assert.equal(result.rows[2].joined,false);
 assert.equal(result.rows[2].name,'casey');
 assert.ok(result.rows.every(p=>!('pub' in p)));
 assert.deepEqual(result.available,[peers[1]]);
 assert.equal(roster[1].name,undefined);
 assert.equal(result.canRemove,false);
 assert.equal(result.canAdd,true);
});
test('role, three-person minimum and pending invitations determine group actions',()=>{
 const small=[owner,member,invited,{id:'d',handle:'dev',joined:1}];
 const regular=groupDirectory(small,peers,member,owner.id);
 assert.ok(!regular.canAdd&&!regular.canRemove);
 assert.equal(regular.rows[1].self,true);
 const admin=groupDirectory(small,peers,owner,owner.id);
 assert.ok(admin.canRemove&&admin.canAdd);
 const full=small.concat(Array.from({length:8},(_,i)=>({id:String(i),handle:'invite'+i,joined:0})));
 const result=groupDirectory(full,peers,owner,owner.id);
 assert.ok(!result.canAdd&&result.canRemove);
 assert.equal(result.joined,3);
});
test('member search uses case-insensitive names and distinguishes @handles',()=>{
 assert.equal(memberMatches(peers[0],'  STUDY '),true);
 assert.equal(memberMatches(peers[0],'@FE'),true);
 assert.equal(memberMatches(peers[0],'@study'),false);
 assert.equal(memberMatches(peers[0],''),true);
});
test('settings send only the room and validated rule, and failed changes preserve current values',async()=>{
 const room={id:'test-room',ttl:0,ownerOnly:0,name:'private'};
 const calls=[];
 const api=async(op,data)=>{calls.push([op,data]);return data};
 await updateGroupRule(api,room,'ttl',86400);
 await updateGroupRule(api,room,'ownerOnly',1);
 assert.deepEqual(calls,[['circleTimer',{room:room.id,ttl:86400}],['boardPolicy',{room:room.id,ownerOnly:true}]]);
 const fail=async()=>{throw Error('denied')};
 await assert.rejects(updateGroupRule(fail,room,'ttl',3600),/denied/);
 await assert.rejects(updateGroupRule(fail,room,'ownerOnly',0),/denied/);
 assert.equal(room.ttl,86400);assert.equal(room.ownerOnly,1);
 for(const [field,value] of [['ttl',1],['ownerOnly',2],['creator',0]])await assert.rejects(updateGroupRule(api,room,field,value));
 assert.equal(calls.length,2);
});
