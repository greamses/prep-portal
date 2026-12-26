"""dissolve.py MAIN_DIR OTHER_DIR FIRST LAST   Softly melts one take into the next.
MAIN_DIR holds the film's frames. OTHER_DIR holds frames FIRST..LAST drawn from the NEXT take. Each result replaces
MAIN_DIR/NNNN.png; the first drawing is kept beside it as NNNN.png.a, so this is safe to run again."""
import cv2,os,sys,numpy as np
m,o,a,b=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
for n in range(a,b+1):
    f=f'{m}/{n:04d}.png';k=(n-a+1)/(b-a+2);k=k*k*(3-2*k)
    if not os.path.exists(f+'.a'):os.rename(f,f+'.a')
    A,B=(cv2.imdecode(np.fromfile(x,np.uint8),1).astype(float) for x in(f+'.a',f'{o}/{n:04d}.png'))
    open(f,'wb').write(cv2.imencode('.png',(A*(1-k)+B*k).round().astype('uint8'))[1].tobytes())
print(b-a+1,'frames blended')
