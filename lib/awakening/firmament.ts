import {clamp, smooth, rng, type Scene} from './timeline';
import type {Art} from './paint';

const horizon=`
attribute vec2 xy;
varying vec2 uv;
void main(){uv=vec2(xy.x,-xy.y)*.5+.5;gl_Position=vec4(xy,0.,1.);}`;
const sky=`
precision highp float;
varying vec2 uv;
uniform sampler2D beyond;
uniform sampler2D meadow;
uniform vec4 clock; // time, atmosphere, light, transition
uniform vec4 camera; // offset x/y, forward, aspect
uniform vec4 look; // night, bloom, framing, wave age
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float mist(vec2 uv) {
 vec2 i=floor(uv),f=fract(uv); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
void main(){
  float t=clock.x, day=clock.y, sun=clock.z, gate=clock.w;
  float night=look.x, gain=look.y, aspect=camera.w;
  vec2 p=uv-.5,metric=vec2(aspect,1.);
  vec2 point=p*metric;
  vec2 nebula=p*min(vec2(1.),vec2(aspect/1.777,1.777/aspect));
  vec2 delta=vec2(camera.x*.013,-camera.y*.009);
  vec2 space=.5+nebula*(.97-.08*smoothstep(.2,2.6,t))+delta*.43;
  vec3 cosmos=texture2D(beyond,space).rgb;
  float fog=mist(point*4.+t*.026)*.63+mist(point*10.+delta)*.27+mist(point*28.)*.1;
  float halo=exp(-6.*length(point));
  vec3 deep=cosmos*vec3(.91,.86,1.)+vec3(.002,.019,.071)+vec3(.018,.078,.145)*(halo+fog*.37);
  deep*=1.-.17*length(p);
  vec2 land=vec2(p.x/look.z,p.y);
  // Far peaks and near slopes have different depth, so the near field
  // travels faster as the camera drops below the cloud banks.
  float dist=mix(42.,13.,smoothstep(.61,1.,uv.y));
  vec2 field=land*(1.-(6.6-camera.z)/dist)+.5+delta*vec2(1.,.85);
  field.y-=.14*smoothstep(.0,.43,uv.y)*(1.-smoothstep(1.87,3.18,t));
  vec3 paint=texture2D(meadow,field).rgb;
  vec3 dawn=vec3(.11,.19,.35)+vec3(.71,.38,.19)*smoothstep(.03,.65,uv.y);
  float air=1.-smoothstep(.48,.65,field.y);
  vec3 landHue=paint*mix(vec3(.58,.61,.77),vec3(1.09,1.,.93),sun);
  landHue=mix(landHue,dawn,.49*air*(1.-sun));
  vec3 nocturne=paint*vec3(.23,.34,.54)+vec3(.005,.02,.062);
  nocturne+=cosmos*vec3(.18,.31,.42)*air;
  vec3 scene=mix(landHue,nocturne,night);
  float r=length((uv-vec2(.5,.69-.22*sun))*metric);
  float dusk=smoothstep(3.0,4.48,t)*(1.-smoothstep(4.5,5.55,t));
  scene*=1.-.29*dusk;
  vec3 gold=mix(vec3(1.,.52,.17),vec3(.42,.66,1.),night);
  float rise=smoothstep(0.,.48,look.w);
  vec2 dir=point+vec2(.0,.07);
  float beams=.53+.47*mist(dir/max(length(dir),.0001)*55.+t*.15);
  scene+=gold*gain*(.18+.53*sun)*exp(-r*3.35)*(.69+beams*.5);
  scene+=gold*gain*rise*(1.-gate)*exp(-r*1.9)*beams*.27;
  scene+=mix(vec3(.06,.11,.16),vec3(.24,.16,.09),sun)*air*fog*.59;
  vec3 color=mix(deep,scene,day);
  color*=1.-.45*dot(p,p);
  color+=.018*(hash(gl_FragCoord.xy)-.5);
  color=mix(vec3(.003,.01,.022),color,smoothstep(0.,.96,t));
  gl_FragColor=vec4(color,1.);
}`;
const points=`
attribute vec4 seed;
uniform vec4 lens;
uniform vec4 cam;
varying mediump vec4 ink;
void main(){
  float t=cam.x,z=seed.z-cam.y;
  vec2 xy=(seed.xy-cam.zw)/max(.3,z);
  gl_Position=vec4(xy*vec2(lens.x,1.),0.,1.);
  gl_PointSize=clamp(6.*lens.y*seed.w*seed.w/max(.35,z*.05),1.45,9.);
  vec3 tint=mix(vec3(.49,.78,1.),vec3(1.,.84,.55),fract(seed.x*45.));
  ink=vec4(tint,lens.z*smoothstep(.4,2.,z)*(.56+.44*sin(seed.y*45.+t*(1.+seed.w)))*(.35+.65*seed.w));
}`;
const spark=`
precision mediump float;
varying mediump vec4 ink;
void main(){
  float r=length(gl_PointCoord-.5);
  gl_FragColor=vec4(ink.rgb,ink.a*(1.-smoothstep(.03,.49,r)));
}`;
function program(g:WebGLRenderingContext,vertex:string,fragment:string){
  const p=g.createProgram()!;
  for(const [i,source] of [vertex,fragment].entries()){
    const sh=g.createShader(i?g.FRAGMENT_SHADER:g.VERTEX_SHADER)!;
    g.shaderSource(sh,source);g.compileShader(sh);
    if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh)||'Shader');
    g.attachShader(p,sh);g.deleteShader(sh);
  }
  g.linkProgram(p);
  if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error('Shader link');
  return p;
}
const seeds=()=>{
  const r=rng(734),a=new Float32Array(12000*4);
  for(let i=0;i<a.length;i+=4){
    const z=2+r()**.7*34;
    a.set([(r()-.5)*z*4.6,(r()-.5)*z*2.1,z,.1+r()**3*.9],i);
  }
  return a;
};
function travel(s:Scene){return s.time*.37+smooth(1.36,2.88,s.time)*14}
function luminance(s:Scene){return smooth(.08,1.1,s.time)*(1-s.day+(s.night?.68:.07)*s.day)}
function span(s:Scene){return s.width<=600?1.8:s.ratio<=1?1.5:1}
export function atmosphere(surface:HTMLCanvasElement,art:Art){
  const g=surface.getContext('webgl',{alpha:false,depth:false,antialias:false,powerPreference:'low-power'});
  if(!g)return null;
  const skyMat=program(g,horizon,sky),lights=program(g,points,spark);
  function data(a:Float32Array){
    const b=g!.createBuffer()!;
    g!.bindBuffer(g!.ARRAY_BUFFER,b);
    g!.bufferData(g!.ARRAY_BUFFER,a as Float32Array<ArrayBuffer>,g!.STATIC_DRAW);
    return b;
  }
  const tri=data(new Float32Array([-1,-1,3,-1,-1,3])),stars=data(seeds());
  g.useProgram(skyMat);
  const maps=[art.galaxy,art.meadow].map((image,i)=>{
    const tex=g.createTexture();
    g.activeTexture(g.TEXTURE0+i);
    g.bindTexture(g.TEXTURE_2D,tex);
    g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,image);
    for(const p of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,p,g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);
    g.uniform1i(g.getUniformLocation(skyMat,i?'meadow':'beyond'),i);
    return tex;
  });
  const clock=g.getUniformLocation(skyMat,'clock'),camera=g.getUniformLocation(skyMat,'camera'),look=g.getUniformLocation(skyMat,'look');
  const lens=g.getUniformLocation(lights,'lens'),cam=g.getUniformLocation(lights,'cam');
  const axis=g.getAttribLocation(skyMat,'xy'),particle=g.getAttribLocation(lights,'seed');
  return {
    draw(s:Scene){
      if(g.isContextLost())return false;
      g.viewport(0,0,surface.width,surface.height);
      g.disable(g.BLEND);
      g.useProgram(skyMat);
      g.bindBuffer(g.ARRAY_BUFFER,tri);g.enableVertexAttribArray(axis);g.vertexAttribPointer(axis,2,g.FLOAT,false,0,0);
      g.uniform4f(clock,s.time,s.day,s.sun,s.gate);
      g.uniform4f(camera,s.x,s.y-1.8,s.z,s.ratio);
      g.uniform4f(look,+s.night,s.bloom,span(s),s.waveAge);
      g.drawArrays(g.TRIANGLES,0,3);
      g.disableVertexAttribArray(axis);
      g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE);
      g.useProgram(lights);g.bindBuffer(g.ARRAY_BUFFER,stars);
      g.enableVertexAttribArray(particle);g.vertexAttribPointer(particle,4,g.FLOAT,false,0,0);
      g.uniform4f(lens,1/s.ratio,surface.height/s.height,luminance(s),s.bloom);
      g.uniform4f(cam,s.time,travel(s),s.x,(s.y-9.8)*.32);
      g.drawArrays(g.POINTS,0,Math.min(12000,Math.floor(6850*s.density*(.57+.43*s.quality))));
      g.disableVertexAttribArray(particle);
      return true;
    },
    dispose(){
      g.deleteBuffer(tri);g.deleteBuffer(stars);
      maps.forEach(m=>g.deleteTexture(m));g.deleteProgram(skyMat);g.deleteProgram(lights);
    }
  };
}
export function paintedSky(art:Art) {
  const a=seeds();
  return (c:CanvasRenderingContext2D,s:Scene)=>{
    const {width:w,height:h,time:t,day}=s;
    c.save();c.fillStyle='#020917';c.fillRect(0,0,w,h);
    const zoom=Math.max(w/1672,h/941)*(1.05+.09*smooth(.2,2.6,t));
    if(day<1){
      c.globalAlpha=smooth(0,.96,t)*(1-day*.6);
      c.drawImage(art.galaxy,(w-1672*zoom)/2-s.x*19,(h-941*zoom)/2,1672*zoom,941*zoom);
    }
    if(day>0){
      const wide=span(s)*w*(1.014+clamp((6.6-s.z)/35)),high=h*1.23;
      c.globalAlpha=day;
      c.drawImage(art.meadow,(w-wide)/2-s.x*.01*w,-(high-h)*.6+h*.135*(1-smooth(1.87,3.18,t)),wide,high);
      const g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#041537c0');g.addColorStop(.6,s.night?'#102f57c4':'#ffb36762');g.addColorStop(1,'#091b32af');
      c.fillStyle=g;c.globalAlpha=day*(1-.57*s.sun);c.fillRect(0,0,w,h);
      if(s.night){c.globalAlpha=day*.62;c.fillStyle='#021331';c.fillRect(0,0,w,h)}
    }
    const gain=luminance(s);
    c.fillStyle='#fff2c9';
    for(let i=0;i<Math.min(a.length,19000*s.density*Math.max(.42,s.quality)*(1-day*(s.night?.52:.96)));i+=4){
      const d=a[i+2]-travel(s);if(d<.35)continue;
      const scale=h*.5/d,x=w/2+(a[i]-s.x)*scale,y=h/2-(a[i+1]-(s.y-9.8)*.32)*scale;
      if(x<0||x>w||y<0||y>h||y>h*.66&&day>.9)continue;
      const r=.6+Math.min(2,15*a[i+3]/d);
      c.globalAlpha=gain*(.54+.44*Math.sin(a[i+1]*45+t));
      c.fillRect(x,y,r,r);
    }
    c.restore();
  };
}
