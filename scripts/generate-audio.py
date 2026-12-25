"""Render the fixed Spanish female voice into MP3s. Requires piper-tts >=1.5 and ffmpeg."""
import argparse, hashlib, io, json, pathlib, subprocess, wave, multiprocessing
import onnxruntime as ort
from piper_tts import PiperVoice, SynthesisConfig
from piper_tts.config import PiperConfig
from piper_tts.voice import ESPEAK_DATA_DIR

def init(model, output):
    global voice, output_dir
    opts=ort.SessionOptions(); opts.intra_op_num_threads=2; opts.inter_op_num_threads=1
    config=PiperConfig.from_dict(json.loads(pathlib.Path(model+'.json').read_text()))
    voice=PiperVoice(config=config,session=ort.InferenceSession(model,sess_options=opts,providers=['CPUExecutionProvider']),espeak_data_dir=ESPEAK_DATA_DIR,download_dir=pathlib.Path(model).parent)
    output_dir=pathlib.Path(output)

def render(item):
    phrase, name=item
    out=output_dir/name
    if out.exists() and out.stat().st_size>1000:return phrase,name
    inp=io.BytesIO()
    spoken=phrase
    # Pronounce alternative vocabulary items in separate, natural pauses.
    spoken=spoken.replace('/', ', ')
    with wave.open(inp,'wb') as wav:
        voice.synthesize_wav(spoken,wav,SynthesisConfig(speaker_id=1,length_scale=1.08,noise_scale=0.5,noise_w_scale=0.333,sentence_silence=.14))
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','wav','-i','pipe:0','-af','afade=t=in:d=0.01','-codec:a','libmp3lame','-q:a','5','-ar','22050','-ac','1',str(out)],input=inp.getvalue(),check=True)
    return phrase,name

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('model');p.add_argument('catalog');p.add_argument('output');p.add_argument('--workers',type=int,default=3);args=p.parse_args()
    output=pathlib.Path(args.output);output.mkdir(parents=True,exist_ok=True)
    texts=json.loads(pathlib.Path(args.catalog).read_text());items=[(t,hashlib.sha256(t.encode()).hexdigest()[:20]+'.mp3') for t in texts]
    result={}
    with multiprocessing.Pool(args.workers,initializer=init,initargs=(args.model,str(output))) as pool:
      for i,(t,n) in enumerate(pool.imap_unordered(render,items),1):
        result[t]=n
        if i%20==0 or i==len(items):print(f'{i}/{len(items)}',flush=True)
    (output.parent/'audio-manifest.js').write_text('const spanishAudio = '+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n')
