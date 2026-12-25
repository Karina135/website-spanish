import { cp, mkdir, rm } from 'node:fs/promises';
import { build } from 'esbuild';
import { unpackAudio } from './scripts/unpack-audio.mjs';
await rm('dist',{recursive:true,force:true});
await mkdir('dist',{recursive:true});
await cp('public','dist',{recursive:true});
await unpackAudio('dist/audio');
await build({entryPoints:['auth-client.mjs'],bundle:true,platform:'browser',format:'esm',target:'es2022',outfile:'dist/auth-client.js'});
