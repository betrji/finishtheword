import {type Scene, smooth, tau, bell, mix, rng} from './timeline';
import {jewel,light,type Art} from './paint';
type C=CanvasRenderingContext2D;
function bank(seed:number,night:boolean) {
  const r=rng(seed),texture=document.createElement('canvas');
  texture.width=696;texture.height=332;
  const c=texture.getContext('2d')!;
  // Elliptical brush stamps make three different backlit banks. Bright caps
  // run along the sunward rim, with a cool stippled underside.
  for(let j=0;j<90;j++){
    const x=(r()-.5)*515,y=180+Math.abs(x)*.24-r()*45;
    const rad=24+r()*55;
    const g=c.createRadialGradient(348+x,y-rad*.48,1,348+x,y,rad);
    const colors=night?['#8bc3db','#376281','#263764']:['#fff7d9','#ffe1b2','#acb2c4'];
    g.addColorStop(0,colors[0]+'83');g.addColorStop(.62,colors[1]+'72');g.addColorStop(.85,colors[2]+'25');g.addColorStop(1,colors[1]+'00');
    c.fillStyle=g;c.fillRect(348+x-rad,y-rad,2*rad,2*rad);
  }
  c.globalCompositeOperation='source-atop';
  for(let i=0;i<7600;i++){
    c.fillStyle=r()>.47?'#fff4ce2b':'#3451722f';c.fillRect(r()*696,r()*332,1+r()*3,1);
  }
  c.globalCompositeOperation='destination-in';
  const fade=c.createLinearGradient(0,0,0,332);
  fade.addColorStop(0,'#0000');fade.addColorStop(.4,'#000');fade.addColorStop(.74,'#000');fade.addColorStop(.95,'#0000');
  c.fillStyle=fade;c.fillRect(0,0,696,332);
  return texture;
}
export class Descent {
  private clouds:HTMLCanvasElement[]=[];
  private dust=Array.from({length:420},(()=>{const rand=rng(1001);return ()=>[rand(),rand(),rand(),rand()];})());
  air(c:C,s:Scene){
    const {width:w,height:h,time:t,day,scale:k}=s;
    if(day===0)return;
    c.save();
    const n=+s.night;
    for(let i=0;i<6;i++){
      const sign=i%2===0?-1:1;
      const texture=this.clouds[n*3+(i%3)]??=bank(2503+i%3,s.night);
      const p=smooth(1.65+i*.1,2.5+i*.11,t);
      const move=i>=4;
      const z=1-p*.8;
      const breadth=Math.max(w*.45,h*.48)*(move?.93:1.5)/z;
      const x=w*.5+sign*(w*(.13+i%3*.06)+(move?.045:.35)*p*h)/z;
      const y=h*(.62-.38*p+i%3*.1);
      if(!move){
        c.globalAlpha=smooth(1.6+i*.12,1.96+i*.11,t)*(1-smooth(.60,1,p))*.61;
        if(c.globalAlpha>.01)c.drawImage(texture,x-breadth*.5,y-breadth*.22,breadth,breadth*.48);
      }else{
        const size=Math.max(w*.54,h*.44);
        c.globalAlpha=day*(1-s.gate)*(.26+.24*s.sun);
        c.drawImage(texture,w*(sign<0?-.19:.65)+sign*Math.sin(.43*t)*.04*w-s.x*32,h*(sign<0?.19:.09)+Math.sin(t)*6,size,size*.48);
      }
    }
    const drift=s.wind;
    for(let i=0;i<this.dust.length*s.density*.55*s.quality;i++){
      const [u,v,z,ph]=this.dust[i];
      const x=w*u+(z-.5)*k*.21*Math.sin(t+ph*9)-s.x*k*.04;
      const y=h*(.95-.58*v)+Math.sin(ph*26+drift*1.4)*z*k*.041-s.sun*z*k*.27;
      const radius=.7+z*z*2.3;
      const a=day*(.6+.4*Math.cos(t*3+ph*23))*(1-s.gate)*(.28+z*.72);
      c.globalAlpha=a;c.fillStyle=z>.35?'#ffed9b':'#fffcee';
      if(z>.72&&i%3===1)light(c,x,y,radius*5,'#ffb126',s.bloom);
      c.beginPath();c.arc(x,y,radius,0,tau);c.fill();
    }
    c.restore();
  }
  drop(c:C,s:Scene,art:Art){
    const {time:t}=s;
    const visible=smooth(2.52,3.13,t)*(1-smooth(4.34,4.91,t));
    if(!visible)return;
    const {x,y,r}=dew(s);
    c.save();c.globalAlpha=visible;
    c.translate(x,y);c.scale(r,r);
    // Flexible tapered leaf arches under the weight of the drop.
    const leaf=c.createLinearGradient(-1,.3,-1,2.0);
    leaf.addColorStop(0,'#396446');leaf.addColorStop(.23,'#e4f89b');leaf.addColorStop(.39,'#8ac253');leaf.addColorStop(1,'#0c4b3f');
    c.beginPath();c.moveTo(-8,9);c.bezierCurveTo(-5,1,-3.6,.15,1.94,.83);c.bezierCurveTo(-2.7,.93,-3,3,-6,9);c.fillStyle=leaf;c.fill();
    c.lineWidth=.022;c.strokeStyle='#fff2ac';c.beginPath();c.moveTo(-8,9);c.bezierCurveTo(-5,1,-3.6,.15,1.94,.83);c.stroke();
    c.strokeStyle='#07372960';c.lineWidth=.012;
    for(let i=0;i<9;i++){
      c.beginPath();c.moveTo(-7,8);c.bezierCurveTo(-4.9+i*.24,1+i*.17,-3.4,.2+i*.112,1.94,.83);c.stroke();
    }
    const caustic=c.createRadialGradient(0,.78,0,0,.78,.84);
    caustic.addColorStop(0,'#fff2b0');caustic.addColorStop(1,'#ffdc6600');c.fillStyle=caustic;c.fillRect(-1,.78,2,.74);
    const hit=bell((t-3.35)/.26);
    c.translate(0,-.02);c.scale(1+.05*hit,1-.065*hit);
    c.beginPath();c.moveTo(0,.86);c.bezierCurveTo(-1.62,.86,-1.04,-1.03,0,-1.03);
    c.bezierCurveTo(1.02,-1.03,1.62,.86,0,.86);c.closePath();
    c.save();c.clip();
    c.drawImage(art.galaxy,-1.39-.08*Math.sin(t*3),-1.53,2.28,2.22);
    const lens=c.createRadialGradient(-.15,-.26,.06,0,-.13,1.04);
    for(const [i,v] of ['#55a5d02c','#129dbe55','#bde6d552','#1534487a','#fff8b7cf'].entries())lens.addColorStop(i/4,v);
    c.fillStyle=lens;c.fillRect(-1.15,-1.15,2.3,2.3);
    c.restore();c.lineWidth=.019;c.strokeStyle='#fcffdf';c.stroke();
    c.fillStyle='#ffffedac';c.beginPath();c.ellipse(-.43,-.64,.26,.09,-.76,0,tau);c.fill();
    c.beginPath();c.arc(-.17,-.83,.055,0,tau);c.fill();
    c.strokeStyle='#fffefbda';c.lineWidth=.035;c.beginPath();c.arc(.21,.08,.61,.06,1.12);c.stroke();
    light(c,0,0,1.2,'#ffcd5b',s.bloom*(hit*.6+.03));
    jewel(c,-.52,-.62,.14,'#fffbcc');
    c.restore();
  }
  guide(c:C,s:Scene){
    const {width:w,height:h,time:t,scale:k}=s;
    if(t<.32||t>4.83)return;
    function at(u:number){
      const l=smooth(1.33,3.35,u);
      const drop=dew(s);
      const lift=smooth(4.22,4.83,u);
      return {
        x:mix(mix(w*.5 + k*(.035*Math.cos(u*1.9)+.185*Math.sin(l*tau)),drop.x,l*l*l),w/2,lift)+.03*k*Math.sin(lift*tau),
        y:mix(mix(h*.435 - .022*k*Math.sin(u*2.1)-k*.092*Math.sin(l*tau),drop.y,l),h*.823,lift)
      };
    }
    const p=at(t);
    c.save();c.globalAlpha=smooth(.34,.95,t)*(1-smooth(4.66,4.83,t));
    const a=c.globalAlpha;
    const trail=(1-smooth(3.12,3.48,t))+smooth(4.25,4.53,t);
    for(let i=68;i>0;i--){
      const u=i/68,pt=at(t-u*.45);
      c.globalAlpha=a*(1-u)*.86*trail;
      c.fillStyle=i%2?'#fff8b0':'#ffbb36';
      c.beginPath();c.arc(pt.x,pt.y,(1-u)*2.5+.38,0,tau);c.fill();
      if(i%2===0)light(c,pt.x,pt.y,k*.024,'#ffbc32',.26*s.bloom);
      if(i<s.density*42){
        const q=.03*k*u;
        c.fillRect(pt.x+Math.sin(i*23+t*4)*q,pt.y+Math.cos(i*13+t)*q,1.9,1.9);
      }
    }
    const r=k*(.012+.004*Math.sin(5.5*t)+.016*bell((t-.72)/.12)+.009*bell((t-1.06)/.11)+.013*bell((t-3.33)/.22))*(.31+.69*trail);
    c.globalAlpha=a;light(c,p.x,p.y,r*8,'#ffb127',s.bloom*.7);light(c,p.x,p.y,r*3,'#ffaf19',s.bloom);
    jewel(c,p.x,p.y,r*1.3,'#fffbd0');
    c.restore();
  }
}
function dew(s:Scene){
  const p=smooth(2.42,3.28,s.time)*(1-smooth(4.26,4.94,s.time));
  return {x:s.width*.5+(Math.sin(s.time*1.83)*.018-s.pan*.14)*s.scale,
    y:s.height*(.564+.35*(1-p))-.018*s.scale*Math.cos(s.time*1.88)+s.tilt*s.scale*.13,
    r:s.scale*(.021+.064*p)*s.zoom};
}
