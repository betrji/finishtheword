import {bell, clamp, mix, project, rng, smooth, tau, type Scene} from './timeline';

type Brush=CanvasRenderingContext2D;
type Ink=string|CanvasGradient;
const papers=[
  ['#9d6f30','#e9c976','#fff4bc','#fffff1','#fff9e0'], // oxeye daisy
  ['#7e190f','#e53d0c','#ff8814','#ffc73c','#ffe892'], // poppy
  ['#252959','#3f4ca4','#538bd4','#94dfff','#bcf9ff'], // cornflower
];

function graded(g:CanvasGradient,inks:string[]){
  inks.forEach((tone,i)=>g.addColorStop(i/(inks.length-1),tone));
  return g;
}
function disc(c:Brush,x:number,y:number,w:number,h:number,tone:Ink){
  c.fillStyle=tone;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();
}

// The flower head is printed once, like the engraved petals in the landscape.
// Its rotation and foreshortening follow the tip of its moving stem.
function blossom(c:Brush,kind:number){
  const r=rng(340+kind),p=papers[kind],poppy=kind===1,corn=kind===2;
  const count=poppy?5:corn?13:19;
  c.save();c.translate(128,128);c.scale(.94,.94);
  for(let i=0;i<count;i++){
    // Offset every other petal to let light peek through the outer layer.
    c.save();c.rotate(i*tau*(poppy?1:2)/count+r()*.065);
    c.scale(.84+.22*r(),.85+.15*r());
    const w=poppy?72:corn?18:13;
    c.beginPath();c.moveTo(-3,-5);
    c.bezierCurveTo(-w*.4,-36,-1.12*w,-82,-w*.78,-106);
    if(corn){
      for(let j=0;j<4;j++){
        c.lineTo(w*(j*.54-1),-122+r()*10);
        c.lineTo(w*(j*.54-.75),-96+r()*6);
      }
    }else{
      c.bezierCurveTo(-w*.63,-116,-w*.26,-124,0,-118);
      c.bezierCurveTo(.2*w,-121,.69*w,-118,.9*w,-107);
    }
    c.bezierCurveTo(w,-75,w*.42,-21,1,-5);
    c.closePath();
    c.fillStyle=graded(c.createLinearGradient(0,-22,4,-113),[p[0],p[1],p[2],p[3]]);
    c.strokeStyle='#42271c83';c.lineWidth=.94;c.fill();c.stroke();
    c.clip();
    for(let k=0;k<(poppy?48:11);k++){
      const x=(2*r()-1)*w;
      c.lineWidth=r()+.32;
      c.strokeStyle=k%3===0?'#fffbd499':poppy?'#ff531459':'#36221632';
      c.beginPath();c.moveTo(x*.35,-24-r()*48);
      c.quadraticCurveTo(x*.59,-86,x*1.27,-115-r()*5);c.stroke();
    }
    c.restore();
  }
  const size=poppy?23:corn?41:30;
  const kernel=graded(c.createRadialGradient(0,-size*.51,0,0,0,size),
    corn?['#859ee0','#24386a','#1a1c3e']:poppy?['#ffef8d','#d87f15','#722e0e']:['#ffeb75','#fbb426','#ad5118']);
  disc(c,0,0,size,size,kernel);
  for(let i=0;i<176;i++){
    const d=Math.sqrt(i/176)*size*1.09,x=Math.sin(i*2.39996)*d,y=Math.cos(i*2.39996)*d;
    disc(c,x,y,1.7,2.3,r()<.4?'#33111767':corn?'#aabfff':'#fff6b887');
  }
  c.restore();
}

function tuft(c:Brush,index:number){
  const r=rng(29+index),inks=[['#0a3932','#2a6d47','#8aab40'],['#15462e','#5c9139','#d4c45f'],['#143f31','#347845','#bae066']][index];
  const tone=graded(c.createLinearGradient(0,233,0,18),inks);
  for(let j=0;j<38;j++){
    const x=57+139*r(),lean=(x-114)*.4+45*(r()-.5);
    const h=65+165*r(),w=1.6+7*r(),base=256-39*r();
    c.beginPath();c.moveTo(x-w,base);c.quadraticCurveTo(x+lean*.2,256-h*.68,x+lean,256-h);
    c.quadraticCurveTo(x+lean*.4+w,256-h*.57,x+w,base);
    c.fillStyle=tone;c.fill();
    c.beginPath();c.moveTo(x,base);c.quadraticCurveTo(x+lean*.21,256-h*.68,x+lean,256-h);
    c.strokeStyle=j%4===0?'#ffde7e8f':'#14352388';c.lineWidth=1.42;c.stroke();
  }
  // The grass blends back into the print before the sprite edge. The mask
  // is baked once, leaving overlapping stems free to move independently.
  c.globalCompositeOperation='destination-in';
  c.fillStyle=graded(c.createLinearGradient(0,98,0,255),['#fff','#ffffffdc','#ffffff55','#ffffff0b','#ffffff00']);
  c.fillRect(0,0,256,256);
  c.globalCompositeOperation='source-over';
}

function print(kind:number,night:boolean){
  const art=document.createElement('canvas');
  art.width=art.height=256;
  const brush=art.getContext('2d')!;
  if(kind<3)blossom(brush,kind);else tuft(brush,kind-3);
  if(night){
    brush.globalCompositeOperation='source-atop';
    brush.fillStyle=kind<3?'#11286689':'#061934a6';
    brush.fillRect(0,0,256,256);
  }
  return art;
}

type Plant={
  x:number,z:number,height:number,radius:number,kind:number,phase:number,tip:number,
  crowd:number,lean:number,priority:number
};

export class Field{
  private plates:HTMLCanvasElement[][]=[[],[]];
  private plants:Plant[]=[];
  constructor(){
    const r=rng(2355);
    const sow=(x:number,z:number,h:number,size:number,kind:number,crowd:number,priority=0)=>{
      this.plants.push({x,z,height:h,radius:size,kind,crowd,priority,
        phase:r()*tau,tip:.48+r()*.45,lean:(r()-.5)*.24});
    };
    // Each successive bank is closer to the final camera. The first bank
    // falls away as the camera pulls back through the taller foreground.
    for(let i=0;i<720;i++){
      const z=-3.35+8.82*r(),x=(r()-.5)*7.4;
      const flower=i%4===0;
      const height=flower?.39+r()*.48:.26+r()*.53;
      const kind=flower?(r()<.48?0:r()<.55?1:2):3+Math.floor(3*r());
      sow(x,z,height,flower?.035+r()*.079:.18+r()*.14,kind,0,r());
    }
    for(const side of [-1,1]){
      for(let i=0;i<69;i++){
        const flower=i%3===0;
        const z=i<38?-.18-r()*1.2:2.3+r()*1.49;
        const offset=(i<38?.27:.45)+r()*.37;
        const kind=flower?i%5<3?0:r()<.5?1:2:3+Math.floor(3*r());
        sow(side*offset*(i<38?1.32-z:5.83-z),z,
          flower?.51+r()*.34:.33+r()*.45,flower?.049+r()*.089:.21,kind,1,r()*.65);
      }
    }
    // Hand-composed flowers at the edge of the camera's macro focus.
    sow(-.41,-.18,.899,.165,0,2);
    sow(-.215,-.05,.692,.078,2,2);
    sow(.433,-.23,.867,.147,1,2);
    sow(.248,-.11,.734,.116,0,2);
    sow(.633,-.46,.991,.084,2,2);
    this.plants.sort((a,b)=>a.z-b.z);
  }
  draw(c:Brush,s:Scene){
    const alpha=s.earth*(1-smooth(7.95,9.2,s.time));
    if(!alpha)return;
    const {width:w,height:h,wind}=s;
    const opening=1-smooth(4.34,5.56,s.time);
    const moment=s.waveAge;
    const night=Number(s.night);
    const sprites=this.plates[night];
    const aspect=w/s.scale;
    c.save();
    for(const v of this.plants){
      if(v.priority>s.quality*.52+.48)continue;
      const hero=v.crowd===2;
      // A wider bed of stems on ultrawide monitors, anchored to the same
      // central clearing. Keep a tall phone's horizon clear of petals.
      const x=v.x*aspect*(hero?1:1.06);
      const base=project(s,x,0,v.z);
      const f=base.f;
      if(base.d<.42||base.x<-f*.6||base.x>w+f*.6)continue;
      const rad=v.radius*f;
      const age=moment-Math.hypot(x,v.z)*.158;
      const wave=moment>0&&age>0?smooth(0,.075,age)*Math.sin(age*10)*Math.exp(-3.5*age)*Math.sign(x):0;
      const breeze=.097*Math.sin(.9*wind-v.z*1.12+x*2)+.05*Math.sin(3*wind+v.phase)+.24*wave;
      const lean=v.lean+breeze;
      const y=base.y+(h-s.scale)*mix(.36,.17,opening);
      const stem=v.height*f;
      const headX=base.x+lean*stem,headY=y-stem*Math.cos(lean);
      if(headY>h+rad||headX<-rad||headX>w+rad)continue;
      const side=smooth(.08,.38,Math.abs(headX/w-.5));
      const horizon=mix(.894,.61,opening)-side*mix(.074,.078,opening);
      const distant=smooth(.76,.97,y/h);
      const thinning=v.kind<3?1:mix(.34+.66*distant,1,opening);
      const opacity=alpha*thinning*smooth(horizon-mix(.038,.065,opening),horizon+.038,headY/h)*
        smooth(.45,.95,base.d)*(hero?opening:1)*smooth(.23,.39,headY/h);
      if(opacity<.004)continue;
      const sprite=sprites[v.kind]??=print(v.kind,s.night);
      c.globalAlpha=opacity;
      if(v.kind>=3){
        c.save();c.translate(base.x,y);c.transform(1,0,-lean,1,0,0);
        c.drawImage(sprite,-rad,-stem,2*rad,stem);
        c.restore();
        continue;
      }
      const bendX=base.x+lean*stem*.11;
      c.lineWidth=Math.max(1.12,rad*.082);
      const root=y<h+stem*.35?c.createLinearGradient(0,y,0,y-stem*.36):null;
      const stalk=s.night?'#173b3e':'#295634';
      c.strokeStyle=root?graded(root,[stalk+'00',stalk+'55',stalk]):stalk;
      c.beginPath();c.moveTo(base.x,y);c.quadraticCurveTo(bendX,y-stem*.63,headX,headY);c.stroke();
      if(rad>9){
        const edge=s.night?'#7baea6':'#e5dc7b';
        c.lineWidth=rad*.024;
        c.strokeStyle=root?graded(c.createLinearGradient(0,y,0,y-stem*.36),[edge+'00',edge+'55',edge]):edge;
        c.stroke();
        for(let i=0;i<2;i++){
          const u=.46+i*.19,dx=(i?1:-1)*rad;
          const ax=base.x+lean*stem*(u*u+.22*(1-u)*u);
          const ay=mix(y,headY,u*u+1.26*(1-u)*u);
          c.fillStyle=s.night?'#204546':'#387043';
          c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo(ax+.24*dx,ay-rad*.74,ax+dx*1.16,ay-rad*.86);
          c.quadraticCurveTo(ax+.36*dx,ay-rad*.19,ax,ay);c.fill();c.stroke();
        }
      }
      const lift=hero?.8:v.tip;
      c.save();c.translate(headX,headY);c.rotate(lean*1.4+Math.cos(v.phase)*.21+.13*wave);
      c.scale(1,lift+.08*Math.sin(v.phase+wind));c.rotate(.16*Math.sin(wind*.7+v.phase));
      c.drawImage(sprite,-rad,-rad,rad*2,rad*2);
      const shimmer=(.11+.065*Math.cos(x*4+wind)+.13*s.sun+.41*bell((age-.14)*5))*s.bloom;
      if(rad>5&&shimmer>.04){
        c.globalAlpha=opacity*clamp(shimmer);c.globalCompositeOperation='screen';
        c.drawImage(sprite,-rad,-rad,rad*2,rad*2);
      }
      c.restore();
    }
    c.restore();
  }
}
