import test from 'node:test';
import assert from 'node:assert/strict';
import { sendTo } from './peer-client';
test('N04 must reject a forged response even when identity fields and status match',async()=>{
 const oldFetch=globalThis.fetch;const oldUrl=process.env.SOUL_MESH_N01_URL,oldSecret=process.env.SOUL_MESH_HMAC_SECRET;
 process.env.SOUL_MESH_N01_URL='http://127.0.0.1:19001';
 process.env.SOUL_MESH_HMAC_SECRET='0123456789abcdef0123456789abcdef';
 globalThis.fetch=async(_input,init)=>{
  const m=JSON.parse(String(init?.body));
  return Response.json({...m,id:crypto.randomUUID(),source:'N01',target:'N04',kind:'response',payload:{ok:true,nucleus:'N01'},timestamp:Date.now(),nonce:crypto.randomUUID(),hmac:'0'.repeat(64)});
 };
 try{await assert.rejects(sendTo('N01','mesh.ping',{},1000,1),/HMAC_INVALID/);}
 finally{globalThis.fetch=oldFetch;if(oldUrl===undefined)delete process.env.SOUL_MESH_N01_URL;else process.env.SOUL_MESH_N01_URL=oldUrl;if(oldSecret===undefined)delete process.env.SOUL_MESH_HMAC_SECRET;else process.env.SOUL_MESH_HMAC_SECRET=oldSecret;}
});
