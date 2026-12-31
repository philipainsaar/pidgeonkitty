import numpy as np
from lab import *
def classes(c):
    r,g,b=c[...,0],c[...,1],c[...,2]; hi=c.max(-1); lo=c.min(-1); sat=(hi-lo)/np.maximum(hi,1e-3); out=np.zeros(c.shape[:-1]+(5,),np.float32)
    red=(r>.28)&(sat>.45)&(r>1.5*np.maximum(g,b)); blue=(b>.25)&(sat>.45)&(b>1.35*r); rest=~(red|blue)
    skin=rest&(hi>.72)&((r-b)>.018)&((r-g)>.018); w=np.clip((lo-.30)/.35,0,1)
    out[...,RED]=red; out[...,BLUE]=blue; out[...,SKIN]=skin; r2=rest&~skin; out[...,WHITE]=np.where(r2,w,0); out[...,BLACK]=np.where(r2,1-w,0); return out
