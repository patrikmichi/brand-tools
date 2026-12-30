// Pictures drawn on the GPU. u_c holds five colors: ground, then four from light to deep.
const head = `precision highp float;
uniform vec2 u_res; uniform float u_t; uniform vec3 u_c[5];
float hash(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(17.,9.2);a*=.5;}return v;}
float vignette(){return 1.-.55*smoothstep(.35,1.,length(gl_FragCoord.xy/u_res-.5)*1.4142);}
`;

export const vertex = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

export const fields = {
  // A drifting mesh: soft weights around five moving centers.
  mesh: `${head}
void main(){vec2 p=(gl_FragCoord.xy-.5*u_res)/min(u_res.x,u_res.y);p=p*1.05+vec2(-.05,0.);
p+=.06*vec2(sin(u_t*.31),cos(u_t*.23));vec3 acc=u_c[0]*.15;float total=.15;
for(int i=0;i<5;i++){float f=float(i);vec2 c=vec2(sin(u_t*(.21+f*.071)+f*2.4+1.),cos(u_t*(.17+f*.093)+f*1.7))*.62;
float w=exp(-dot(p-c,p-c)*5.);acc+=u_c[i]*w;total+=w;}
vec3 col=acc/total;col=(col-.5)*1.3+.47;gl_FragColor=vec4(clamp(col*vignette(),0.,1.),1.);}`,

  // Light on the floor of a pool: two layers of bent ridges, brighter toward the surface.
  water: `${head}
float ridge(vec2 p){vec2 q=p+.55*vec2(fbm(p*1.3+u_t*.16),fbm(p*1.3+9.-u_t*.13));float n=noise(q*2.6+u_t*.12);return pow(1.-abs(n*2.-1.),9.);}
void main(){vec2 uv=gl_FragCoord.xy/u_res;vec2 p=gl_FragCoord.xy/min(u_res.x,u_res.y);
p.y*=1.+.5*uv.y;float c=.55*ridge(p*1.7)+.35*ridge(p*2.6+4.3);
float beam=pow(max(0.,noise(vec2((uv.x+uv.y*.35)*5.+u_t*.08,u_t*.1))),2.)*smoothstep(.1,1.,uv.y);
vec3 col=mix(u_c[0]*.62,mix(u_c[0],u_c[2],.34),smoothstep(0.,1.2,uv.y));
col+=u_c[1]*c*(.2+.5*uv.y)+u_c[1]*beam*.22;gl_FragColor=vec4(clamp(col,0.,1.),1.);}`,

  // Late sun through a window on a plaster wall, with the shadow of leaves.
  window: `${head}
float box(vec2 p,vec2 c,vec2 s,float e){vec2 d=abs(p-c)-s;return smoothstep(e,-e,max(d.x,d.y));}
void main(){vec2 uv=gl_FragCoord.xy/u_res;vec2 p=(gl_FragCoord.xy-.5*u_res)/min(u_res.x,u_res.y);
vec2 q=vec2(p.x+p.y*.34,p.y-p.x*.16);float e=.035,l=0.;
for(int x=0;x<2;x++)for(int y=0;y<3;y++)l+=box(q,vec2(-.14+float(x)*.35,-.36+float(y)*.42),vec2(.155,.19),e);
vec2 sway=vec2(sin(u_t*.5)*.03,cos(u_t*.4)*.02);
float leaf=smoothstep(.47,.6,fbm((q+sway)*vec2(5.,3.2)+3.));l*=1.-.72*leaf;
float wall=.93+.12*fbm(p*9.);vec3 shade=mix(u_c[0],u_c[4],.38+.25*uv.y)*wall;
vec3 sun=mix(u_c[2],u_c[1],.65)*1.06*wall;gl_FragColor=vec4(clamp(mix(shade,sun,clamp(l,0.,1.)*.86),0.,1.),1.);}`,

  // A low sun in haze, cut by thin layers of air.
  sun: `${head}
void main(){vec2 uv=gl_FragCoord.xy/u_res;vec2 p=(gl_FragCoord.xy-.5*u_res)/min(u_res.x,u_res.y);
vec2 c=vec2(.16,.3+.025*sin(u_t*.3));float d=length(p-c);
float bands=.5+.5*sin((p.y-c.y)*46.+u_t*.5);float r=.36;
float disk=smoothstep(r+.012,r-.012,d)*(1.-smoothstep(.0,.42,c.y-p.y+.05)*.75*step(.45,bands));
vec3 col=mix(u_c[0],u_c[3],.34*exp(-d*2.1)+.1*fbm(p*2.+u_t*.05));
col=mix(col,mix(u_c[2],u_c[1],smoothstep(c.y-r,c.y+r,p.y)),disk*.94);
gl_FragColor=vec4(clamp(col*(.55+.45*vignette()),0.,1.),1.);}`,
} as const;
export type FieldName = keyof typeof fields;

// A lit bust without a face: a stand-in for the speaker. u_c: ground, rim light, key light, garment, clay.
export const figure = `${head}
float ell(vec3 p,vec3 r){float k=length(p/r),m=length(p/(r*r));return k*(k-1.)/m;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float skin(vec3 p){vec3 h=p;float s=sin(.32),c=cos(.32);h.xz=mat2(c,-s,s,c)*h.xz;
float d=ell(h-vec3(0.,.55,-.03),vec3(.262,.325,.315));
d=smin(d,ell(h-vec3(0.,.36,.06),vec3(.17,.215,.195)),.14);
d=smin(d,ell(vec3(abs(h.x),h.yz)-vec3(.262,.47,-.02),vec3(.03,.075,.05)),.025);
return smin(d,cap(p,vec3(0.,.3,-.05),vec3(0.,-.2,-.09),.128),.07);}
float cloth(vec3 p){vec3 q=vec3(abs(p.x),p.yz);
float d=smin(cap(q,vec3(.07,-.1,-.09),vec3(.5,-.3,-.09),.13),ell(p-vec3(0.,-.95,-.05),vec3(.6,.82,.3)),.2);
d=smin(d,cap(q,vec3(.56,-.36,-.08),vec3(.7,-1.3,.02),.15),.12);
float collar=length(vec2(length(p.xz-vec2(0.,-.07))-.15,(p.y+.0+p.z*.25)*.75))-.04;
return smin(d,collar,.06);}
float map(vec3 p){return min(skin(p),cloth(p));}
vec3 normal(vec3 p){vec2 e=vec2(.002,0.);return normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));}
float shadow(vec3 p,vec3 l){float r=1.,t=.03;for(int i=0;i<22;i++){float h=map(p+l*t);r=min(r,9.*h/t);t+=clamp(h,.02,.12);}return clamp(r,0.,1.);}
vec4 shoot(vec2 frag){vec2 p=(frag-.5*u_res)/u_res.y;vec3 o=vec3(0.,.02,4.2),d=normalize(vec3(p*vec2(1.,1.)*1.92-vec2(0.,.05),-4.2));
float t=3.;for(int i=0;i<70;i++){float h=map(o+d*t);if(h<.0012||t>6.)break;t+=h*.9;}
if(t>6.)return vec4(0.);
vec3 q=o+d*t,n=normal(q);bool s=skin(q)<cloth(q);
vec3 key=normalize(vec3(.75,.7,.75)),rim=normalize(vec3(-.95,.35,-.42)),rim2=normalize(vec3(.95,.5,-.7));
float k=max(0.,dot(n,key))*shadow(q+n*.01,key),wrap=max(0.,dot(n,key)*.5+.5);
float f=pow(1.-max(0.,dot(n,-d)),3.);
float ao=clamp(map(q+n*.12)/.12,0.,1.);
vec3 base=s?u_c[4]:u_c[3]*(.92+.16*noise(q.xy*vec2(90.,130.)));
vec3 col=base*(.1+.16*wrap*ao)+base*u_c[2]*k*(s?1.02:.95);
if(s){vec3 h=normalize(key-d);col+=u_c[2]*pow(max(0.,dot(n,h)),26.)*.13*k;}
col+=u_c[1]*(pow(max(0.,dot(n,rim)),1.6)*1.15+f*max(0.,-n.x*.8+.2)*.9+pow(max(0.,dot(n,rim2)),2.)*.3)*ao;
return vec4(pow(clamp(col,0.,1.),vec3(.88)),1.);}
void main(){vec4 c=vec4(0.);for(int x=0;x<2;x++)for(int y=0;y<2;y++)c+=shoot(gl_FragCoord.xy+vec2(float(x),float(y))*.5-.25);
gl_FragColor=c*.25;}`;
