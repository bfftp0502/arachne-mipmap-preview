import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {DDSLoader} from 'three/addons/loaders/DDSLoader.js'

import {prepare} from './chains.mjs'

function viewportPanel(port,info){
 const input=document.getElementById('files'),slot=document.getElementById('slot')
 const status=document.getElementById('status')
 document.querySelector('canvas').remove()
 document.body.replaceChildren(input.parentElement,slot,status)
 document.body.style.cssText='display:flex;flex-direction:column;align-items:start;gap:12px;padding:16px;height:auto'
 input.accept='.dds'
 input.parentElement.firstChild.textContent='选择颜色 DDS'
 for(const name of info.slots)slot.add(new Option(name,name))
 slot.style.maxWidth='100%'
 status.textContent='自动匹配同名材质，可多选。也可先指定材质，再选一张 DDS。'
 port.onmessage=({data})=>{status.textContent=data.error;input.disabled=false}
 input.onchange=async()=>{
  const files=[...input.files];input.value=''
  if(!files.length)return
  input.disabled=true;status.textContent='正在解码…'
  try{
   const chains=await prepare(files,info,slot.value)
   port.postMessage({type:'viewport.mips',chains},[...new Set(chains.flatMap(c=>c.levels.map(l=>l.rgba)))])
  }catch(error){status.textContent=error.message;input.disabled=false}
 }
}
if(window===parent)standalone()
else window.addEventListener('message',function connect(e){
 if(e.source!==parent||e.data?.api!==1||!e.ports[0])return
 window.removeEventListener('message',connect)
 if(e.data.mips)viewportPanel(e.ports[0],e.data.mips)
 else standalone()
})

function standalone(){
const $=id=>document.getElementById(id), status=$('status'), slot=$('slot'), level=$('level')
const canvas=document.querySelector('canvas')
const scene=new T.Scene(), camera=new T.PerspectiveCamera(36,1,.01,5000)
if(!canvas.getContext('webgl2',{alpha:true,antialias:true})) throw Error(status.textContent='需要 WebGL 2，请检查硬件加速')
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
const orbit=new OrbitControls(camera,canvas)
let model, radius=1
const textures=new Map(), aliases=new Map(), overrides=new Map()
const bias={value:0}, fixed={value:-1}
const reference=$('reference'), split=$('split')
const compare={value:-1}, divider={value:0}
function sync(){
 fixed.value=Number(level.value)
 compare.value=Number(reference.value)
 split.disabled=compare.value<0
 divider.value=canvas.width*Number(split.value)/100
 $('ratio').textContent=split.value+'%'
 $('bias').disabled=$('zero').disabled=fixed.value>=0
 draw()
}
reference.onchange=split.oninput=sync
$('zero').onclick=()=>{$('bias').value=0;bias.value=0;$('value').textContent='0';draw()}
function draw(){renderer.render(scene,camera)}
orbit.addEventListener('change',draw)
new ResizeObserver(()=>{
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 camera.aspect=w/h;camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false);sync()
}).observe(canvas)
function home(){
 orbit.target.set(0,0,0)
 camera.position.set(.65,.68,2.7).multiplyScalar(radius/Math.min(camera.aspect,1))
 camera.near=radius/1000;camera.far=radius*150;camera.updateProjectionMatrix()
 orbit.maxDistance=radius*100;orbit.update();draw()
}
$('home').onclick=home
$('bias').oninput=e=>{bias.value=Number(e.target.value);$('value').textContent=bias.value;draw()}
level.onchange=sync

// Read only static triangles from the binary buffer. Never resolve a GLB URI.
function geometry(buf){
 const dv=new DataView(buf),len=dv.getUint32(12,true)
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(24+len,true)!==0x004e4942)throw Error('需要含 BIN 的 GLB 2.0')
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len)))
 const base=28+len
 function attr(i){
  const a=doc.accessors[i],v=doc.bufferViews[a.bufferView]
  const C=({5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType]
  const size=({SCALAR:1,VEC2:2,VEC3:3})[a.type],step=v.byteStride/C.BYTES_PER_ELEMENT||size
  const offset=base+(v.byteOffset||0)+(a.byteOffset||0)
  if(v.buffer||a.sparse||!size||step<size||!Number.isInteger(step))throw Error('不支持此 GLB 布局')
  const data=new C(buf,offset,(a.count-1)*step+size)
  return new T.BufferAttribute(step===size?data:data.filter((_,j)=>j%step<size),size,!!a.normalized)
 }
 const root=new T.Group(),seen=new Set()
 function visit(i,parent){
  if(seen.has(i))throw Error('GLB 节点重复')
  seen.add(i)
  const n=doc.nodes[i],obj=new T.Group();parent.add(obj)
  if(n.matrix)obj.applyMatrix4(new T.Matrix4().fromArray(n.matrix))
  else{
   if(n.translation)obj.position.fromArray(n.translation)
   if(n.rotation)obj.quaternion.fromArray(n.rotation)
   if(n.scale)obj.scale.fromArray(n.scale)
  }
  for(const p of doc.meshes?.[n.mesh]?.primitives||[]){
   if((p.mode??4)!==4)continue
   const g=new T.BufferGeometry()
   g.setAttribute('position',attr(p.attributes.POSITION))
   if(p.attributes.TEXCOORD_0!=null)g.setAttribute('uv',attr(p.attributes.TEXCOORD_0))
   if(p.indices!=null)g.setIndex(attr(p.indices))
   const mat=doc.materials?.[p.material],m=new T.MeshBasicMaterial({side:T.DoubleSide})
   m.name=mat?.name||'material_'+p.material
   const mesh=new T.Mesh(g,m)
   mesh.userData.key=mat?.extras?.arachneTexture?.key||m.name.split('__')[0]
   obj.add(mesh)
  }
  for(const child of n.children||[])visit(child,obj)
 }
 for(const i of doc.scenes[doc.scene||0].nodes)visit(i,root)
 const box=new T.Box3().setFromObject(root)
 if(box.isEmpty()||!Number.isFinite(box.getSize(new T.Vector3()).length()))throw Error('无有效静态网格')
 root.position.sub(box.getCenter(new T.Vector3()))
 return root
}
function dds(buf){
 const h=new Uint32Array(buf,0,32)
 if(h[0]!==0x20534444||!h[3]||!h[4]||Math.max(h[3],h[4])>Math.min(8192,renderer.capabilities.maxTextureSize)||h[7]>14||h[28])throw Error('需要 2D DDS，最大 8K')
 if(!h[21]&&h[3]*h[4]*h[22]/8>buf.byteLength-128)throw Error('DDS 数据不完整')
 const d=new DDSLoader().parse(buf,true)
 if(!d.mipmaps.length||d.isCubemap)throw Error('请使用 BGRA8 或 DXT1/3/5 DDS')
 if(d.format!==T.RGBAFormat&&!renderer.extensions.has('WEBGL_compressed_texture_s3tc'))throw Error('显卡不支持 S3TC')
 const t=new T.CompressedTexture(d.mipmaps,d.width,d.height,d.format)
 t.generateMipmaps=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace
 t.minFilter=d.mipmaps.length>1?T.LinearMipmapLinearFilter:T.LinearFilter
 t.needsUpdate=true
 return t
}
function match(){
 if(!model){status.textContent='请选择 GLB 模型';return}
 const keys=new Set(),used=new Set()
 let max=0
 model.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material,k=o.userData.key.toLowerCase(); keys.add(k)
  const t=textures.get(overrides.get(k))||textures.get(aliases.get(k))||textures.get(k)
  m.map=t||null;m.color.set(t?0xffffff:0x627180)
  if(t){used.add(k);max=Math.max(max,t.mipmaps.length)}
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{mipBias:bias,mipFixed:fixed,mipCompare:compare,mipDivider:divider})
   s.fragmentShader='uniform float mipBias,mipFixed,mipCompare,mipDivider;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #ifdef USE_MAP
    vec4 c=mipFixed<0.?texture(map,vMapUv,mipBias):textureLod(map,vMapUv,mipFixed);
    if(mipCompare>=0.){
     float dx=gl_FragCoord.x-mipDivider;
     if(dx>=0.) c=textureLod(map,vMapUv,mipCompare);
     if(abs(dx)<0.8) c.rgb=vec3(0.28,0.93,0.8);
    }
    diffuseColor.rgb*=c.rgb;
   #endif`)
  }
  m.needsUpdate=true
 })
 const before=slot.value
 slot.length=1;for(const k of keys)slot.add(new Option(k,k))
 slot.value=keys.has(before)?before:''
 for(const select of [level,reference]){
  const prior=Number(select.value)
  select.length=1
  for(let i=0;i<max;i++)select.add(new Option((select===reference?'右侧 · ':'')+'Mip '+i,i))
  select.value=prior<max?prior:-1
  select.disabled=!max
 }
 status.textContent='匹配 '+used.size+'/'+keys.size+' 组 · '+max+' 层'+(used.size?'':' · 可选材质后载入 DDS')
 sync()
}
async function load(files){
 let reset=false
 for(const f of files){
  if(f.size>384*1024**2)throw Error('单文件上限 384 MiB')
  if(/\.glb$/i.test(f.name)){
   const next=geometry(await f.arrayBuffer())
   if(model){scene.remove(model);model.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
   model=next;scene.add(model);reset=true;level.value=reference.value='-1';overrides.clear();slot.value=''
   radius=Math.max(.001,new T.Box3().setFromObject(model).getBoundingSphere(new T.Sphere()).radius)
  }
 }
 for(const f of files){
  if(/\.blk$/i.test(f.name)){
   if(f.size>2**20)throw Error('BLK 太大')
   for(const m of (await f.text()).matchAll(/from:t\s*=\s*"([^"*]+)\*?"[^{}]*?to:t\s*=\s*"([^"]+)\.dds"/gi))
    aliases.set(m[1].toLowerCase(),m[2].toLowerCase())
  }
  if(/\.dds$/i.test(f.name)){
   const key=f.name.slice(0,-4).toLowerCase()
   if(!slot.value&&/_n(_dmg)?$/.test(key))continue
   const t=dds(await f.arrayBuffer())
   textures.get(key)?.dispose();textures.set(key,t)
   if(slot.value)overrides.set(slot.value,key)
  }
 }
 if(reset)home()
 match()
}
async function open(files){
 status.textContent='正在读取…'
 try{await load([...files])}catch(e){status.textContent=e.message}
}
$('files').onchange=e=>{open(e.target.files);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();open(e.dataTransfer.files)}
}
