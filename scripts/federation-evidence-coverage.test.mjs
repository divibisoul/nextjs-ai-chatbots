import test from 'node:test';import assert from 'node:assert/strict';
import {auditCoverage} from './federation-evidence-coverage.mjs';
const nodes=['A','B','C'];
function fixture(origin,target){
 // TEST_FIXTURE, not runtime evidence.
 return [{origin,target,mechanism:'MESH',state:'AUTHENTICATED_TRANSPORT_RECEIVED',correlationId:'mesh-c',evidence:{ok:true,nucleus:target}},
 {origin,target,mechanism:'EVENT_BUS',state:'CONSUMED',eventId:'event-1',correlationId:'event-c',sourceSubscriberInvocations:1,evidence:{state:'CONSUMED',consumer:target,eventId:'event-1',correlationId:'event-c'}},
 {origin,target,mechanism:'VAGUS',state:'APPLIED',evidence:{state:'APPLIED',target,commandId:'cmd-1',causationId:'cmd-c',effect:'OBSERVATION_ADMISSION_LIMIT',before:8,after:4},admitted:['a','b','c','d'],refused:{state:'FAILED',detail:'SOUL_MESH_REMOTE_ERROR:429'},repeat:{state:'NO_EFFECT'},again:{state:'FAILED',detail:'SOUL_MESH_REMOTE_ERROR:429'}}];
}
test('graph cardinality and reciprocal triple proof',()=>{
 const result=auditCoverage(nodes,[...fixture('A','B'),...fixture('B','A')]);
 assert.equal(result.expected,18);assert.equal(result.verified,6);assert.equal(result.pending,12);assert.deepEqual(result.reciprocalPairs,[['A','B']]);
});
test('does not accept duplicate, unknown, self edge, malformed or incomplete evidence',()=>{
 const good=fixture('A','B');assert.throws(()=>auditCoverage(nodes,[...good,good[0]]),/DUPLICATE/);
 assert.throws(()=>auditCoverage(nodes,fixture('C','C')),/ROUTE/);
 assert.throws(()=>auditCoverage(nodes,fixture('A','D')),/ROUTE/);
 assert.throws(()=>auditCoverage(nodes,[{...good[1],evidence:{...good[1].evidence,consumer:'C'}}]),/EVIDENCE/);
 assert.throws(()=>auditCoverage(nodes,[{...good[2],admitted:['a','a','b','c']}]),/EVIDENCE/);
 assert.equal(auditCoverage(nodes,good).reciprocalPairs.length,0);
});
test('expansion adds 6n directed mechanism expectations, no invented pass',()=>{
 assert.equal(auditCoverage([...nodes,'D'],[]).expected-auditCoverage(nodes,[]).expected,6*nodes.length);
 assert.equal(auditCoverage([...nodes,'D'],[]).verified,0);
});
