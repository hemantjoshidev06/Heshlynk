import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyComponents} from './android/fcm/verify-apk.mjs';

const shell=['Launcher','AnswerActivity','UpdateActivity','UpdateActivity$Result',
 'CallService','MessageService','MessageService$Restart'];
const xml=(names,pkg='app.heshlynk.messenger')=>'<package name="'+pkg+'"\n>'+
 names.map(name=>'<class name="'+name+'"\n></class>').join('')+'</package>';

test('Android release gate accepts components split across DEX files',()=>{
 verifyComponents([xml(shell),xml(['GroupPushApp','GroupPush'])]);
});

test('Android release gate rejects the 3.0 missing Firebase startup classes',()=>{
 const decoys=xml(['GroupPushApp','GroupPush'],'other.app')+'<field name="GroupPushApp"/>';
 assert.throws(()=>verifyComponents([xml(shell)+decoys]),/Missing APK components: GroupPushApp, GroupPush$/);
 assert.throws(()=>verifyComponents([xml([...shell,'GroupPushApp'])]),/Missing APK components: GroupPush$/);
 assert.throws(()=>verifyComponents([xml([...shell,'GroupPush'])]),/Missing APK components: GroupPushApp$/);
});
