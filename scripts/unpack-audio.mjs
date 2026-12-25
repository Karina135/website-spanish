// Recreate the original MP3s from the lossless audio bundle. No external tools or services.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export async function unpackAudio(destination) {
  const source=fileURLToPath(new URL('../assets/audio/',import.meta.url));
  const manifest=JSON.parse(await readFile(path.join(source,'index.json'),'utf8'));
  const bytes=Buffer.concat(await Promise.all(manifest.chunks.map(name=>readFile(path.join(source,name)))));
  await mkdir(destination,{recursive:true});
  for(const track of manifest.tracks){
    if(!/^[a-f0-9]{20}\.mp3$/.test(track.name))throw Error('Invalid audio filename');
    const data=bytes.subarray(track.offset,track.offset+track.length);
    if(data.length!==track.length||createHash('sha256').update(data).digest('hex')!==track.sha256)throw Error('Corrupt audio: '+track.name);
    const target=path.join(destination,track.name);
    try{await access(target)}catch{await writeFile(target,data)}
  }
}
