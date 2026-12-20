// Accept 2D legacy DDS color maps. Keep authored levels, including short chains.
export function layout(buffer,maxSize){
  if(buffer.byteLength<128)throw Error('DDS 文件头不完整')
  const h=new Uint32Array(buffer,0,32),w=h[4],height=h[3],n=Math.max(1,h[7])
  if(h[0]!==0x20534444||h[1]!==124||h[19]!==32||h[28]||!w||!height||
    Math.max(w,height)>maxSize||n>1+Math.floor(Math.log2(Math.max(w,height))))throw Error('需要有效的二维 DDS')
  const block=({[0x31545844]:8,[0x33545844]:16,[0x35545844]:16})[h[21]]
  if(!block&&(h[21]||h[22]!==32||h[23]!==0xff0000||h[24]!==0xff00||h[25]!==255))
    throw Error('需要 BGRA8 或 DXT1/3/5 DDS')
  let offset=128
  return Array.from({length:n},(_,i)=>{
    const width=Math.max(1,w>>i),heightAtLevel=Math.max(1,height>>i)
    const level={width,height:heightAtLevel,offset,block}
    offset+=block?Math.ceil(width/4)*Math.ceil(heightAtLevel/4)*block:width*heightAtLevel*4
    if(offset>buffer.byteLength)throw Error('DDS 层级数据不完整')
    return level
  })
}

// Viewport preview is opaque. DXT3/5 store their alpha block before the colors.
export function decode(buffer,{width,height,offset,block}){
  const pixels=new Uint8Array(width*height*4)
  if(!block){
    const src=new Uint8Array(buffer,offset,pixels.length)
    for(let i=0;i<src.length;i+=4){
      pixels[i]=src[i+2];pixels[i+1]=src[i+1];pixels[i+2]=src[i];pixels[i+3]=255
    }
  }else{
    const src=new DataView(buffer),palette=new Uint8ClampedArray(12)
    for(let y=0;y<height;y+=4)for(let x=0;x<width;x+=4,offset+=block){
      const pos=offset+block-8,a=src.getUint16(pos,true),b=src.getUint16(pos+2,true)
      for(let k=0;k<2;k++){
        const c=k?b:a
        palette[3*k]=(c>>11)*255/31
        palette[3*k+1]=((c>>5)&63)*255/63
        palette[3*k+2]=(c&31)*255/31
      }
      for(let k=0;k<3;k++){
        const l=palette[k],r=palette[k+3],half=block===8&&a<=b
        palette[k+6]=half?(l+r)/2:(2*l+r)/3
        palette[k+9]=half?0:(l+2*r)/3
      }
      let bits=src.getUint32(pos+4,true)
      for(let i=0;i<16;i++,bits>>>=2){
        const u=x+(i&3),v=y+(i>>2)
        if(u>=width||v>=height)continue
        const j=4*(v*width+u),k=3*(bits&3)
        pixels[j]=palette[k];pixels[j+1]=palette[k+1];pixels[j+2]=palette[k+2];pixels[j+3]=255
      }
    }
  }
  return {width,height,rgba:pixels.buffer}
}

const key=s=>s.toLowerCase().split('__')[0]
export async function prepare(files,{slots,maxBytes,maxSize},target){
  if(target&&files.length!==1)throw Error('手动指定材质时请选择一张 DDS')
  const chains=[],seen=new Set()
  let total=0
  for(const file of files){
    const matches=target?[target]:slots.filter(s=>key(s)===key(file.name.replace(/\.dds$/i,'')))
    if(!matches.length)continue
    if(file.size>maxBytes+128)throw Error('DDS 文件过大')
    const buffer=await file.arrayBuffer(),layers=layout(buffer,maxSize)
    total+=layers.reduce((n,l)=>n+l.width*l.height*4,0)
    if(total>maxBytes)throw Error('解码后的贴图超过容量限制')
    const levels=layers.map(l=>decode(buffer,l))
    for(const slot of matches){
      if(seen.has(slot))throw Error('同一材质匹配到多个文件')
      seen.add(slot)
      chains.push({slot,levels})
    }
  }
  if(!chains.length)throw Error('文件名未匹配，请选择材质后载入单张 DDS')
  return chains
}
