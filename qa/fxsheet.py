import sys,glob
from PIL import Image
fs=sorted(glob.glob(sys.argv[1]));W=844;H=390
im=Image.new('RGB',(W*2,H*((len(fs)+1)//2)))
for i,f in enumerate(fs): im.paste(Image.open(f).convert('RGB').resize((W,H)),((i%2)*W,(i//2)*H))
im.save(sys.argv[2])
