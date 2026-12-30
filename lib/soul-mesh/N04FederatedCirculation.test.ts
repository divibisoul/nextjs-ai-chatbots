import assert from 'node:assert/strict';
import {N04FederatedCirculation} from './N04FederatedCirculation';
(async()=>{
 const calls:string[]=[];const source=new N04FederatedCirculation(async(kind,msg)=>{calls.push(kind);assert.equal(msg.origin,'N04');return {state:'FIXTURE_ONLY'}});
 const p=await source.publish('N01',{value:17});assert.equal(p.sourceSubscriberInvocations,1);assert.equal(p.state,'FIXTURE_ONLY');
 assert.equal((await source.regulate('N02',.5)).state,'FIXTURE_ONLY');assert.deepEqual(calls,['EVENT_BUS','VAGUS']);
 assert.equal((await source.regulate('N04',.5)).state,'REJECTED');source.dispose();assert.equal((await source.regulate('N01',.5)).state,'REJECTED');
 console.log('PASS N04 source native EventEmitter, distinct control queue, identity and route');
})().catch(e=>{console.error(e);process.exitCode=1});
