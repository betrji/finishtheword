import {chakras,heart} from '../../app/daily/chakras';
import {chime,clamp,mix,rng,tau,release,smooth,bell,type Scene,type Registration} from './timeline';
import {jewel,light,type Art} from './paint';
type C=CanvasRenderingContext2D;

// Registered to the same 588 × 690 illustration as Daily Chain. The frame
// interpolates into the measured SVG viewBox rather than a guessed viewport.
export function figureSpace(s:Scene):Registration{
  const fly=1-smooth(4.28,5.72,s.time);
  const zoom=Math.min(s.height/814,s.width/642)*(.98+.48*fly-.09*s.dolly)*s.zoom;
  return {x:mix(s.width/2-s.pan*s.scale*.16+fly*s.scale*.078,s.logo.x,s.gate),
    y:mix(s.height*.49+s.tilt*s.scale*.13+(fly*.14-.009*s.dolly)*s.height,s.logo.y,s.gate),
    unit:mix(zoom,s.logo.unit,s.gate)};
}
function circle(c:C,x:number,y:number,r:number,color:string,alpha:number,width=1,progress=1,ratio=1,rotation=0) {
  if(alpha<=0||progress<=0||r<=0)return;
  c.save();c.globalAlpha*=clamp(alpha);c.lineWidth=width;c.strokeStyle=color;
  c.beginPath();c.ellipse(x,y,r,r*ratio,rotation,-Math.PI/2,tau*(progress-.25));c.stroke();c.restore();
}
function orbit(c:C,y:number,r:number,a:number,s:Scene,near:boolean,progress:number){
  c.save();c.translate(0,y);c.rotate(a);c.scale(1,.225);
  c.beginPath();c.arc(0,0,r,near?0:Math.PI,(near?0:Math.PI)+Math.PI*progress);
  c.lineWidth=4;c.strokeStyle='#ffe5a79e';c.stroke();c.restore();
  const phi=s.time*1.58+a*7;
  if((Math.sin(phi)>0)!==near)return;
  const x=r*Math.cos(phi),dy=.225*r*Math.sin(phi);
  const px=x*Math.cos(a)-dy*Math.sin(a),py=y+x*Math.sin(a)+dy*Math.cos(a);
  light(c,px,py,26,'#ffd168',s.bloom);jewel(c,px,py,7,'#fffcdf');
}
const gold='#ffe7a6';
function astrolabe(c:C,s:Scene,opacity:number){
  const progress=smooth(4.83,6.49,s.time);
  if(progress===0)return;
  const y=300;
  c.save();c.translate(0,y);c.globalAlpha*=opacity;
  c.rotate(.048*s.time+s.sun*.22);
  c.scale(1+s.sun*.16,1+s.sun*.16);
  const g=c.createRadialGradient(0,0,50,0,0,320);
  g.addColorStop(0,'#fff5bf56');g.addColorStop(.59,'#ffd56843');g.addColorStop(1,'#ffe49800');
  c.fillStyle=g;
  const count=Math.floor(192*progress);
  c.beginPath();
  for(let i=0;i<count;i++){
    const angle=tau*i/192, r=(i%4===0?300:205)+26*Math.sin(angle*12)+12*Math.sin(8*s.time+i*3);
    c.moveTo(0,0);c.lineTo(r*Math.cos(angle),r*Math.sin(angle));c.lineTo((r-6)*Math.cos(angle+.026),(r-6)*Math.sin(angle+.026));c.closePath();
  }
  c.fill();
  for(const [r,delay,line] of [[105,0,.8],[173,0,1],[184,.09,1],[212,.06,.7],[241,.2,1.5],[249,.23,.75],[274,.34,1.2],[278,.4,.65]]){
    circle(c,0,0,r,gold,.84,line,smooth(delay,1,progress));
  }
  c.strokeStyle='#fff4cdbe';c.lineWidth=1.05;
  c.beginPath();
  for(let i=0;i<Math.floor(180*progress);i++){
    const a=i*tau/180;
    c.moveTo(244*Math.sin(a),244*Math.cos(a));const r=i%5?238:229;c.lineTo(r*Math.sin(a),r*Math.cos(a));
  }
  c.stroke();
  for(let i=0;i<24;i++){
    c.rotate(Math.PI/12);
    const u=clamp(progress*2-i/24);
    if(i%2===0){
      circle(c,0,-114,121,gold,.45,1,u);
      c.save();c.scale(1,u);c.beginPath();
      c.moveTo(-62,-228);c.quadraticCurveTo(0,-233,0,-278);c.quadraticCurveTo(0,-233,62,-228);
      c.stroke();c.restore();
    }
    if(u<=0)continue;
    jewel(c,0,-253,(i%2===0?11:4)*u,'#fff5bb');
    if(i%2===0)circle(c,0,-253,14,gold,.65,1,u);
  }
  c.restore();
}
function chakra(c:C,i:number,s:Scene) {
  const {color,petals,y}=chakras[i];
  const dt=s.time-chime(i),progress=i===11?smooth(-.048,0,dt):smooth(-.025,.092,dt);
  const pulse=bell((dt-.056)/.105);
  const amount=clamp(dt/.54);
  c.save();c.translate(0,y);
  if(dt>=0&&amount<1){
    const appear=smooth(0,.038,dt);
    const a=appear*(1-amount)**2,r=9+13*appear+amount*127;
    circle(c,0,0,r,color,a*1.35,3.4);
    circle(c,0,0,r+7,'#fffdda',a,1.54);
    for(let j=0;j<9;j++){
      const angle=j*tau/9+dt*1.1;
      jewel(c,r*Math.cos(angle),r*Math.sin(angle),5*a,color);
    }
  }
  if(progress<=0){
    circle(c,0,0,6,gold,.37,1.2);
    jewel(c,0,0,3,'#fff7c6bb');c.restore();return;
  }
  const brightness=s.bloom*progress*(i>6?.43:.9);
  light(c,0,0,61+pulse*75,color,brightness*(.72+pulse*.35));
  const size=(i>6?.83:1)*(.8+.23*progress+pulse*.48);c.scale(size,size);
  c.fillStyle=color;c.strokeStyle='#fff5d0';c.lineWidth=1.2;
  c.beginPath();
  for(let j=0;j<petals;j++){
    const angle=Math.PI/petals;
    c.rotate(2*angle);c.moveTo(-10*Math.sin(angle),-9);
    c.quadraticCurveTo(-15*Math.sin(angle),-13,0,-16.6);c.quadraticCurveTo(15*Math.sin(angle),-13,10*Math.sin(angle),-9);
  }
  c.fill();c.stroke();c.beginPath();c.arc(0,0,10.2,0,tau);c.fill();c.stroke();
  jewel(c,0,0,7,'#fff9db');c.restore();
}
function thread(c:C,s:Scene) {
  c.beginPath();c.moveTo(0,668);
  let head=0,y=668;
  for(const [i,p] of chakras.entries()){
    const start=i?chime(i-1):4.52;
    if(s.time<start)break;
    const q=smooth(start,chime(i),s.time),w=(i%2?1:-1)*(i>7?21:30);
    head=w*4*q*(1-q);
    c.quadraticCurveTo(w*2*q,mix(y,p.y,q*.5),head,mix(y,p.y,q));y=mix(y,p.y,q);
  }
  c.lineCap='round';
  for(const [weight,color] of [[10,'#fba33c5a'],[5,'#ffc251'],[1.9,'#ffffdd']] as const){
    c.strokeStyle=color;c.lineWidth=weight;c.stroke();
  }
  if(s.time>=4.52){light(c,head,y,51,'#ffb01f',s.bloom);jewel(c,head,y,11,'#fffcce')}
}

// The heart gathers light throughout the rest. Only the release effects
// share the accelerated wave clock, leaving the orbits and petals in motion.
export function waveAt({time,waveAge:elapsed}:Scene){
  const ember=smooth(chime(9),release,time)*(1-smooth(0,.46,elapsed));
  const radius=1110*(1-Math.exp(-1.55*elapsed));
  const opacity=smooth(0,.24,elapsed)*bell((elapsed-.43)/.58);
  const pulse=smooth(0,.36,elapsed)*bell((elapsed-.42)/.4);
  return {elapsed,ember,radius,opacity,pulse,swell:smooth(0,.72,elapsed)};
}

// All emitters are deterministic under reverse scrubbing. Particles leave a
// sphere around the heart, falling behind or crossing in front of the plane.
export class Radiance {
  private cloud=Array.from({length:5300},(()=>{const rand=rng(777);return ()=>{
    const a=rand()*tau, z=rand()*2-1,xy=Math.sqrt(1-z*z);
    return {x:Math.cos(a)*xy,y:Math.sin(a)*xy,z,v:rand(),p:rand(),delay:rand()*.32};
  }})());
  draw(c:C,s:Scene,art:Art){
    const show=smooth(4.34,4.97,s.time);
    if(show<=0)return;
    const {x,y,unit}=figureSpace(s);
    const orange=s.night?'#84caff':'#ffb53e';
    const {elapsed,swell,pulse,radius,opacity,ember}=waveAt(s);
    const fire=smooth(4.63,6.5,s.time),spark=Math.max(0,...chakras.map((_,i)=>bell((s.time-chime(i)-.05)/.072)));
    c.save();c.globalAlpha=show;
    // Change ambient exposure before the break. A slow-edged radial shadow
    // makes the luminous line legible over both the daylight and night field.
    const shade=c.createRadialGradient(x,y,16,x,y,Math.hypot(s.width,s.height)*.62);
    shade.addColorStop(0,'#051f36a8');shade.addColorStop(1,'#051838f2');
    c.save();c.fillStyle=shade;c.globalAlpha*=clamp(.52+.27*fire-.68*swell-.033*spark)*(1-s.gate);
    c.fillRect(0,0,s.width,s.height);c.restore();
    c.translate(x,y);c.scale(unit,unit);c.translate(0,-345);
    if(elapsed>0){
      const flash=c.createRadialGradient(0,heart.y,0,0,heart.y,radius);
      flash.addColorStop(0,'#ffefd000');flash.addColorStop(.55,orange+'00');flash.addColorStop(.92,orange+'8d');flash.addColorStop(.98,'#fff2ae7d');flash.addColorStop(1,'#ffdd8500');
      c.save();c.globalCompositeOperation='screen';c.fillStyle=flash;c.globalAlpha*=clamp(s.bloom*opacity);
      c.fillRect(-radius,heart.y-radius,radius*2,radius*2);c.restore();
      for(let i=0;i<4;i++){
        circle(c,0,heart.y,radius*(1-i*.066),gold,pulse*(.71-i*.14),i?1:3);
        circle(c,0,601,radius*(1-i*.041),gold,pulse*.9,2,1,.145);
      }
      this.fountain(c,s,false);
    }
    light(c,0,300,260+220*s.sun,orange,s.bloom*(.2+.28*fire+.26*s.sun+.1*spark));
    if(s.sun>0){
      light(c,0,380-160*s.sun,240,orange,s.bloom*s.sun*.72);
      c.save();c.globalAlpha*=s.sun*.84;
      const r=71*s.sun,cy=445-220*s.sun;
      c.fillStyle=s.night?'#dcf6ff':'#fffbce';c.beginPath();c.arc(0,cy,r,0,tau);c.fill();
      for(let i=0;i<66;i++){
        const a=i*tau/66+.07*s.time;
        c.lineWidth=i%3===0?1.35:.65;c.strokeStyle='#fff7c6cc';
        c.beginPath();c.moveTo(Math.sin(a)*r,cy+Math.cos(a)*r);const d=r+28+38*Math.sin(i*3.75)**2;c.lineTo(Math.sin(a)*d,cy+Math.cos(a)*d);c.stroke();
      }
      c.restore();
    }
    astrolabe(c,s,.65+fire*.35);
    const draw=smooth(4.52,5.6,s.time);
    for(let i=0;i<4;i++)circle(c,0,606,draw*(185+i*22)+i*11*pulse,gold,(.87-.15*i)*draw,1.4,draw,.15);
    orbit(c,402,262,-.28,s,false,draw);
    c.save();
    c.globalAlpha*=.59+fire*.33;
    c.drawImage(art.lotus,-227,170,454,454);
    c.restore();
    for(const side of [-1,1]){
      light(c,side*206,503,41+31*pulse,orange,(.23+fire*.59)*s.bloom);
      jewel(c,side*206,503,9*fire,gold);
    }
    orbit(c,402,262,-.28,s,true,draw);
    // Gather light during the musical rest, underneath the heart glyph.
    light(c,0,heart.y,36+64*ember+.22*Math.min(radius,340),orange,.55*s.bloom*ember);
    thread(c,s);
    for(let i=0;i<chakras.length;i++)chakra(c,i,s);
    if(elapsed>0){
      this.fountain(c,s,true);
      light(c,0,heart.y,185,orange,s.bloom*.59*pulse);
    }
    c.restore();
  }
  private fountain(c:C,s:Scene,front:boolean){
    const elapsed=s.waveAge;
    c.save();
    c.globalCompositeOperation='lighter';c.fillStyle=s.night?'#a7ecff':'#ffe288';
    const count=Math.min(this.cloud.length,Math.round(s.density*(.37+.63*s.quality)*2850));
    for(let i=0;i<count;i++){
      const p=this.cloud[i],age=elapsed-p.delay;
      if((p.z>0)!==front||age<=0)continue;
      const dist=(30+(1-Math.exp(-1.48*age))*(136+675*p.v)),f=1420/(1420-p.z*dist);
      const px=p.x*dist*f+Math.sin(age*4+p.v*45)*age*13,py=heart.y+p.y*dist*f-65*age+17*age*age;
      const r=(.42+p.p**3*2.5)*f;
      const a=smooth(0,.12,age)*(1-smooth(.59,2.28,age))*(front?.68:.87);
      c.globalAlpha=a*(.62+.38*Math.sin(p.v*324+age*10));
      if(i%46===1)jewel(c,px,py,3.5*r,'#fff5d3');
      else c.fillRect(px,py,r,r);
    }
    c.restore();
  }
}
