import {build} from 'esbuild'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
const {outputFiles}=await build({entryPoints:['src/main.js'],bundle:true,write:false,outdir:'build',format:'iife',target:'es2021',minify:true,legalComments:'inline',loader:{'.gz':'dataurl','.webp':'dataurl','.png':'dataurl'}})
// 取出脚本、样式和渲染库授权文本，做成一个能离线打开的文件。
const notice=readFileSync("node_modules/three/LICENSE","utf8")
const get=ext=>outputFiles.find(f=>f.path.endsWith(ext)).text
mkdirSync('build',{recursive:true})
writeFileSync('build/拼豆乐园.html',`<!doctype html><html lang="zh-CN"><!-- three.js
${notice}
--><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><meta name="theme-color" content="#fff9ec"><title>拼豆乐园 · 绒感岛</title><style>${get('.css')}</style></head><body><main id="game"></main><div id="toast" role="status"></div><script>${get('.js').replace(/<\/script/gi,'<\\/script')}</script></body></html>`)
