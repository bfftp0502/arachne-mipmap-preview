import {build} from 'esbuild'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const code=(await build({entryPoints:['view.js'],bundle:true,minify:true,write:false})).outputFiles[0].text
const html=fs.readFileSync('panel.html','utf8').replace('/*BUNDLE*/',()=>code.replaceAll('</script','<\\/script'))
const manifest=JSON.parse(fs.readFileSync('manifest.json'))
const files={'panel.html':Buffer.from(html).toString('base64'),'LICENSE.txt':fs.readFileSync('node_modules/three/LICENSE').toString('base64')}
if(files['panel.html'].length>1048576)throw Error('Panel too large')
const payload=JSON.stringify({manifest,files}),digest=createHash('sha256').update(payload).digest('hex')
fs.writeFileSync('mip-view.arcplugin',JSON.stringify({payload,digest}))
fs.writeFileSync('preview.html',html)
console.log(html.length,digest)
