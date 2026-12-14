// Assemble one offline HTML file from the preview and the kit's existing Excalidraw frame.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=new URL('../../',import.meta.url);
const mapRoot=new URL('plugins/designmap/',root);
const esbuild=createRequire(new URL('package.json',mapRoot))('esbuild');
const themePath=process.argv[3] || resolve(process.env.HOME,'.npm/node/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-client-ui-theme/src/styles/design-platform.css');
const out=resolve(process.argv[2]||fileURLToPath(new URL('.dsh/artifacts/state-prototype/state.html',root)));
const docPaths=['docs/GUIDE.md','docs/ARCHITECTURE.md','docs/TERMINOLOGY.md'];
const [source,theme,frame,...docs]=await Promise.all([
 readFile(new URL('index.html',import.meta.url),'utf8'),readFile(themePath,'utf8'),readFile(new URL('client.frame.js',mapRoot),'utf8'),
 ...docPaths.map(path=>readFile(new URL(path,root),'utf8')),
]);
// Only the documented color source and the three documents offered in the demo ship in this file.
if(!theme.includes('--dsw-alias-label-primary:')||!theme.includes('body[data-ds-dark-theme]'))throw Error('Missing Harness themes');
const bodyTokens=[...theme.matchAll(/^body(?:\[data-ds-dark-theme\])?\s*\{[^}]*\}/gm)].map(x=>x[0]).join('\n');
const values=Object.fromEntries(docPaths.map((path,i)=>[path,docs[i]]));
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const result=await esbuild.build({entryPoints:[fileURLToPath(new URL('map-preview.mjs',import.meta.url))],bundle:true,format:'iife',write:false,minify:true,define:{PREVIEW_FRAME:json({text:frame}),PREVIEW_DOCS:json(values)}});
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const html=source.replace('<!-- PROTOTYPE_THEME -->',()=>'<style>'+bodyTokens+'</style>').replace('<!-- PROTOTYPE_ASSETS -->',()=>'<script>'+script+'</script>');
await mkdir(new URL('.',new URL('file://'+out)),{recursive:true});
await writeFile(out,html);console.log(out+' ('+Buffer.byteLength(html)+' bytes)');
