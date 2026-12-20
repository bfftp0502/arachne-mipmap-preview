import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare,layout,decode} from './chains.mjs'

function fixture(code=0){
 const buf=new ArrayBuffer(148),h=new Uint32Array(buf,0,32)
 h.set([0x20534444,124,0x2100f,2,2,8,0,code?1:2])
 h.set([32,65,code,32,0xff0000,0xff00,255,0xff000000],19)
 new Uint8Array(buf,128).set([0,0,255,255])
 new Uint8Array(buf,144).set([255,0,0,255])
 return buf
}
test('BGRA chains share transferred buffers across material variants',async()=>{
 const file={name:'Body.dds',arrayBuffer:async()=>fixture(),size:148}
 const info={slots:['body__A','body__B'],maxSize:8192,maxBytes:20}
 const [a,b]=await prepare([file],info)
 assert.equal(a.levels,b.levels)
 assert.deepEqual(a.levels.map(l=>Array.from(new Uint8Array(l.rgba).slice(0,3))),[[255,0,0],[0,0,255]])
 await assert.rejects(prepare([file],{...info,maxBytes:19}))
 assert.throws(()=>layout(fixture().slice(0,-1),8192))
})
test('DXT1, DXT3 and DXT5 use the color block and clip edge texels',()=>{
 for(const code of [0x31545844,0x33545844,0x35545844]){
  const buf=fixture(code),[desc]=layout(buf,8192)
  new Uint8Array(buf,128+desc.block-8).set([0,248,31,0,4,0,0,0])
  const data=new Uint8Array(decode(buf,desc).rgba)
  assert.equal(data.length,16)
  assert.deepEqual([...data.slice(0,8)],[255,0,0,255,0,0,255,255])
 }
})
