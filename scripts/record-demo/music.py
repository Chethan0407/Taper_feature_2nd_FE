# Original track for the film: 100 BPM, B minor / D major, one bar = 2.4 s, scene changes on bar lines.
import numpy as np, wave
SR=44100; DUR=76.4; N=int(SR*DUR); beat=.6; bar=2.4; rng=np.random.default_rng(7)
L=lambda:np.zeros((N+SR*4,2)); f=lambda m:440*2**((m-69)/12)
def add(b,x,t,g=1,pan=0):
    i=int(t*SR); x=x if x.ndim==2 else np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.2
    e=min(len(b),i+len(x)); b[i:e]+=g*x[:e-i]
def filt(x,lo=None,hi=None,o=2):
    X=np.fft.rfft(x,axis=0); fr=np.fft.rfftfreq(len(x),1/SR); H=np.ones(len(fr))
    if hi: H/=np.sqrt(1+(fr/hi)**(2*o))
    if lo: H*=1/np.sqrt(1+(lo/np.maximum(fr,1e-3))**(2*o))
    return np.fft.irfft(X*(H[:,None] if x.ndim==2 else H),len(x),axis=0)
def env(n,a,r): e=np.ones(n);A=int(a*SR);R=int(r*SR);e[:A]=np.sin(np.linspace(0,np.pi/2,A))**2;e[-R:]*=np.cos(np.linspace(0,np.pi/2,R))**2;return e
def piano(m,v=.7,d=2.6):
    t=np.arange(int(d*SR))/SR; F=f(m); x=np.zeros_like(t)
    for k in range(1,11):
        fk=F*k*np.sqrt(1+.0004*k*k)
        if fk>9000: break
        for dt in(-.35,.3): x+=np.sin(2*np.pi*(fk+dt*k*.4)*t+rng.uniform(0,6))*np.exp(-t*(1.1+.55*k)*(F/300)**.35)*(v**(k*.35))/k**1.45
    h=filt(rng.standard_normal(len(t)),200,1400)*np.exp(-t*70)*.5
    x=(x+h*v)*np.minimum(1,t/.004); x[-2000:]*=np.linspace(1,0,2000); return x*.3*v
def pad(ms,d,br):
    n=int(d*SR); t=np.arange(n)/SR; o=np.zeros((n,2))
    for m in ms:
        for c in(0,1):
            for det in(-.11,.04,.13):
                F=f(m+det*(1 if c else -1)); p=rng.uniform(0,6)
                for k in range(1,9): o[:,c]+=np.sin(2*np.pi*F*k*t+p*k)/k**1.7*np.exp(-F*k/br)
    return o*env(n,.7,.9)[:,None]*.05
def bass(m,d): n=int(d*SR);t=np.arange(n)/SR;F=f(m);return (np.sin(2*np.pi*F*t)+.35*np.sin(4*np.pi*F*t)+.12*np.sin(6*np.pi*F*t))*env(n,.012,.1)*.3
def kick(): t=np.arange(int(.42*SR))/SR;return np.sin(2*np.pi*(46*t+26*(1-np.exp(-t*28))/9))*np.exp(-t*9)*.85*np.minimum(1,t/.001)
def shaker(v): t=np.arange(int(.09*SR))/SR;return filt(rng.standard_normal(len(t)),6000,13000)*np.exp(-t*55)*np.minimum(1,t/.008)*v
def snap():
    t=np.arange(int(.25*SR))/SR; x=filt(rng.standard_normal(len(t)),900,5200); e=sum(np.where(t>=d,np.exp(-(t-d)*38),0) for d in(0,.011,.021)); return x*e*.16
CH=[([59,62,66,69,73],35),([55,59,62,66,69],31),([57,62,66,69,74],38),([57,61,64,69,71],33)]  # Bm9 Gmaj9 D A(add9)
P,K,B,D,S=L(),L(),L(),L(),L(); kt=[]
for i in range(28):
    t=i*bar; ms,b=CH[i%4]; tense=13<=i<19; lift=19<=i<28
    add(P,pad(ms if i>0 else ms[:3],bar+.8,1500 if tense else 2600 if lift else 2000),t,.75 if i<3 else .9)
    if i<3:   # intro: single notes
        for q,m in((0,ms[2]+12),(1.5,ms[3]+12),(2.5,ms[4]+12)): add(K,piano(m,.6,3),t+q*beat,.8,(-.2,.1,.25)[int(q)%3])
    else:
        pat=[0,2,4,3,1,4,2,3]; 
        for e in range(8):
            if tense and e%2: continue
            m=ms[pat[e]]+12; add(K,piano(m,.62 if e%4==0 else .42+.06*rng.random(),2.2),t+e*beat/2+rng.uniform(0,.006),.72 if lift else .6,-.35+.1*e)
        if lift or 6<=i<13:   # melody
            for q,m in ([(0,78),(1.5,76),(2.5,74)],[(0,74),(2,76),(3,78)],[(0,81),(1.5,78),(3,76)],[(0,76),(2,73)])[i%4]: add(K,piano(m+(12 if lift and i%8>3 else 0),.7,3),t+q*beat,.55,.15)
        add(B,bass(b if b>32 else b+12,bar*.62),t,.85); add(B,bass(b if b>32 else b+12,.5),t+2.5*beat,.6)
        for q in((0,2) if i<9 or tense else (0,1,2,3)):
            add(D,kick(),t+q*beat,.62); kt.append(t+q*beat)
        if i>=6:
            for e in range(8): add(D,shaker(.10 if e%2 else .055),t+e*beat/2+.004,1,.35)
        if i>=9 and not tense:
            for q in(1,3): add(D,snap(),t+q*beat,.8,-.1)
end=28*bar
add(P,pad([50,57,62,66,69,74],8.2,2400),end,1.1); [add(K,piano(m,.7,7),end+j*.07,.8,-.3+.15*j) for j,m in enumerate((50,57,62,66,69,78))]; add(B,bass(38,4),end,.7); add(D,kick(),end,.7)
for t in(4.8,7.2,45.6,end):   # soft downbeat swell
    n=int(1.6*SR);x=np.linspace(0,1,n); r=filt(rng.standard_normal((n,2)),500,5000)*(x**3)[:,None]*np.where(x>.985,(1-x)/.015,1)[:,None]; add(S,r,t-1.6,.075)
duck=np.ones(N+SR*4); T=np.arange(int(.34*SR))/SR
for k in kt: i=int(k*SR); duck[i:i+len(T)]=np.minimum(duck[i:i+len(T)],1-.32*np.exp(-T*9))
def verb(x,d,wet):
    n=int(d*SR);t=np.arange(n)/SR; ir=filt(rng.standard_normal((n,2)),250,4200)*np.exp(-t*4.6/d)[:,None]; ir[:int(.018*SR)]*=.1; ir/=np.sqrt((ir**2).sum(0)); M=2**int(np.ceil(np.log2(len(x)+n)))
    return np.fft.irfft(np.fft.rfft(x,M,axis=0)*np.fft.rfft(ir,M,axis=0),M,axis=0)[:len(x)]*wet
mix=(P+B)*duck[:,None]+K*(.5+.5*duck[:,None])+verb(K+.35*P,2.6,.30)+D+verb(D,.9,.07)+S
mix=filt(mix,28,15000)[:N]; mix/=np.percentile(np.abs(mix),99.7); mix=np.tanh(mix*.82)/np.tanh(1.1)
fi=int(.05*SR);mix[:fi]*=np.linspace(0,1,fi)[:,None]; fo=int(2.6*SR);e=int(75.6*SR); mix[e:]=0; mix[e-fo:e]*=(np.cos(np.linspace(0,np.pi/2,fo))**1.5)[:,None]
mix=mix[:e]; mix*=.86/np.abs(mix).max()
w=wave.open('music.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((mix*32767).astype('<i2').tobytes());w.close()
print('peak',np.abs(mix).max().round(2),'rms dB per section',[round(20*np.log10(np.sqrt((mix[int(a*SR):int(b*SR)]**2).mean())),1) for a,b in((0,7.2),(7.2,21.6),(21.6,31.2),(31.2,45.6),(45.6,67.2),(67.2,73))],'clicks',int((np.abs(np.diff(mix,axis=0))>.35).sum()))
