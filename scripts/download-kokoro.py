import os, sys, time, urllib.request
BASE='https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/'
FILES={
  'kokoro-v1.1-zh.int8.onnx': 114080000,
  'voices-v1.1-zh.bin': 53800000,
}
os.makedirs('models/kokoro', exist_ok=True)
for name, expect in FILES.items():
    dest=f'models/kokoro/{name}'
    if os.path.exists(dest) and os.path.getsize(dest) > expect*0.95:
        print('exists', name, os.path.getsize(dest)); continue
    for attempt in range(4):
        try:
            req=urllib.request.Request(BASE+name,headers={'User-Agent':'Mozilla/5.0'})
            with urllib.request.urlopen(req,timeout=60) as r, open(dest+'.part','wb') as f:
                total=int(r.headers.get('Content-Length',0)); done=0; last=time.time()
                while True:
                    chunk=r.read(1024*256)
                    if not chunk: break
                    f.write(chunk); done+=len(chunk)
                    if time.time()-last>4:
                        print(f'{name}: {done/1048576:.1f}/{total/1048576:.1f} MB', flush=True); last=time.time()
            os.replace(dest+'.part',dest)
            print('done',name,os.path.getsize(dest),flush=True); break
        except Exception as e:
            print('retry',name,attempt,repr(e),flush=True); time.sleep(2)
    else:
        print('FAILED',name); sys.exit(1)
