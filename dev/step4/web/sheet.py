import sys
from PIL import Image
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);ims=[Image.open(f+'.png').convert('RGB') for f in sys.argv[4:]]
ims=[i.resize((w,int(i.height*w/i.width))) for i in ims];h=max(i.height for i in ims);rows=-(-len(ims)//cols)
s=Image.new('RGB',(cols*(w+8),rows*(h+8)),'white')
for k,i in enumerate(ims):s.paste(i,((k%cols)*(w+8),(k//cols)*(h+8)))
s.save(out+'.png')
