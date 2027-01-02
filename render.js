// WebGL2 renderer for the diorama. Colours come from the game's live palette, so night, fades and flashes carry over.
import { Figures } from './figures.js';
const TONES = [[126, 166, 82], [206, 190, 146], [222, 202, 152]];      // the grass, the paths and the sand of a place made by hand
import { Light, SUN, MOODS } from './light.js';
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 t; layout(location=2) in vec3 k; layout(location=3) in vec3 at;
uniform mat4 M; uniform vec3 eye; uniform vec2 spin; uniform vec2 lean; uniform vec4 move; out vec3 at3; centroid out vec2 uv; flat out float pal; out float sh; out float dist; flat out float al; flat out float who; invariant gl_Position;
void main(){ who=move.w>.5?fract(sin(dot(floor(at.xz),vec2(12.9898,78.233)))*43758.5453):.5; uv=t; pal=k.x; sh=k.y; al=k.z; vec2 r=spin.x>1.5?vec2(1.,0.):spin; float Y=p.y*(1.+lean.y), X=p.x+lean.x*Y; vec3 q=vec3(X*r.x+p.z*r.y,Y,p.z*r.x-X*r.y)+(move.w>.5?at+move.xyz:move.xyz); dist=length(q-eye); at3=q; gl_Position=M*vec4(q,1.);
  // walls of rooms only show the side that faces into the room: al = -(1+way*1000+place)
  if(al<-.5){ float c=-al-1., w=floor(c/1000.); c-=w*1000.; bool on=w<.5?eye.z>c:w<1.5?eye.z<c:w<2.5?eye.x>c:w<3.5?eye.x<c:spin.x>1.5; al=0.; if(!on||eye.y<-900.) gl_Position=vec4(2.,2.,2.,1.); } }`;
const FS = `#version 300 es
precision highp float; precision highp usampler2D; in vec3 at3; uniform vec4 hero; uniform vec3 from;
centroid in vec2 uv; flat in float pal; in float sh; in float dist; flat in float al; out vec4 o;
uniform usampler2D bg, atlas, obj; uniform sampler2D colors; uniform vec3 sky; uniform vec2 fog; uniform vec2 fade; uniform float base, veil; uniform vec3 tint; uniform vec3 sun; uniform vec4 day; uniform mat4 L; uniform highp sampler2DShadow shade; uniform sampler2D wet; uniform vec4 land; uniform float clock; uniform vec3 amb3, key3; flat in float who; uniform sampler2D ways; uniform vec3 tones[3]; uniform float film, rise, den; uniform vec4 panes[8]; uniform float paneat[8]; uniform int many; uniform vec4 lantern;
uniform mat4 L2; uniform highp sampler2DShadow near1; uniform sampler2D grain, cloudy;
float lit(vec3 p,vec3 n){ vec3 b=p+n*.045,u=(L*vec4(b,1.)).xyz*.5+.5,e=(L2*vec4(b,1.)).xyz*.5+.5; float s=1.,g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28; vec2 t=vec2(cos(g),sin(g)),r=vec2(-t.y,t.x);
  vec2 d=abs(u.xy*2.-1.); float m=max(d.x,d.y); if(m<1.){ float z=u.z-.0006; s=texture(shade,vec3(u.xy+t*.0014,z))+texture(shade,vec3(u.xy-t*.0011,z))+texture(shade,vec3(u.xy+r*.0007,z))+texture(shade,vec3(u.xy-r*.0015,z)); s=mix(s*.25,1.,smoothstep(.85,1.,m)); }
  d=abs(e.xy*2.-1.); if(max(d.x,d.y)<1.) s*=.5*(texture(near1,vec3(e.xy+t*.0016,e.z-.0006))+texture(near1,vec3(e.xy-t*.0016,e.z-.0006))); return s; }
// chance and clouds come ready made from two small pictures
float h2(vec2 p){ return texelFetch(grain,ivec2(floor(p))&255,0).r; }
float ns(vec2 p){ vec2 i=floor(p),q=fract(p); q=q*q*(3.-2.*q); return textureLod(grain,(i+q+.5)/256.,0.).r; }
vec3 leaf(vec3 c){ float g=clamp((c.g-max(c.r,c.b*.9))*2.6,0.,1.); return mix(c,vec3(c.r*.92+c.g*.06,c.g*.93,c.b*.42),g*.85); }
float wave(vec2 p){ return sin(p.x*2.1+clock*1.1)*.5+sin(p.y*2.9-clock*1.4+p.x*.8)*.35+sin((p.x+p.y)*5.3+clock*2.2)*.15; }
float ns3(vec2 p){ return textureLod(cloudy,p/64.,0.).r; }
vec3 molten(vec2 w){ vec2 q=w*1.1+vec2(ns(w*.9+clock*.11),ns(w*.9-clock*.09))*1.1; float a=ns3(q),k=abs(ns(q*1.7+clock*.05)-ns(q*1.7+13.)); vec3 hot=mix(vec3(1.5,.20,.03),vec3(1.9,1.0,.22),smoothstep(.10,.0,k)+smoothstep(.55,.8,a)*.6); hot=mix(hot,vec3(.20,.03,.02),smoothstep(.16,.34,k)*smoothstep(.62,.35,a)*.8); return hot; }
#if DAY
// surfaces of the places that were designed by hand
vec3 crafted(vec3 c,vec3 n,vec3 V,int stuff){
  vec2 w=at3.xz; float spec=0.,thru=0.,wrap=0.; vec3 raw=c; c*=c; float shade1=sh;
  if(pal>-6.){ vec4 m=texture(ways,(w-land.xy)/land.zw); float big=ns3(w*.23),mid=ns3(w*1.3+20.),fine=ns(w*11.),hair=ns(vec2(w.x*1.2+w.y*.5,w.y*1.1-w.x*.5)*vec2(23.,7.));
    vec3 g=tones[0]*tones[0]; g=mix(g*vec3(.72,.80,.66),g*vec3(1.30,1.16,.80),smoothstep(.25,.75,big)); g*=.80+.28*mid+.26*(hair-.5)+.12*(fine-.5);
    vec3 rk=vec3(.50,.36,.26); if(uv.x>.5){ int t=int(uv.x-.5); rk=vec3(float(t&31),float(t>>5&31),float(t>>10&31))/31.; rk*=rk; } rk*=tint*tint; float e=(mid-.5)*.62+(fine-.5)*.22,a=max(m.r,m.g),p=smoothstep(.40,.58,a+e*.55); vec3 d=mix(tones[1],tones[2],m.g/(m.r+m.g+.001)); d*=d; d*=.80+.26*ns3(w*.9+5.)+.10*(fine-.5); d=mix(d*vec3(.80,.74,.62),d,smoothstep(.5,.85,a+e*.3));
    vec2 q=w*5.3,ip=floor(q); float peb=1.; for(int k=0;k<4;k++){ vec2 o=ip+vec2(k&1,k>>1)-.5+.5; vec2 j=o+vec2(h2(o),h2(o+7.))*.9; float r=.10+.16*h2(o+3.); if(h2(o+11.)>.72) peb=min(peb,smoothstep(r*.7,r,length(q-j))); } d=mix(d*vec3(1.16,1.13,1.08),d,peb); d*=mix(.86,1.,peb);
    float rim=p*(1.-p)*4.; c=mix(g,d,p); c*=1.-.22*rim*smoothstep(.0,.3,a);
    if(m.a>.02){ float q=smoothstep(.36,.60,m.a+e*.5),v=ns3(w*.8),cr=abs(ns(w*1.9+v*2.)-ns(w*1.9+31.)); vec3 b=mix(rk*vec3(.60,.53,.48),rk,v)*(.78+.3*mid+.16*(fine-.5)); b*=mix(.80,1.,smoothstep(.0,.035,cr)); vec2 fc=w*1.15+vec2(v*.7,-v*.5),fi=floor(fc),ff=fract(fc); b*=.90+.22*h2(fi+step(1.,ff.x+ff.y)*37.); b=mix(b,vec3(.20,.24,.08)*tint*tint,smoothstep(.62,.78,ns3(w*.6+40.))*.45); c=mix(c,b,q); }
    float wetb=smoothstep(.10,.42,m.b+(mid-.5)*.2); c=mix(c,mix(vec3(.42,.34,.20),vec3(.16,.20,.15),smoothstep(.0,.35,-(at3.y-rise-floor(at3.y-rise+.3))))*tint*tint,wetb*.9);
    float slope=1.-smoothstep(.72,.93,n.y); c=mix(c,rk*vec3(.40,.35,.29)*(.7+.6*ns3(w*3.+at3.y*4.)),slope*(1.-wetb)*(1.-uv.y*.9)); }
  else if(pal>-7.5){ vec4 m=texture(ways,(w-land.xy)/land.zw); vec3 p=at3*vec3(1.,1.,1.); float mid=ns3(w*1.3+at3.y*.7),fine=ns(w*9.+at3.y*5.),big=ns3(w*.4+11.),cr=abs(ns(w*1.5+big*2.)-ns(w*1.5+31.)); c=m.rgb*m.rgb; float flatn=smoothstep(.75,.95,n.y);
    c*=.72+.42*mid+.20*(fine-.5); vec2 sl=w*1.35+vec2(ns(w*1.1),ns(w*1.1+7.))*.55; vec2 si=floor(sl),sf=fract(sl); float e1=9.,e2=9.,sid=0.; for(int k=0;k<9;k++){ vec2 o=vec2(k%3-1,k/3-1),j=o+vec2(h2(si+o),h2(si+o+5.))*.8+.1-sf; float d=dot(j,j); if(d<e1){ e2=e1; e1=d; sid=h2(si+o+3.); } else e2=min(e2,d); } float jo=smoothstep(.02,.13,sqrt(e2)-sqrt(e1)); c*=mix(1.,mix(.80,.94+.14*sid,jo),flatn*smoothstep(.35,.6,ns3(w*.5+3.))); vec2 q=w*4.1,ip=floor(q); float peb=1.; for(int k=0;k<4;k++){ vec2 o=ip+vec2(k&1,k>>1); vec2 j=o+vec2(h2(o),h2(o+7.))*.9; float r=.08+.17*h2(o+3.); if(h2(o+11.)>.66) peb=min(peb,smoothstep(r*.75,r,length(q-j))); } c*=mix(1.22,1.,mix(1.,peb,flatn)); c*=mix(.80,1.,flatn);
    if(uv.x>1.5){ return sqrt(molten(w)*mix(.6,1.,min(sh,1.))); }
    if(uv.x>.5){ float v=ns3(w*.9),k=abs(ns(w*2.3+v)-ns(w*2.3+17.)); c=m.rgb*m.rgb*(.46+.3*v)+vec3(.20,.26,.28)*(1.-smoothstep(.0,.035,k))*.6; spec=1.1; }
    else spec=.05; c*=1.05; }
  else if(pal<-7.5&&pal>-9.&&uv.x>1.){ float s=lit(at3,vec3(0.,.8,.6)),side=at3.x+at3.z; if(uv.x>7.){ float f=ns(w*5.+vec2(0.,-clock*1.3))*.6+ns(w*11.-clock*.9)*.4; if(f<uv.y*.95+.12) discard; return sqrt(vec3(.80,.90,.92)*(.42+.6*s)*mix(.5,1.,day.y)*day.z); }
    float a=ns(vec2(side*7.,uv.y*2.2-clock*2.4)),b=ns(vec2(side*17.,uv.y*4.-clock*3.3)),f=smoothstep(.35,.75,a*.6+b*.4+uv.y*.22); vec3 q=mix(vec3(.05,.30,.46),vec3(.80,.92,.95),f*.85+.06); return sqrt(q*(.40+.62*s)*mix(.5,1.,day.y)*day.z); }
  else if(pal<-7.5&&pal>-9.){ vec4 m=texture(ways,(w-land.xy)/land.zw); float e=.05,a=wave(w),near=den+inside>.5?0.:1.-smoothstep(.45,.95,m.b); vec3 k=normalize(vec3((a-wave(w+vec2(e,0.)))*.55,1.,(a-wave(w+vec2(0.,e)))*.55)); float s=lit(at3,vec3(0.,1.,0.)),fr=.05+.95*pow(1.-max(dot(k,V),0.),4.); vec3 deep=mix(vec3(.03,.20,.34),vec3(.16,.50,.50),near),h=normalize(sun+V);
    float net=abs(ns(w*2.3+vec2(clock*.16,clock*.05))-ns(w*2.3+vec2(4.-clock*.12,9.+clock*.09))); float c1=1.-smoothstep(.0,.07,net); float foam=smoothstep(.62,.80,near+.16*sin(near*22.-clock*1.3)+(ns(w*7.+clock*.2)-.5)*.35);
    c=deep*(.5+.65*s)*key3+c1*vec3(.10,.17,.16)*(.4+.6*s)+mix(vec3(.55,.78,.95),vec3(.9,.95,.85),.3)*fr*.6*day.z+vec3(1.,.95,.8)*pow(max(dot(k,h),0.),260.)*2.5*s; c=mix(c,vec3(.82,.92,.88)*(.45+.55*s),foam*.75); return sqrt(max(c*mix(1.,day.y,.5),0.)); }
  else if(stuff==7){ float y=uv.y>2.5?-1.:1.; vec2 a=vec2(uv.x,uv.y-(y<0.?4.:0.)); n=normalize(vec3(a.x,y*sqrt(max(0.,1.-dot(a,a))),a.y)); wrap=.35; c*=.74+.52*ns(vec2(at3.x+at3.y*.7,at3.z-at3.y*.6)*13.); thru=.32*pow(max(dot(-V,sun),0.),2.)+.06; c*=mix(vec3(.84,.96,.92),vec3(1.18,1.05,.80),who); }
  else if(stuff==8){ float t=ns3(w*2.6+at3.y*3.1+uv.x),b=ns(vec2(at3.y*13.+t*4.,uv.x)),k=ns(w*17.+at3.y*13.); c*=.66+.46*t+.16*(b-.5)+.20*(k-.5); c*=mix(.72,1.08,smoothstep(-.3,.9,n.y)); c=mix(c,(uv.y>.5?vec3(.70,.80,.95):vec3(.16,.25,.07)*(.7+.6*k))*tint*tint,smoothstep(uv.y>.5?.35:.55,uv.y>.5?.7:.95,n.y)*(uv.y>.5?1.:smoothstep(.42,.66,t)*.8*(1.-den))); }
  else if(stuff==1){ float l=fract(uv.y*4.2),t=ns3(uv*1.7+3.); c*=.93+.12*t; c*=mix(.72,1.,smoothstep(.0,.10,l)*smoothstep(1.,.95,l)); c*=1.-.10*ns(vec2(uv.x*9.,uv.y*.9)); }
  else if(stuff==2){ float g=ns(vec2(uv.x*2.,uv.y*17.))*.6+ns(vec2(uv.x*5.,uv.y*43.))*.4; c*=.74+.46*g; }
  else if(stuff==3){ vec2 q=vec2(uv.x*3.2,uv.y); float t=h2(vec2(floor(q.x+floor(q.y)*.5),floor(q.y))),x=fract(q.x+floor(q.y)*.5); c*=.80+.34*t; c*=mix(.70,1.,smoothstep(.0,.07,x)*smoothstep(1.,.93,x)); c*=.90+.18*ns3(uv*2.3); spec=.10; }
  else if(stuff==4){ vec3 r=reflect(-V,n); float f=.08+.92*pow(1.-max(dot(n,V),0.),3.); vec3 in1=c*.55; c=mix(in1,vec3(.50,.72,.90)*day.z,.30+.5*f); float st=fract((uv.x+uv.y*.6)*1.1); c+=vec3(.30,.34,.34)*day.z*(smoothstep(.30,.33,st)*smoothstep(.52,.49,st)+.6*smoothstep(.58,.60,st)*smoothstep(.66,.64,st)); c+=vec3(1.,.62,.22)*(1.-smoothstep(.5,.85,day.y))*.9; spec=.5; }
  else if(stuff==5){ vec2 q=uv*vec2(3.1,6.2); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float j=smoothstep(.0,.09,f.x)*smoothstep(.0,.14,f.y); c*=mix(.58,.84+.34*h2(floor(q)),j)*(.9+.2*ns(uv*14.)); }
  else if(stuff==6){ c*=.94+.10*ns3(uv*3.); spec=.35; }
  else if(stuff==9){ float g=ns(vec2(uv.x*9.,uv.y*2.3)); c*=.60+.66*g; }
  else if(stuff>9){ float big=ns3(w*.35),fine=ns(w*13.);
    if(stuff==10){ vec2 q=w*vec2(2.,2.)+.12*vec2(ns(w*1.7),ns(w*1.7+9.)); q.x+=.5*mod(floor(q.y),2.); q.x*=.75; vec2 i=floor(q),f=fract(q); float j=smoothstep(.0,.07,f.x)*smoothstep(1.,.93,f.x)*smoothstep(.0,.07,f.y)*smoothstep(1.,.93,f.y); c*=mix(.56,.86+.24*h2(i),j)*(.88+.16*big+.12*(fine-.5)); c=mix(c,vec3(.17,.24,.09)*tint*tint,(1.-j)*smoothstep(.45,.7,big)*.5); }
    else if(stuff==11){ float b=uv.x*4.,i=floor(b),f=fract(b); c*=(.80+.30*h2(vec2(i,floor(uv.y*.33+h2(vec2(i,3.))*3.))))*mix(.45,1.,smoothstep(.0,.07,f)*smoothstep(1.,.93,f))*(.82+.34*ns(vec2(uv.x*31.,uv.y*2.1))); }
    else { c=vec3(.70,.80,.95)*tint*tint*(.92+.12*big+.05*(fine-.5)); spec=.04; }
    float slope=1.-smoothstep(.62,.90,n.y); vec3 e=vec3(.20,.125,.075)*tint*tint*(.7+.6*ns3(w*3.+at3.y*4.)); c=mix(c,e,slope); }
  vec3 raw2=c; float s=lit(at3,n),cloud=den>.5?1.:mix(.62,1.,smoothstep(.34,.60,ns3(w*.085+vec2(clock*.006,clock*.004)))),d=dot(n,sun); s*=cloud; d=max((d+wrap)/(1.+wrap),0.)*s; float up=n.y*.5+.5;
  vec3 amb=mix(vec3(.27,.25,.20),vec3(.30,.38,.47),up)*amb3,key=vec3(1.38,1.20,.88)*key3*day.y; if(stuff==1||stuff==6) amb*=1.42; c*=(amb+key*d)*mix(1.,shade1,.75)+key*vec3(.55,.75,.25)*thru*s; if(lantern.w>0.){ vec3 l=lantern.xyz-at3; float q=dot(l,l); c+=raw2*vec3(1.30,.86,.50)*lantern.w*(1.15-.75*min(1.,dot(raw2,vec3(.35,.45,.2))*1.25))*(.35+.65*max(dot(n,l)/sqrt(q+.01),0.))/(1.+q*.16)*mix(1.,shade1,.8); } vec3 hh=normalize(sun+V); c+=key*pow(max(dot(n,hh),0.),42.)*spec*s; c+=c*pow(1.-max(dot(n,V),0.),3.)*.22*s; return sqrt(max(c*mix(2.1,1.,day.y),0.)); }
#else
vec3 crafted(vec3 c,vec3 n,vec3 V,int stuff){ float s=sh*(.74+.26*n.y+.10*n.z);
  if(pal>-9.){ vec4 m=texture(ways,(at3.xz-land.xy)/land.zw); if(pal>-7.5) return m.rgb*(.25+.75*sh)*(.72+.24*n.y); if(pal<-7.5) return (uv.x>1.?vec3(.62,.82,.9):vec3(.30,.60,.78))*tones[0].g/.65; float a=max(m.r,m.g); c=mix(c,mix(tones[1],tones[2],m.g/(m.r+m.g+.001)),smoothstep(.42,.56,a)); c=mix(c,vec3(.66,.52,.42)*tones[0].g/.65,smoothstep(.42,.56,m.a)); c=mix(c,tones[1]*vec3(.86,.80,.66),smoothstep(.2,.5,m.b)); c=mix(vec3(.50,.38,.28)*tones[0].g/.65,c,smoothstep(.72,.93,n.y)); return c*sh*(.9+.1*n.y); }
  if(stuff==4) return mix(c,vec3(.8,.9,1.),.2)*s;
  return c*s; }
#endif
#if DAY>1
// a small drawing seen from close by: every colour spreads softly and the strongest one wins, so that steps become curves; hill is the slope of its light and dark
vec3 smoothed(vec2 uv,uint mid,vec3 here,float w,out vec2 hill){ vec2 p=uv-.5,z=floor(p+.5),f=p-z; ivec2 o=ivec2(z),lo=ivec2(0),hi=ivec2(2047); bool own=pal>-.1; if(own){ lo=ivec2(floor(uv))/8*8; hi=lo+7; } hill=vec2(0.); uint J[9]; bool flatly=true; uint row=own?uint(pal)*16u:0u;
  for(int k=0;k<9;k++){ ivec2 e=clamp(o+ivec2(k%3-1,k/3-1),lo,hi); uint j=own?texelFetch(bg,e,0).r:texelFetch(atlas,e,0).r; if(j!=0u) j+=row; J[k]=j; if(j!=mid) flatly=false; } if(flatly) return here;
  vec3 C[9]; float G[9]; vec3 av=vec3(0.); vec2 qs=vec2(0.); float all=0.; vec3 gx=exp(-(vec3(-1.,0.,1.)-f.x)*(vec3(-1.,0.,1.)-f.x)*1.9),gy=exp(-(vec3(-1.,0.,1.)-f.y)*(vec3(-1.,0.,1.)-f.y)*1.9);
  for(int k=0;k<9;k++){ uint j=J[k]; if(j==0u){ G[k]=0.; C[k]=vec3(0.); continue; } int a=k%3,b=k/3; float g=gx[a]*gy[b]; vec2 q=vec2(a-1,b-1)-f; vec3 c=j==mid?here:texelFetch(colors,ivec2(int(j),0),0).rgb; C[k]=c; G[k]=g; qs+=q*g; av+=c*g; all+=g; hill+=q*g*dot(c,vec3(.3,.59,.11)); }
  av/=max(all,.001); hill=(hill-qs*dot(av,vec3(.3,.59,.11)))/max(all,.001); if(w>1.39) return av; float one=-1.,two=-1.; vec3 a=av,b=av;
  int ax=f.x<0.?-1:1,ay=f.y<0.?-3:3; ivec4 K=ivec4(4,4+ax,4+ay,4+ax+ay); for(int i=0;i<4;i++){ int k=K[i]; if(G[k]<=0.||i>0&&J[k]==J[4]||i>1&&J[k]==J[K[1]]||i>2&&J[k]==J[K[2]]) continue; float s=0.; vec3 m=vec3(0.); for(int n=0;n<9;n++){ vec3 e=C[n]-C[k]; float t=G[n]*max(0.,1.-dot(e,e)*70.); s+=t; m+=C[n]*t; } m/=s; s*=1.12-.16*dot(C[k],vec3(.3,.59,.11)); vec3 e=m-a; if(s>one){ if(dot(e,e)>.003){ two=one; b=a; } one=s; a=m; } else if(s>two&&dot(e,e)>.003){ two=s; b=m; } }
  float edge=two<0.?1.:clamp((one-two)/max(all,.001)/max(w*1.1,.05)*.5+.5,0.,1.); vec3 c=mix(b,a,edge); return mix(c,av,smoothstep(.7,1.4,w)); }
// daylight that falls through the windows of a room
float daylight(vec3 p,vec3 n){ float s=0.; for(int i=0;i<many;i++){ float t=p.z-paneat[i]; if(t<.02||t>7.) continue; vec2 q=vec2(p.x-.42*t,p.y+.80*t); vec4 r=panes[i]; float e=.03+.05*t; vec2 a=smoothstep(r.xy-e,r.xy+e,q)*(1.-smoothstep(r.zw-e,r.zw+e,q)); float w=r.z-r.x,bars=w>.7?1.-.55*(1.-smoothstep(.0,.05+e*.5,abs(q.x-(r.x+r.z)*.5)-.02)):1.; s+=a.x*a.y*bars/(1.+t*.22); } return s*max(dot(n,vec3(-.31,.59,-.74))*1.5,0.); }
#endif
float grid(){ ivec2 b=ivec2(gl_FragCoord.xy)&3; return (float((b.x*8+b.y*4+((b.x^b.y)&1)*2+(b.x&b.y&1)*7+((b.x>>1)^(b.y>>1))*3)%16)+.5)/16.; }
void main(){
  if(pal<-1.5&&pal>-2.5){ o=vec4(0.,0.,0.,(1.-al)*(1.-clamp((dist-fog.x)/(fog.y-fog.x),0.,1.))); return; }
  // whatever stands between the camera and the character opens up around the character
  if(hero.w>0.){ vec3 ax=hero.xyz-from; float t=dot(at3-from,ax)/dot(ax,ax); if(t<.94&&at3.y>hero.y-.15){ float r=length(at3-from-ax*t)/(hero.w*max(t,.02)); if(r<1.){ if(grid()>smoothstep(.55,1.,r)*.95+.04) discard; } } }
  bool made=pal<-4.5&&pal>-9.||pal<-32777.; int stuff=pal<-32777.?int(-pal-10.+.5)>>15:0; if(veil>0.&&grid()<veil) discard;
  vec2 hill=vec2(0.); ivec2 q=ivec2(floor(uv)); uint i; vec3 c; bool soft=false;
  if(made&&pal>-9.){ i=1u; c=tones[0]; }
  else if(pal<-9.){ int k=int(-pal-10.+.5); c=vec3(float(k&31),float(k>>5&31),float(k>>10&31))/31.*tint; i=1u; }
  else { if(pal<-2.5) i=uint(uv.x+base+.5);
  else if(pal<-.5) i=texelFetch(atlas,q,0).r;
  else if(pal<15.5){ i=texelFetch(bg,q,0).r; if(i!=0u) i+=uint(pal)*16u; }
  else { i=texelFetch(obj,q,0).r; if(i!=0u) i+=uint(pal)*16u; }
  if(i==0u) discard;
  c=texelFetch(colors,ivec2(int(i),0),0).rgb;
#if DAY>1
  if(pal<-.5&&pal>-1.5||pal>-.1&&pal<15.5){ c=smoothed(uv,i,c,max(fwidth(uv.x),fwidth(uv.y)),hill); }
#endif
  if(DAY>0&&(pal>15.5||DAY<2&&pal>-.9)){ vec2 p=uv-.5,f=fract(p); ivec2 z=ivec2(floor(p)),lo=ivec2(0),hi=ivec2(2047); if(pal>-.1){ lo=q/8*8; hi=lo+7; } f=smoothstep(0.,1.,f); vec3 t=vec3(0.); for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1),e=clamp(z+o,lo,hi); uint j=pal<-.1?texelFetch(atlas,e,0).r:pal<15.5?texelFetch(bg,e,0).r:texelFetch(obj,e,0).r; if(j!=0u&&pal>-.1) j+=uint(pal)*16u; vec3 g=j==0u?c:texelFetch(colors,ivec2(int(j),0),0).rgb; t+=g*(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y); } c=t; }
  if(DAY>0&&!made&&pal<.5&&film>0.){ const vec3 Y=vec3(.3,.59,.11); float g=clamp((c.g-max(c.r,c.b))*6.,0.,1.); c=mix(c,tones[0]/dot(tones[0],Y)*dot(c,Y)*.97,g*.8*film); }
  }
  if(DAY>0){
    vec3 n=normalize(cross(dFdx(at3),dFdy(at3))),V=normalize(from-at3); if(dot(n,V)<0.) n=-n; if(made){ o=vec4(mix(mix(crafted(c,n,V,stuff),sky,clamp((dist-fog.x)/(fog.y-fog.x),0.,1.)),vec3(fade.x),fade.y),1.); return; } bool sheet=pal<-3.5&&pal>-4.5,doll=pal<-9.||sheet; float round=doll?.45:1.;
    float gleam=0.;
#if DAY>1
    if(pal<-.5&&pal>-1.6||pal>-.1&&pal<15.5){ float m=pal>-.1?0.:-pal-1.; vec2 w=at3.xz; if(m>.05&&m<.25&&(c.b>c.r+.06&&(m<.15||c.r<c.b*.55)||c.g<c.r*.5)) m=.3; if(m>.35&&m<.45&&c.r>c.g*1.9&&c.r>.62){ o=vec4(sqrt(molten(w)),1.); return; } vec3 px=dFdx(at3),py=dFdy(at3); vec2 ux=dFdx(uv),uy=dFdy(uv); float det=ux.x*uy.y-ux.y*uy.x,near=1.-smoothstep(.35,1.1,max(fwidth(uv.x),fwidth(uv.y)));
      if(abs(det)>1e-9){ vec3 T=normalize((px*uy.y-py*ux.y)/det),B=normalize((py*ux.x-px*uy.x)/det); n=normalize(n-(T*hill.x+B*hill.y)*(m>.25&&m<.35?1.2:3.2)*near); }
      if(m>.05&&m<.15){ float l=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(1.16,.96,.70)*l*.98,.45*smoothstep(.12,.30,c.r-c.b)*smoothstep(1.06,1.,c.g/max(c.r,.01))); float g=ns(vec2(w.x*2.2,w.y*46.))*.6+ns(vec2(w.x*5.,w.y*90.))*.4,k=ns3(w*.8); c*=1.+(g-.5)*.20*near+(k-.5)*.14; gleam=.34; }
      else if(m>.15&&m<.25){ float k=ns3(w*1.1+9.); c*=.97+.07*k; c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.06); gleam=.55; }
      else if(m>.25){ float g=ns(w*38.)*.6+ns(w*71.+5.)*.4; c*=1.+(g-.5)*.30*near; }
      else { c*=.97+.06*ns3(vec2(w.x+w.y,at3.y)*3.); gleam=.16; } }
#endif
    vec3 raw=c; c=pow(c,vec3(2.)); if(!doll&&inside<.5) c=leaf(c); if(inside>.5&&!doll) c*=1.-.30*smoothstep(.55,1.,dot(c,vec3(.3,.59,.11))); if(!doll&&inside<.5&&c.g>c.r*1.05&&c.g>c.b*1.1&&who!=.5) c*=mix(vec3(.66,.92,1.45),vec3(1.28,1.05,.62),who); if(!doll&&inside<.5&&n.y>.97&&c.g>c.r&&c.g>c.b){ vec2 gp=at3.xz-land.xy; float m=ns(gp*.45)*.6+ns(gp*1.7)*.4; c*=mix(vec3(.80,.86,.80),vec3(1.16,1.10,.96),m)*(.93+.14*ns(gp*vec2(19.,9.))); } float d=max(dot(n,sun),0.),s=lit(at3,n); d=mix(d*.9+.12,d,round)*s; if(sheet) d=.72*mix(.45,1.,s); float up=n.y*.5+.5;
    vec3 amb=mix(vec3(.30,.29,.28),vec3(.30,.37,.49),up)*amb3,key=vec3(1.22,1.07,.80)*key3*day.y;
    vec2 lp=at3.xz-land.xy; if(inside<.5&&pal>-.9&&n.y>.97&&c.b>c.r&&lp.x>0.&&lp.y>0.&&lp.x<land.z&&lp.y<land.w&&texelFetch(wet,ivec2(lp),0).r>.9){
      vec2 p=at3.xz; float e=.05,w=wave(p); vec3 m=normalize(vec3((w-wave(p+vec2(e,0.)))*.5,1.,(w-wave(p+vec2(0.,e)))*.5)); float fr=.06+.94*pow(1.-max(dot(m,V),0.),4.); vec3 deep=mix(c,vec3(.02,.20,.38),.55); vec3 h=normalize(sun+V);
      c=deep*(.55+.6*s)+vec3(.55,.78,.95)*fr*.75*day.z*mix(vec3(1.),key3,.8)+vec3(1.,.95,.8)*pow(max(dot(m,h),0.),220.)*2.2*s*day.z+vec3(.06,.10,.11)*day.z*smoothstep(.35,.8,w); }
    else { if(lantern.w>0.){ vec3 l=lantern.xyz-at3; amb+=vec3(1.30,.86,.50)*lantern.w*.8/(1.+dot(l,l)*.16); } 
#if DAY>1
      if(many>0){ amb+=vec3(1.55,1.32,.92)*daylight(at3,n)*.85; for(int i=0;i<many;i++){ vec4 r=panes[i]; if(abs(at3.z-paneat[i])<.14&&at3.x>r.x&&at3.x<r.z&&at3.y>r.y&&at3.y<r.w&&raw.b>.68&&raw.g>.5&&n.z>.5) amb+=vec3(.9,.95,1.)*1.1; } }
#endif
      c*=(amb+key*d)*mix(1.,sh,.55); c+=pow(c,vec3(1.))*pow(1.-max(dot(n,V),0.),3.)*.18*s; if(gleam>0.){ vec3 h=normalize(sun+V); float f=pow(1.-max(dot(n,V),0.),4.); c+=vec3(1.,.93,.80)*(pow(max(dot(n,h),0.),gleam>.5?70.:26.)*gleam*.24*s+f*gleam*.14); } }
    if(day.w>0.&&!doll&&abs(n.y)<.35&&raw.b>.62&&raw.g>.45&&raw.r<.62&&raw.b>raw.r+.2&&who==.5&&pal>-2.) c=mix(c,vec3(.55,.85,1.15),day.w*.85);
    if(inside>.5){ float hi=max(c.r,max(c.g,c.b)); if(hi>.50) c*=(.50+.48*(1.-exp(-(hi-.50)/.62)))/hi; } c=sqrt(max(c,0.)); }
  else if(made){ vec3 n=normalize(cross(dFdx(at3),dFdy(at3))); if(dot(n,from-at3)<0.) n=-n; c=crafted(c,n,vec3(0.),stuff); }
  else c*=sh;
  c=mix(c,sky,clamp((dist-fog.x)/(fog.y-fog.x),0.,1.));
  o=vec4(mix(c,vec3(fade.x),fade.y),1.-al);
}`;
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

// the same shapes without any colour: laid down first, so that every point of the picture is worked out once
const FIRST = `#version 300 es
precision highp float; precision highp usampler2D; in vec3 at3; uniform vec4 hero; uniform vec3 from; centroid in vec2 uv; flat in float pal; uniform usampler2D bg, atlas; uniform float veil, clock; uniform sampler2D grain;
float ns(vec2 p){ vec2 i=floor(p),q=fract(p); q=q*q*(3.-2.*q); return textureLod(grain,(i+q+.5)/256.,0.).r; }
float grid(){ ivec2 b=ivec2(gl_FragCoord.xy)&3; return (float((b.x*8+b.y*4+((b.x^b.y)&1)*2+(b.x&b.y&1)*7+((b.x>>1)^(b.y>>1))*3)%16)+.5)/16.; }
void main(){ if(pal<-1.5&&pal>-2.5) discard; if(hero.w>0.){ vec3 ax=hero.xyz-from; float t=dot(at3-from,ax)/dot(ax,ax); if(t<.94&&at3.y>hero.y-.15){ float r=length(at3-from-ax*t)/(hero.w*max(t,.02)); if(r<1.){ if(grid()>smoothstep(.55,1.,r)*.95+.04) discard; } } } if(veil>0.&&grid()<veil) discard;
  if(pal<-7.5&&pal>-9.&&uv.x>7.){ vec2 w=at3.xz; float f=ns(w*5.+vec2(0.,-clock*1.3))*.6+ns(w*11.-clock*.9)*.4; if(f<uv.y*.95+.12) discard; } if(pal>-2.5){ ivec2 q=ivec2(floor(uv)); uint i=pal<-.5?texelFetch(atlas,q,0).r:texelFetch(bg,q,0).r; if(i==0u) discard; } }`;
export class Renderer {
  constructor(canvas) {
    this.c = canvas; const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw Error('webgl2');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
    // two ways to paint: plain for rooms and caves, and under the sun
    const make = d => { const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, d < 0 ? FIRST : FS.replace('precision', '#define DAY ' + d + '\n#define inside ' + (d > 1 ? '1.' : '0.') + '\nprecision'))); gl.linkProgram(P); gl.useProgram(P);
      const u = Object.fromEntries(['M', 'eye', 'bg', 'atlas', 'obj', 'colors', 'sky', 'fog', 'fade', 'spin', 'lean', 'hero', 'from', 'base', 'veil', 'tint', 'move', 'sun', 'day', 'L', 'shade', 'wet', 'land', 'clock', 'amb3', 'key3', 'ways', 'tones', 'film', 'rise', 'den', 'lantern', 'panes', 'paneat', 'many', 'L2', 'near1', 'grain', 'cloudy'].map(n => [n, gl.getUniformLocation(P, n)]));
      ['bg', 'atlas', 'obj', 'colors', 'shade', 'wet'].forEach((n, i) => gl.uniform1i(u[n], i)); gl.uniform1i(u.ways, 12); gl.uniform1i(u.near1, 15); gl.uniform1i(u.grain, 13); gl.uniform1i(u.cloudy, 14); return { P, u }; }, ways = [make(0)]; try { ways[1] = make(1); ways[2] = make(2); this.first = make(-1); } catch (e) { console.warn(e); }
    this.under = d => { Object.assign(this, ways[d]); this.light.at = this.u.land; }; Object.assign(this, ways[0]);
    const s = this.now = { sx: 1, sy: 0, mv: [0, 0, 0, 0], a: null }, o2 = gl.uniform2f.bind(gl), o4 = gl.uniform4f.bind(gl), ov = gl.bindVertexArray.bind(gl), de = gl.drawElements.bind(gl), di = gl.drawElementsInstanced.bind(gl); this.light = new Light(gl, sh, VS); this.light.lands = (g, M, mv) => this.ground(g, M, mv, null, 0, true); let on = false; const dv = gl.deleteVertexArray.bind(gl); gl.deleteVertexArray = a => { const l = this.light.list; if (l.some(d => d.a === a)) this.light.list = l.filter(d => d.a !== a); dv(a); }; this.rec = v => on = v;
    gl.uniform2f = (l, x, y) => { if (on && l === this.u.spin) { s.sx = x; s.sy = y; } o2(l, x, y); }; gl.uniform4f = (l, ...v) => { if (on && l === this.u.move) s.mv = v; o4(l, ...v); }; gl.bindVertexArray = a => { s.a = a; ov(a); };
    gl.drawElements = (m, c, t, o) => { if (on) this.light.list.push({ ...s, c, n: 0, at: this.bound }); de(m, c, t, o); }; gl.drawElementsInstanced = (m, c, t, o, n) => { if (on) this.light.list.push({ ...s, c: s.cut, n, at: this.bound }); di(m, c, t, o, n); };
    if (!ways[2]) this.light.plain(); gl.useProgram(this.P);
    const tex = (unit, fmt, w, h, f, t) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); return x; };
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.clouds(); this.tex = tex; this.own = [tex(0, gl.R8UI, 256, 256), tex(1, gl.R8UI, 2048, 2048), tex(2, gl.R8UI, 256, 256), tex(3, gl.RGBA8, 1024, 1)]; this.held = new Map(); this.round = 0; this.raw = de; this.copied = di;
    const vao = () => { const a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); [[0, 3, 0], [1, 2, 12], [2, 3, 20]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib ??= gl.createBuffer()); return { a, b }; };
    this.figures = new Figures(); this.poses = new Map(); this.vao = vao; this.many = []; this.world = vao(); this.actors = vao(); this.quads = 0; this.cap = 0;
    this.tiles = [new Uint8Array(65536), new Uint8Array(65536)]; this.colors = new Uint8Array(4096); this.dyn = new Float32Array(32 * 4096);
    this.yaw = 0; this.pitch = .86; this.zoom = 1; this.chase = false; this.low = .6; this.near = 1; this.raise = 0;   // chase: the camera walks behind the character
    this.eyes = false; this.head = 0; this.turn = 0; this.lookYaw = 0; this.lookPitch = 0; this.step = 0; this.sway = [0, 0]; this.gait = null; this.trod = 0;   // sway: on a slanted walk the squares zigzag, and this puts the character on the straight line between them; gait: the way it then faces
      // first person: head is the way the character faces, look* is the finger's offset
    this.index(150000);      // enough for the largest maps, so that it is never made again on the way
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  }
  // two small pictures that repeat without a seam: plain chance, and three layers of soft clouds
  clouds() { const gl = this.gl; let s = 77777; const R = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) >> 19 & 255, A = Uint8Array.from({ length: 65536 }, R), at = (x, y) => A[(y & 255) * 256 + (x & 255)], soft = (x, y, m, o) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const X = i % m + o, X1 = (i + 1) % m + o, Y = j % m + o, Y1 = (j + 1) % m + o; return (at(X, Y) * (1 - u) + at(X1, Y) * u) * (1 - v) + (at(X, Y1) * (1 - u) + at(X1, Y1) * u) * v; }, B = new Uint8Array(512 * 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const X = (x + .5) / 8, Y = (y + .5) / 8; B[y * 512 + x] = Math.round(soft(X, Y, 64, 0) * .55 + soft(X * 2, Y * 2, 128, 64) * .28 + soft(X * 4, Y * 4, 256, 0) * .17); }
    for (const [unit, n, d] of [[13, 256, A], [14, 512, B]]) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); } }
  index(q) { if (q <= this.cap) return; const gl = this.gl; q = Math.ceil(q * 1.3) + 1024; const a = new Uint32Array(q * 6); for (let i = 0, o = 0, v = 0; i < q; i++, v += 4) { a[o++] = v; a[o++] = v + 1; a[o++] = v + 2; a[o++] = v; a[o++] = v + 2; a[o++] = v + 3; } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW); this.cap = q; }
  drop(many) { const gl = this.gl; for (const g of many) { gl.deleteVertexArray(g.a); if (g.b) gl.deleteBuffer(g.b); gl.deleteBuffer(g.o); if (g.s) gl.deleteBuffer(g.s); } }
  // what was sent to the graphics side stays there while it is used, so that crossing a border sends nothing twice
  hold(key, verts) { const gl = this.gl; let h = this.held.get(key); if (!h) { h = this.vao(); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW); this.index(verts.length / 32); } this.held.delete(key); this.held.set(key, h); h.round = this.round; return h; }
  sweep() { const gl = this.gl; for (const [k, h] of this.held) if (this.round - h.round > 3) { gl.deleteVertexArray(h.a); gl.deleteBuffer(h.b); this.held.delete(k); } }
  // a map's own mesh: whole, or in blocks with a rest
  lay(m) { if (!m.blocks) return null; const h = this.hold(m.verts, m.verts), r = m.rest?.length ? this.hold(m.rest, m.rest) : null; return { a: h.a, list: m.blocks.list, rest: r && { a: r.a, n: m.rest.length / 32 } }; }
  // is any of this box inside what the matrix shows?
  sees(M, b, mv, room = 1) { for (let p = 0; p < 6; p++) { const r = p >> 1, s = p & 1 ? -1 : 1, k = r === 2 ? 1 : room, f = i => s * M[i * 4 + r] + k * M[i * 4 + 3]; let t = f(3); for (let i = 0; i < 3; i++) { const c = f(i); t += c * ((c > 0 ? b[i + 3] : b[i]) + mv[i]); } if (t < 0) return false; } return true; }
  // the blocks in sight, side by side ones in one go
  ground(g, M, mv, eye, reach, sun) { const gl = this.gl; let from = 0, n = 0; const out = () => { if (n) this.raw(gl.TRIANGLES, n * 6, gl.UNSIGNED_INT, from * 24); n = 0; }; gl.bindVertexArray(g.a);
    for (const b of g.list) { if (eye) { const x = Math.max(b.b[0] + mv[0] - eye[0], 0, eye[0] - b.b[3] - mv[0]), z = Math.max(b.b[2] + mv[2] - eye[2], 0, eye[2] - b.b[5] - mv[2]); if (x * x + z * z > reach * reach) continue; } if (!this.sees(M, b.b, mv)) continue; const c = sun && !this.sees(M, b.b, mv, this.tight ? .3 : .5) ? b.big : b.n; if (n && b.from === from + n) n += c; else { out(); from = b.from; n = c; } } out();
    if (g.rest) { gl.bindVertexArray(g.rest.a); this.raw(gl.TRIANGLES, g.rest.n * 6, gl.UNSIGNED_INT, 0); } }
  stand(inst) { const gl = this.gl; return (inst || []).map((g, of) => ({ ...g, of })).filter(g => g.verts.length && g.pos.length).map(g => { const all = g.verts.length / 32, held = g.shared ? this.hold(g.shared, g.verts) : null, { a, b } = this.vao(); if (held) { gl.deleteBuffer(b); gl.bindBuffer(gl.ARRAY_BUFFER, held.b); [[0, 3, 0], [1, 2, 12], [2, 3, 20]].forEach(([l, n, o]) => gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o)); } else gl.bufferData(gl.ARRAY_BUFFER, g.verts, gl.STATIC_DRAW); const o = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 12, 0); gl.vertexAttribDivisor(3, 1); this.index(all);
    return { a, b: held ? null : b, o, s: g.base ? gl.createBuffer() : null, quads: g.near ?? all, pos: g.pos, of: g.of, at: null, spin: !!g.spin, old: g.old, base: g.base ?? all, leafy: !!g.base, lod: g.last ? g : null, shade: g.shade ?? [0, g.base], lean: g.base + Math.round(((g.near ?? all) - g.base) * (g.shared ? .3 : 0)), buf: new Float32Array(g.pos.length), n: 0 }; }); }
  // a map of the land around goes to the graphics side in steps, one a picture: says which step comes next, or none
  send(p, step) {
    const gl = this.gl, m = p.e.mesh, o = p.e.T;
    if (step === 0) { p.g = { ...this.vao(), r: this.vao(), rest: 0, tx: [], many: [], col: new Uint8Array(4096).fill(255) }; this.index(m.count / 4); gl.bindBuffer(gl.ARRAY_BUFFER, p.g.b); gl.bufferData(gl.ARRAY_BUFFER, m.verts.byteLength, gl.STATIC_DRAW); p.g.sent = 0; return step + 1; }
    if (step === 1) { const n = Math.min(m.verts.length, p.g.sent + 5e5); gl.bindBuffer(gl.ARRAY_BUFFER, p.g.b); gl.bufferSubData(gl.ARRAY_BUFFER, p.g.sent * 4, m.verts.subarray(p.g.sent, n)); p.g.sent = n; return n < m.verts.length ? step : step + 1; }
    if (step === 2) { const px = new Uint8Array(65536), t0 = this.tex(0, gl.R8UI, 256, 256); this.unpack(o.tiles, 0, px); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RED_INTEGER, gl.UNSIGNED_BYTE, px); const t1 = this.tex(1, gl.R8UI, m.atlasW, m.rows); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.atlasW, m.rows, gl.RED_INTEGER, gl.UNSIGNED_BYTE, m.atlas); p.g.tx = [t0, t1, null, this.tex(3, gl.RGBA8, 1024, 1)]; p.g.wet = this.light.water(p.e.map); p.g.ways = this.wayTex(m.ways); this.bind(this.own); return step + 1; }
    if (step === 3) { p.g.many = this.stand(m.inst); return step + 1; }
    p.field = this.light.field(p); return 0; }
  // what of it lies on its own squares has changed
  trim(p) { const gl = this.gl, g = p.g; gl.bindVertexArray(g.r.a); gl.bindBuffer(gl.ARRAY_BUFFER, g.r.b); g.rest = p.rest.length / 32; gl.bufferData(gl.ARRAY_BUFFER, p.rest, gl.STATIC_DRAW); this.index(g.rest); p.rest = null; g.many.forEach(q => { q.pos = p.stands[q.of]; q.at = null; });
    g.land = p.blocks ? { a: g.a, list: p.blocks, rest: g.rest && { a: g.r.a, n: g.rest } } : { a: g.a, list: p.whole ? [{ b: [0, -30, 0, p.W, 60, p.H], from: 0, n: p.e.mesh.count / 4, big: p.e.mesh.count / 4 }] : [], rest: g.rest && { a: g.r.a, n: g.rest } }; }
  forget(p) { const gl = this.gl, g = p.g; if (!g) return; this.drop(g.many); for (const v of [g, g.r]) { gl.deleteVertexArray(v.a); gl.deleteBuffer(v.b); } const lost = l => l.g && (l.g === g.land); this.light.list = this.light.list.filter(l => !lost(l)); for (const t of [...g.tx, g.wet?.t, g.ways]) if (t) gl.deleteTexture(t); p.g = null; p.field = null; this.round++; this.sweep(); this.bind(this.own); }
  bind([bg, atlas, , colors]) { const gl = this.gl; this.bound = atlas; [[0, bg], [1, atlas], [3, colors]].forEach(([u, t]) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); }); }
  setWorld(m) {
    const gl = this.gl; this.round++; this.land = this.lay(m); this.quads = m.count / 4; if (!this.land) { gl.bindVertexArray(this.world.a); gl.bindBuffer(gl.ARRAY_BUFFER, this.world.b); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW); this.index(this.quads); }
gl.activeTexture(gl.TEXTURE1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, m.atlasW || 1024, Math.min(m.atlasW || 1024, m.rows || 16), gl.RED_INTEGER, gl.UNSIGNED_BYTE, m.atlas);
    // repeated objects: one mesh each, drawn at many places
    if (this.ways) gl.deleteTexture(this.ways); this.ways = this.wayTex(m.ways); this.light.list = []; this.drop(this.many); this.many = this.stand(m.inst);
  }
  paths(t) { if (!t) return; const gl = this.gl; gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, t); }
  wayTex(m) { if (!m) return null; const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, m.W, m.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  unpack(src, off, out) { for (let t = 0; t < 1024; t++) { const X = (t & 31) * 8, Y = (t >> 5) * 8; for (let y = 0; y < 8; y++) { const d = (Y + y) * 256 + X, s = off + t * 32 + y * 4; for (let x = 0; x < 4; x++) { const b = src[s + x]; out[d + x * 2] = b & 15; out[d + x * 2 + 1] = b >> 4; } } } }
  draw(w, stand, pad) {
    const gl = this.gl, C = this.c, W = C.width, H = C.height, col = this.colors;
    // live tiles and palette
    this.unpack(w.u8, w.vram, this.tiles[0]); this.unpack(w.u8, w.vram + 0x10000, this.tiles[1]);
    gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RED_INTEGER, gl.UNSIGNED_BYTE, this.tiles[0]);
    gl.activeTexture(gl.TEXTURE2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RED_INTEGER, gl.UNSIGNED_BYTE, this.tiles[1]);
    for (let i = 0; i < 512; i++) { const c = w.dv.getUint16(w.pal + i * 2, true); col[i * 4] = (c & 31) * 8.226; col[i * 4 + 1] = (c >> 5 & 31) * 8.226; col[i * 4 + 2] = (c >> 10 & 31) * 8.226; col[i * 4 + 3] = 255; }
    const S = this.scene = w.map.outdoor && w.near ? w.near.pieces : null, O = S ? w.near.at : { x: 0, y: 0 }, high = S ? (x, z, e) => w.near.height(x, z, e) : (x, z, e) => w.heightAt(x, z, e), roof = S ? (x, z) => w.near.top(x, z) : (x, z) => w.topAt(x, z), camx = w.cam.px + O.x * 16, camy = w.cam.py + O.y * 16;
    // sky follows the time of day: compare the live palette with the untinted one
    const raw = w.map.T.rgb; let a = [0, 0, 0], b = [1, 1, 1]; for (let i = 1; i < 208; i++) for (let k = 0; k < 3; k++) { a[k] += col[i * 4 + k] / 8.226; b[k] += raw[i] >> k * 5 & 31; }
    // the next map has colours of its own: what they say about the time of day goes over little by little
    { const t = w.map.T.L, e = w.near?.epoch, d = this.dusk ??= { add: [0, 0, 0], was: [1, 1, 1] }; if (d.t !== t) { d.add = d.e === e && S ? d.was.map((v, k) => v - a[k] / b[k]) : [0, 0, 0]; d.t = t; d.e = e; } for (let k = 0; k < 3; k++) { a[k] += d.add[k] * b[k]; d.was[k] = a[k] / b[k]; if (!this.twice) d.add[k] *= .96; } }
    (w.extra ?? []).forEach((rgb, n) => { for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) col[(512 + n * 16 + i) * 4 + k] = Math.min(255, (rgb[i] >> k * 5 & 31) * 8.226 * Math.min(1, a[k] / b[k])); });     // people too far away for the game to have their colours loaded
    gl.activeTexture(gl.TEXTURE3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, col);
    const mood = this.light.air(MOODS[w.map.mood], w), sunny = this.sunny = mood && (w.map.outdoor || mood.inside) && this.light.level < 4 ? 1 : 0; this.under(sunny && mood.inside ? 2 : sunny); const base = w.map.indoor ? [.05, .05, .07] : sunny ? mood.low : [.62, .84, .95], sky = base.map((v, k) => Math.min(1, v * Math.min(1.15, a[k] / b[k])));
    // camera
    const sway = this.sway, cx = (camx + sway[0]) / 16 + 7.5 + pad, cz = (camy + sway[1]) / 16 + 5.5 + pad, asp = W / H, fp = this.eyes, ch = this.chase && !fp, fov = fp ? (asp < 1 ? 1.3 : 1.0) : ch ? (asp < 1 ? 1.02 : .82) : .62, f = 1 / Math.tan(fov / 2);
    if (fp) { const want = this.head, gap = Math.atan2(Math.sin(want - this.turn), Math.cos(want - this.turn)); this.turn = Math.abs(gap) < .01 ? want : this.turn + gap * .22; }
    const yaw = fp ? this.turn + this.lookYaw : this.yaw, pz = this.fit ? cz : cz - .5;      // pz: the camera turns round the character itself
    const span = asp < 1 ? 11.5 : 16.5, d = span / 2 / Math.tan(fov / 2) / asp / this.zoom * (asp < 1 ? 1 : 1.02), dist = this.fit ? this.fit / 2 / Math.tan(fov / 2) + this.fit / 2 : ch ? 6.2 / this.near : Math.min(34, Math.max(7, d)); let far3 = dist, pitch = fp ? .06 + this.lookPitch : ch ? this.low : this.pitch;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), ground = high(cx + .5, cz + .4, w.myLevel), gy = this.gy = this.gy === undefined || Math.abs(this.gy - ground) > 4 ? ground : this.gy + (ground - this.gy) * .12;
    // never let a hill, a house or a wall swallow the camera: climb over it, gently
    if (ch) { let need = 0; if (w.map.outdoor) for (let k = 1; k <= 16; k++) { const s = k / 16 * dist, X = cx + sy * s, Z = pz + cy * s, top = roof(X, Z) - gy - .9; if (top > 0 && s > .7) need = Math.max(need, Math.min(top > 3.7 ? 1.4 : 1.02, Math.atan2(top, s))); } this.raise += (Math.max(0, need - pitch) - this.raise) * .09; pitch += this.raise;
      // still something in the way (a tower): come closer instead
      let free = dist; if (w.map.outdoor) for (let s = 1; s <= dist * Math.cos(pitch); s += .25) if (roof(cx + sy * s, pz + cy * s) > gy + .95 + Math.tan(pitch) * s + .15) { free = Math.max(roof(cx + sy * s, pz + cy * s) - gy > 4.6 ? 3 : 4.2, (s - .45) / Math.cos(pitch)); break; } this.reach = this.reach === undefined ? free : this.reach + (free - this.reach) * (free < this.reach ? .3 : .06); far3 = this.reach; }
    const cp = Math.cos(pitch), sp = Math.sin(pitch), hy = ch ? .95 : .6, walked = this.trod / 16, eye = fp ? [cx, gy + 1.12 + Math.sin(walked * Math.PI * 2) * .025, cz - .5] : [cx + sy * cp * far3, sp * far3 + hy + gy, pz + cy * cp * far3];
    const z = [sy * cp, sp, cy * cp], x = [cy, 0, -sy], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], dot = v => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
    const V = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, dot(x), dot(y), dot(z), 1]), n = fp ? .06 : ch ? .2 : 1, far = 90;
    const Pm = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + n) / (n - far), -1, 0, 0, 2 * far * n / (n - far), 0]);
    const li = this.light, glow = [0, 1, 2].map(k => Math.min(1.1, a[k] / b[k])), bright = (glow[0] + glow[1] + glow[2]) / 3, /* the game darkens its own colours in the evening: the light must not do it a second time */ dim = Math.max(0, 1 - bright), lamp = Math.max(.55, 1 - dim * .9), fill = mood ? mood.amb.map(v => v * (1 + dim * 1.9)) : 0, bl = w.reg(0x50) >> 6 & 3, fade2 = [bl === 2 ? 1 : 0, bl >= 2 ? Math.min(16, w.reg(0x54) & 31) / 16 : 0]; this.bound ??= this.own[1];
    if (sunny) { li.size(W, H); const ahead = fp ? 10 : 5, things = S ? S.filter(n => n.ready && !n.next).map(n => ({ land: n.g.land, many: n.g.many, mv: [n.x, n.up, n.y], at: n.g.tx[1], id: n.key })) : [{ land: this.land, world: this.land ? null : this.world.a, n: this.quads, many: this.many, mv: [0, 0, 0], at: this.own[1], id: 'here' }]; for (const t of things) if (t.land) t.land.stamp ??= this.stamp = (this.stamp || 0) + 1;
      li.shadows(cx - sy * ahead, gy, cz - cy * ahead, things, things.map(t => t.id + '/' + (t.land ? t.land.stamp : this.round)).join(), this.own[1], [cy, sy]); li.begin(); } else { li.list = []; gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    gl.viewport(0, 0, ...(sunny ? [li.W, li.H] : [W, H])); gl.clearColor(...sky, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(this.P);
    gl.uniform3f(this.u.sun, ...SUN); gl.uniform4f(this.u.day, 1, lamp, Math.min(1, bright * bright), mood?.night ?? 0); if (mood) { gl.uniform3f(this.u.amb3, ...fill); gl.uniform3f(this.u.key3, ...mood.key); } if (sunny) { gl.uniformMatrix4fv(this.u.L, false, li.L); gl.uniformMatrix4fv(this.u.L2, false, li.L2); } if (!S) li.ground(w.map); gl.uniform3fv(this.u.tones, TONES.flatMap(c => c.map((v, k) => v / 255 * glow[k]))); gl.uniform1f(this.u.film, mood?.warm ?? 0); if (!S) this.paths(this.ways); gl.uniform1f(this.u.rise, 0); gl.uniform1f(this.u.den, mood?.den ?? 0); { const P = (mood?.inside && w.map.ready?.wins || []).slice(0, 8); gl.uniform1i(this.u.many, P.length); if (P.length) { const a = new Float32Array(32), z = new Float32Array(8); P.forEach((p, i) => { a.set(p.slice(0, 4), i * 4); z[i] = p[4]; }); gl.uniform4fv(this.u.panes, a); gl.uniform1fv(this.u.paneat, z); } } this.tight = !!mood?.den; gl.uniform4f(this.u.lantern, cx, gy + 1.5, cz + .1, mood?.lantern ?? 0); const clock = performance.now() / 1000 % 9000; gl.uniform1f(this.u.clock, clock);
    gl.uniformMatrix4fv(this.u.M, false, mul(Pm, V)); gl.uniform3fv(this.u.eye, eye); gl.uniform3fv(this.u.sky, sky); // the haze only softens the far end of the map: nothing within reach of the eye comes and goes with it
    const murk = sunny ? mood.murk : 0, f0 = (fp ? 24 : dist + 24) - 13 * murk, f1 = f0 + 42 - 14 * murk;      // in a cave the far end is lost in the dark
    gl.uniform2f(this.u.fog, f0, f1);
    gl.uniform3fv(this.u.from, eye); gl.uniform4f(this.u.hero, cx, gy + .75, cz - .1, fp || this.fit ? 0 : ch ? .9 : 1);
    const bld = w.reg(0x50) >> 6 & 3, by = Math.min(16, w.reg(0x54) & 31) / 16; gl.uniform2f(this.u.fade, bld === 2 ? 1 : 0, bld >= 2 ? by : 0);
    gl.uniform1f(this.u.base, 0); gl.uniform1f(this.u.veil, 0); gl.uniform3f(this.u.tint, ...[0, 1, 2].map(k => Math.min(1.1, a[k] / b[k]))); gl.uniform2f(this.u.spin, fp ? 2 : 1, 0); gl.uniform4f(this.u.move, 0, 0, 0, 0); const PV = mul(Pm, V), spread = g => this.ground(g, PV, this.now.mv, eye, f1), own = () => { if (this.land) { this.now.mv = [0, 0, 0, 0]; this.now.sx = fp ? 2 : 1; this.now.sy = 0; spread(this.land); } else if (!S) { gl.bindVertexArray(this.world.a); gl.drawElements(gl.TRIANGLES, this.quads * 6, gl.UNSIGNED_INT, 0); } };
    // only the repeated objects inside the fog distance, refreshed when the camera has moved
    const reach = f1, here = `${Math.round(cx)},${Math.round(cz)},${Math.round(yaw * 6)},${Math.round(far3)},${Math.round(pitch * 8)},${fp}`;
    gl.uniform4f(this.u.move, 0, 0, 0, 1); 
    const near4 = [[1, .6, .3], [.8, .45, .2], [.6, .3, .15], [.3, .2, .1], [.3, .2, .1]][li.level] ?? [.3, .2, .1];
    const copies = (many, mx = 0, my = 0, mz = 0) => { for (const g of many) { if (g.old && sunny) continue;      // tall grass stands there blade by blade
      if (here !== g.at) { g.at = here; let n = 0; const rows = [[], [], [], [], []]; for (let i = 0; i < g.pos.length; i += 3) { const dx = g.pos[i] + mx - eye[0], dz = g.pos[i + 2] + mz - eye[2], along = -(dx * sy + dz * cy); if (along < -3 || dx * dx + dz * dz > reach * reach || Math.abs(dx * cy - dz * sy) > 5 + along * (fp ? 1.3 : .75) * Math.max(.55, asp)) continue; if (g.leafy) { const far = Math.hypot(dx, dz); rows[far < 9 ? 0 : far < 15 ? 1 : far < 24 ? 2 : far < 38 ? 3 : 4].push(i); n++; continue; } g.buf[n * 3] = g.pos[i]; g.buf[n * 3 + 1] = g.pos[i + 1]; g.buf[n * 3 + 2] = g.pos[i + 2]; n++; } g.n = n; if (g.leafy) { let q = 0; for (const r of rows) for (const i of r) { g.buf[q++] = g.pos[i]; g.buf[q++] = g.pos[i + 1]; g.buf[q++] = g.pos[i + 2]; } g.rows = rows.map(r => r.length); } gl.bindBuffer(gl.ARRAY_BUFFER, g.o); if (n) gl.bufferData(gl.ARRAY_BUFFER, g.buf.subarray(0, n * 3), gl.DYNAMIC_DRAW); }
      if (!g.n) continue; gl.uniform2f(this.u.spin, g.spin ? cy : 1, g.spin ? sy : 0); gl.bindVertexArray(g.a);
      if (!g.leafy) { this.now.cut = g.base * 6; gl.drawElementsInstanced(gl.TRIANGLES, g.base * 6, gl.UNSIGNED_INT, 0, g.n); continue; }
      gl.bindBuffer(gl.ARRAY_BUFFER, g.o); let from = 0; g.rows.forEach((n, k) => { if (!n) return; gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 12, from * 12); const far = g.lod && k > 2 ? g.lod[k > 3 ? 'last' : 'far'] : null; this.copied(gl.TRIANGLES, (far ? far[1] : g.base + Math.round((g.quads - g.base) * (near4[k] ?? .1))) * 6, gl.UNSIGNED_INT, far ? far[0] * 24 : 0, n); from += n; }); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 12, 0);
    } };
    const scene = first => { gl.uniform2f(this.u.spin, fp ? 2 : 1, 0); gl.uniform4f(this.u.move, 0, 0, 0, 0); own(); gl.uniform4f(this.u.move, 0, 0, 0, 1);
    if (!S) copies(this.many);
    // the maps, each in its place. The one the game has on screen shows the game's own pictures and colours as they move; what another shares with it does too,
    // and the rest is dimmed by as much as the colours here are
    else for (const n of S) { const p = n.g; if (!n.ready || n.next) continue; const x0 = n.x, z0 = n.y, x1 = x0 + n.W, z1 = z0 + n.H, mine = n.e.T.ts[1] === w.map.T.ts[1];
      // nothing of it in sight: too far, or all of it behind the camera
      const gx = Math.max(x0 - eye[0], 0, eye[0] - x1), gz = Math.max(z0 - eye[2], 0, eye[2] - z1), ahead = Math.max(...[[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => -((x - eye[0]) * sy + (z - eye[2]) * cy))); if (gx * gx + gz * gz > f1 * f1 || ahead < 0) continue;
      if (!mine && !first) { const raw = n.e.T.rgb; for (let i = 0; i < 208; i++) for (let k = 0; k < 3; k++) p.col[i * 4 + k] = i < 112 ? col[i * 4 + k] : Math.min(255, (raw[i] >> k * 5 & 31) * 8.226 * Math.min(1.1, a[k] / b[k])); }
      this.bind([mine ? this.own[0] : p.tx[0], p.tx[1], null, mine ? this.own[3] : p.tx[3]]); if (!mine && !first) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 1, gl.RGBA, gl.UNSIGNED_BYTE, p.col);
      li.pool(p.wet, x0, z0); this.paths(p.ways); gl.uniform1f(this.u.rise, n.up); gl.uniform1f(this.u.veil, n.veil); gl.uniform2f(this.u.spin, fp ? 2 : 1, 0); gl.uniform4f(this.u.move, x0, n.up, z0, 0); this.now.mv = [x0, n.up, z0, 0]; this.now.sx = fp ? 2 : 1; this.now.sy = 0; spread(p.land); gl.uniform4f(this.u.move, x0, n.up, z0, 1); copies(p.many, x0, n.up, z0); }
    if (S) { this.bind(this.own); gl.uniform1f(this.u.veil, 0); gl.uniform1f(this.u.rise, 0); } };
    // first the bare shapes, then the colours, only where something is really seen
    if (sunny && this.first) { const u = this.u, e = this.first.u; this.u = e; li.at = null; gl.useProgram(this.first.P); gl.uniformMatrix4fv(e.M, false, PV); gl.uniform3fv(e.eye, eye); gl.uniform3fv(e.from, eye); gl.uniform4f(e.hero, cx, gy + .75, cz - .1, fp || this.fit ? 0 : ch ? .9 : 1); gl.uniform1f(e.veil, 0); gl.uniform1f(e.clock, clock); gl.colorMask(false, false, false, false); gl.disable(gl.BLEND); scene(true);
      gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); this.u = u; li.at = u.land; gl.useProgram(this.P); if (!S) li.ground(w.map); gl.depthMask(false); scene(false); gl.depthMask(true); } else scene(false);
    if (sunny) { li.heaven(new Float32Array([...x, ...y, ...z]), [asp / f, 1 / f], glow, fade2, mood); gl.useProgram(this.P); }
    gl.uniform4f(this.u.move, 0, 0, 0, 0); gl.uniform2f(this.u.spin, 1, 0);
    this.rec(false); const seenBy = { fade: fade2, turf: mood && [...TONES[0].map((v, k) => v * (1.04 + dim * .5) / 255 * glow[k]), .93 * (mood.warm || 0)], mood: mood && { ...mood, amb: fill, beam: mood.beam * lamp },  M: mul(Pm, V), eye, sky, fog: [f0, f1], bright: lamp, dye: [0, 1, 2].map(k => Math.min(1.1, a[k] / b[k])), on: sunny, cx: eye[0], cz: eye[2], sy, cy, hero: [cx, gy, cz - .5] }; this.light.lawn(S); this.light.grass(seenBy); gl.useProgram(this.P); this.rec(!!sunny);
    // characters: upright cards that turn with the camera and show the side the camera sees
    let q = 0; const D = this.dyn, E = .02, one = w.reg(0) >> 6 & 1, cxs = camx / 16 + pad, czs = camy / 16 + pad;
    gl.uniform4f(this.u.hero, 0, 0, 0, 0); gl.uniform2f(this.u.spin, 1, 0);
    const card = (P, uv, pal, sh, al) => { if (q >= 4000) return; for (let k = 0; k < 4; k++) D.set([...P[k], uv[k * 2], uv[k * 2 + 1], pal, sh, al], q * 32 + k * 8); q++; };
    const seen = Math.round(-yaw / (Math.PI / 2)), ANIM = [1, 3, 0, 2], WAYS = [2, 0, 3, 1];      // compass 0 north 1 east 2 south 3 west <-> the game's down, up, left, right
    let touched = false; const solid = []; const unseen = [], folk = (w.folk ?? []).filter(p => { if (!p.far) return true; const x = cxs + (p.x + p.w / 2) / 16 - eye[0], z = czs + p.foot / 16 - eye[2], along = -(x * sy + z * cy); const yes = along > -1 && x * x + z * z < f1 * f1 && Math.abs(x * cy - z * sy) < 3 + along * (fp ? 1.3 : .75) * Math.max(.55, asp); if (!yes) unseen.push(p.id); return yes; }).map(p => { if (p.sided) { const f = p.see(0), b = p.see(1), s = p.see(2); if (f && b && s) { solid.push({ ...p }); return p; } } const f = p.see(ANIM[((WAYS[p.dir] - seen) % 4 + 4) % 4]); if (f) { this.redraw(w.u8, f.src, p.tile, f.bytes); touched = true; } return { ...p, fx: f ? f.flip : p.fx }; });
    if (touched) { gl.activeTexture(gl.TEXTURE2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RED_INTEGER, gl.UNSIGNED_BYTE, this.tiles[1]); }
    const near2 = s => (s.x / 16) * sy + (s.foot / 16) * cy; folk.sort((a, b) => near2(a) - near2(b)); const all = folk.filter(p => !solid.some(s => s.i === p.i)).concat(stand.filter(s => !(s.ghost && s.h <= 16 && !s.up && folk.some(p => !p.gone && !p.far && Math.abs(p.x + p.w / 2 - s.x - s.w / 2) < 9 && Math.abs(p.foot - s.foot) < 12))).sort((p, r) => r.ghost - p.ghost || p.i - r.i));
    // a soft shadow keeps everyone on the ground
    for (const p of folk) { if (p.ride || p.gone || fp && p.me) continue; const o = p.me || p.ride ? sway : [0, 0], x = cxs + (p.x + o[0] + p.w / 2) / 16, z = czs + (p.foot + o[1]) / 16 - .3, y = high(x, z, p.el) + .035, R = Math.min(.5, p.w / 40); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, pt = t => [x + Math.cos(t) * R, y, z + Math.sin(t) * R * .8]; card([[x, y, z], pt(a), pt(a + Math.PI / 4), pt(a + Math.PI / 2)], [0, 0, 0, 0, 0, 0, 0, 0], -2, 1, .72); } }
    for (const s of all) {
      if (fp && (s.me || s.ride || !s.see && Math.abs(s.x + s.w / 2 - 120) < 10 && s.foot > 78 && s.foot < 97)) continue;      // that is us
      const o = s.me || s.ride ? sway : [0, 0], px = cxs + (s.x + o[0] + s.w / 2) / 16, pz = czs + (s.foot + o[1]) / 16, gh = high(px, pz - .3, s.el) + (s.lift || 0) + (s.up || 0), away0 = fp ? Math.hypot(px - eye[0], pz - .5 - eye[2]) : 9; if (away0 < .7) continue;     // someone right in front is drawn a step back, so that they do not fill the whole view
      if (fp && away0 > 48) continue; const away = away0 < 1.6 ? (1.28 + away0 * .2) / away0 : 1, low = !s.see && (s.h <= 8 || s.h <= 16 && s.w >= 16 && s.ghost), pull = s.ride ? .02 : s.me ? .05 : s.see ? .03 : .06 + s.i * .0004;
      const mx = eye[0] + (px - eye[0]) * away + (low ? 0 : sy * pull), fz = eye[2] + (pz - .36 - eye[2]) * away + (low ? 0 : cy * pull);
      const veil = s.ghost ? .62 : 0, dip = s.ride ? -.18 : 0;
      for (let ty = 0; ty < s.h / 8; ty++) for (let tx = 0; tx < s.w / 8; tx++) {
        const t = s.tile + ty * (one ? s.w / 8 : 32) + tx & 1023, u = (t & 31) * 8, v = (t >> 5) * 8, X = s.fx ? s.w / 8 - 1 - tx : tx, Y = s.fy ? s.h / 8 - 1 - ty : ty;
        const x0 = (X * 8 - s.w / 2) / 16, x1 = x0 + .5, h1 = (s.see ? s.h - Y * 8 : s.foot - s.y - Y * 8 - (s.up ? (s.foot - s.y - s.h) : 0)) / 16 + dip, h0 = h1 - .5, [ua, ub] = s.fx ? [u + 8 - E, u + E] : [u + E, u + 8 - E], [va, vb] = s.fy ? [v + 8 - E, v + E] : [v + E, v + 8 - E];
        const P = low ? [[x0, h1], [x1, h1], [x1, h0], [x0, h0]].map(([a, h]) => [mx + a * cy + (.36 - h) * sy, .05 + gh, fz - a * sy + (.36 - h) * cy]) : [[x0, h1], [x1, h1], [x1, h0], [x0, h0]].map(([a, h]) => [mx + a * cy, h + gh, fz - a * sy]);
        card(P, [ua, va, ub, va, ub, vb, ua, vb], 16 + s.pal, 1, veil);
      }
    }
    // nobody pops in or out: whoever the game hides or forgets fades away where they stood
    const fade = this.fading ??= new Map(), here2 = S ? 'out' + w.near.epoch : w.met?.key ?? w.version, fresh = this.place !== here2; this.place = here2; this.tick = (this.tick || 0) + 1; if (fresh) fade.clear();
    const twins = new Set(); for (const s of solid) { s.key = s.id ?? s.i; if (twins.has(s.key)) s.key = 'twin' + s.i; twins.add(s.key); }
    for (const s of solid) { const k = s.me || s.ride ? null : s.key; if (k === null) continue; const o = fade.get(k) ?? { a: fresh ? 1 : 0 }; o.off = s.gone ? (o.off ?? 9) + 1 : 0; if (o.off > 4) { o.a -= .1; if (o.a <= 0) o.a = 0; } else o.a = Math.min(1, o.a + .1); o.s = s; o.X = camx + s.x; o.Y = camy + s.y; o.F = camy + s.foot; o.t = this.tick; s.show = o.a; fade.set(k, o); }
    for (const k of unseen) fade.set(k, { a: 1, t: this.tick });
    for (const [k, o] of fade) if (o.t !== this.tick) { o.a -= .1; if (o.a <= 0 || !o.s) fade.delete(k); else solid.push({ ...o.s, x: o.X - camx, y: o.Y - camy, foot: o.F - camy, show: o.a }); }
    for (const s of solid) { if (fp && (s.me || s.ride) || s.show <= 0) continue; const e = s.me || s.ride ? sway : [0, 0], back = s.ride ? .08 : 0, x = cxs + (s.x + e[0] + s.w / 2) / 16 - sy * back, z = czs + (s.foot + e[1]) / 16 - .36 - cy * back, y = high(x, z + .06, s.el) + (s.lift || 0) - (s.ride ? .18 : 0); if (fp && Math.hypot(x - eye[0], z - eye[2]) > 48) continue;
      const want = (s.me || s.ride) && this.gait !== null ? this.gait : [0, Math.PI, -Math.PI / 2, Math.PI / 2][s.dir], o = this.poses.get(s.key ?? s.id ?? s.i) ?? { a: want }; const gap = Math.atan2(Math.sin(want - o.a), Math.cos(want - o.a)); o.a = Math.abs(gap) < .02 || Math.abs(x - (o.x ?? x)) + Math.abs(z - (o.z ?? z)) > 2 ? want : o.a + gap * .34; o.x = x; o.z = z; this.poses.set(s.key ?? s.id ?? s.i, o);
      // everyone is shown as the game draws them: one upright picture, chosen by the side it is seen from
      const to = Math.atan2(eye[0] - x, eye[2] - z), k = (o.a - to) / (Math.PI / 2), d = Math.abs(Math.atan2(Math.sin((k - (o.k ?? 99)) * Math.PI / 2), Math.cos((k - (o.k ?? 99)) * Math.PI / 2))); if (o.k === undefined || d > .9) o.k = Math.round(k) & 3; const pic = s.see([0, 3, 1, 2][o.k]) ?? s.see(0), m = this.figures.sheet(w.u8, pic, s.w, s.h);
      if (!m.a) { const { a, b } = this.vao(); gl.bufferData(gl.ARRAY_BUFFER, m.verts, gl.STATIC_DRAW); m.a = a; m.b = b; m.drop = () => { gl.deleteVertexArray(a); gl.deleteBuffer(b); }; } this.index(m.quads);
      // seen from above, whoever stands at the edge of the picture would lean outwards and look squat: they are kept upright and as tall as they are drawn
      const ex = x - eye[0], ez = z - eye[2], deep = (-ex * sy - ez * cy) * cp + (eye[1] - y) * sp; gl.uniform2f(this.u.lean, deep > .5 ? Math.max(-.6, Math.min(.6, -(ex * cy - ez * sy) * sp / deep)) : 0, 1 / Math.max(.74, cp) - 1);
      gl.uniform2f(this.u.spin, cy, sy); gl.uniform1f(this.u.base, 256 + s.pal * 16); gl.uniform1f(this.u.veil, 1 - (s.show ?? 1)); gl.bindVertexArray(m.a); gl.uniform4f(this.u.move, x, y, z, 0); gl.drawElements(gl.TRIANGLES, m.quads * 6, gl.UNSIGNED_INT, 0); }
    gl.uniform2f(this.u.spin, 1, 0); gl.uniform2f(this.u.lean, 0, 0); gl.uniform1f(this.u.veil, 0); gl.uniform1f(this.u.base, 0);
    if (q) { this.index(q); gl.bindVertexArray(this.actors.a); gl.uniform4f(this.u.move, 0, 0, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, this.actors.b); gl.bufferData(gl.ARRAY_BUFFER, D.subarray(0, q * 32), gl.DYNAMIC_DRAW); gl.drawElements(gl.TRIANGLES, q * 6, gl.UNSIGNED_INT, 0); }
    this.rec(false);
    if (sunny) { li.dust(seenBy, mood); li.finish([n, far], [asp / f, 1 / f], fp ? [10, 30, 70] : ch ? [far3, 7, 26] : [far3, 5, 20], [1, .2 + mood.night * .3, mood.inside ? (fp ? .15 : .28) : fp ? .4 : .8, .28 + mood.night * .5], seenBy.mood, SUN[0] * cy - SUN[2] * sy < 0 ? 1 : -1); }
    gl.activeTexture(gl.TEXTURE0); gl.useProgram(this.P);
  }
  // put another picture of a character into our copy of the picture memory
  redraw(src, off, tile, bytes) { const out = this.tiles[1]; for (let t = 0; t < bytes / 32; t++) { const T = tile + t & 1023, X = (T & 31) * 8, Y = (T >> 5) * 8; for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const b = src[off + t * 32 + y * 4 + x], d = (Y + y) * 256 + X + x * 2; out[d] = b & 15; out[d + 1] = b >> 4; } } }
}
