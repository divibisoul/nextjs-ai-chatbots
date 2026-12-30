/** Structural review of already-executed evidence, not a substitute for verification at runtime.
 * Input rows must come from the actual source harness; no new passing rows are produced. */
const mechanisms=['MESH','EVENT_BUS','VAGUS'];
const nonempty=x=>typeof x==='string'&&x.length>0;
function proof(row){
 const t=row.target,m=row.mechanism,e=row.evidence;
 const consumed=e?.event_receipt??e;
 function bounded(){if(t==='SARA')return e.operation==='audit'&&e.correlation_id===row.correlationId;if(t==='CCRO')return e.operation==='sara.ccro.validate'&&e.correlation_id===row.correlationId&&e.result?.valid===true;if(t==='JEV'){try{const j=JSON.parse(e.metadata.jev_evidence_json);return j.valid===true&&j.provider_executed===false}catch{return false}}return false}
 if(m==='MESH')return nonempty(row.correlationId)&&e&&typeof e==='object'&&((row.state==='AUTHENTICATED_TRANSPORT_RECEIVED'&&e.ok===true&&(e.nucleus===t||e.handler===t+'.mesh.ping'))||(row.state==='BOUNDED_NATIVE_OPERATION_VERIFIED'&&bounded()));
 if(m==='EVENT_BUS')return ['CONSUMED','SUBSCRIBER_CONSUMED'].includes(row.state)&&row.sourceSubscriberInvocations===1&&nonempty(row.eventId)&&nonempty(row.correlationId)&&consumed?.state==='CONSUMED'&&consumed?.consumer===t&&consumed?.eventId===row.eventId&&consumed?.correlationId===row.correlationId&&(t!=='CCRO'||consumed.ccro_validation===true)&&(t!=='JEV'||consumed.provider_executed===false);
 if(m==='VAGUS'){
  const effect=e??row.receipt?.evidence;
  const legacy=row.receipt?.effectVerification;
  const current=Array.isArray(row.admitted)&&row.admitted.length===4&&new Set(row.admitted).size===4&&row.admitted.every(nonempty)&&row.refused?.state==='FAILED'&&/REMOTE_ERROR/.test(row.refused.detail??'')&&row.repeat?.state==='NO_EFFECT'&&row.again?.state==='FAILED'&&/REMOTE_ERROR/.test(row.again.detail??'');
  const old=Array.isArray(legacy)&&legacy.length===5&&legacy.slice(0,4).every(x=>x==='SUBSCRIBER_CONSUMED')&&typeof legacy[4]==='string'&&(legacy[4].includes('DESTINATION_REJECTED')||legacy[4].includes('SARA_HTTP_429'))&&legacy[4].includes('CIRCULATION_RATE_LIMIT');
  return row.state==='APPLIED'&&effect?.state==='APPLIED'&&effect.target===t&&nonempty(effect.commandId)&&nonempty(effect.causationId)&&effect.effect==='OBSERVATION_ADMISSION_LIMIT'&&effect.before===8&&effect.after===4&&(current||old);
 }
 return false;
}
export function auditCoverage(nodes,rows){
 if(!Array.isArray(nodes)||nodes.length<2||!nodes.every(nonempty)||new Set(nodes).size!==nodes.length||!Array.isArray(rows))throw Error('INVALID_ROSTER');
 const roster=new Set(nodes),seen=new Set();
 const index=(o,t,m)=>JSON.stringify([o,t,m]);
 for(const row of rows){
  if(!row||!roster.has(row.origin)||!roster.has(row.target)||row.origin===row.target||!mechanisms.includes(row.mechanism))throw Error('INVALID_ROUTE');
  const key=index(row.origin,row.target,row.mechanism);
  if(seen.has(key))throw Error('DUPLICATE_DIRECTION_MECHANISM');
  if(!proof(row))throw Error('INVALID_EVIDENCE:'+row.origin+':'+row.target+':'+row.mechanism);
  seen.add(key);
 }
 const reciprocalPairs=[];
 for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++)if(mechanisms.every(m=>seen.has(index(nodes[i],nodes[j],m))&&seen.has(index(nodes[j],nodes[i],m))))reciprocalPairs.push([nodes[i],nodes[j]]);
 const expected=3*nodes.length*(nodes.length-1);
 return {nodes:nodes.length,directedRelations:nodes.length*(nodes.length-1),expected,verified:seen.size,pending:expected-seen.size,reciprocalPairs,scope:'STRUCTURAL_COVERAGE_OF_PROVIDED_RUNTIME_EVIDENCE_ONLY'};
}
