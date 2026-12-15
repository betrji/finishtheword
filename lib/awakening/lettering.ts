import {smooth,mix,clamp,bell,tau,type Scene} from './timeline';
import {jewel, light} from './paint';

type Glyph={letter:string,x:number,y:number,size:number,italic:boolean};
const face='"DM Serif Display", Georgia, serif';
export class Lettering {
  private c:CanvasRenderingContext2D;
  private heading:Glyph[]=[];
  private logo?:DOMRect;
  private targetSize=39;
  private previous=true;
  private wasTitle=false;
  private baseWidth=39;
  private parked=false;
  private lastBloom=0;
  constructor(readonly layer:HTMLCanvasElement,private tile:HTMLDivElement){
    this.c=layer.getContext('2d')!;
  }
  measure(w:number,h:number){
    this.parked=false;
    const ratio=Math.min(2,window.devicePixelRatio,Math.sqrt(2400000/(w*h||1)));
    if(this.layer.width!==Math.floor(w*ratio))this.layer.width=Math.floor(w*ratio);
    if(this.layer.height!==Math.floor(h*ratio))this.layer.height=Math.floor(h*ratio);
    this.c.setTransform(ratio,0,0,ratio,0,0);
    this.logo=document.querySelector('.shell>header .logo-tile')?.getBoundingClientRect();
    this.targetSize=document.querySelector<HTMLElement>('.shell>header .logo-tile')?.offsetWidth||39;
    this.baseWidth=(this.tile.firstElementChild as HTMLElement).offsetWidth||39;
    this.heading=[];
    for(const e of document.querySelectorAll<HTMLElement>('.atlas-heading h1>span,.atlas-heading h1>em')){
      const n=e.firstChild;
      if(!n||n.nodeType!==3)continue;
      const size=parseFloat(getComputedStyle(e).fontSize), range=document.createRange();
      const box=e.getBoundingClientRect(),italic=e.tagName==='EM';
      Array.from(n.textContent||'').forEach((letter,i)=>{
        range.setStart(n,i);range.setEnd(n,i+1);
        const b=range.getBoundingClientRect();
        this.heading.push({letter,x:b.left+b.width/2,y:box.top+box.height*.5,size,italic});
      });
    }
    const mat=document.querySelector<SVGSVGElement>('.atlas-sky .ascent-art')?.getScreenCTM();
    return mat&&mat.a?{x:mat.e,y:mat.f+345*mat.d,unit:mat.a}:{x:w*.5,y:h*.54,unit:Math.min(w/600,h/970)};
  }
  private stamp(x:number,y:number,size:number,angle:number,opacity:number){
    const width=this.baseWidth;
    this.tile.style.transform='translate('+x+'px,'+y+'px) rotate('+angle+'rad) scale('+size/width+') translate(-50%,-50%)';
    this.tile.style.opacity=String(opacity);
  }
  private letter(ch:string,x:number,y:number,size:number,opacity:number,color:string,italic=false){
    if(opacity<=0)return;
    const c=this.c;
    c.save();c.fillStyle=color;c.font=(italic?'italic ':'')+'400 '+size+'px '+face;
    c.globalAlpha=clamp(opacity);
    c.shadowColor='#031728a6';c.shadowOffsetY=3;c.shadowBlur=size*.08;
    c.textAlign='center';c.textBaseline='middle';c.fillText(ch,x,y+size*.016);c.restore();
  }
  draw(s:Scene){
    const {width:w,height:h,time:t,scale:k}=s,c=this.c;
    const paper='#fff8e6',gold='#ffdc81';
    // The D is a stationary glint during the ascent. Reuse its sharp
    // typography surface until a seek, resize or its flight to the title.
    const parked=t>=4.9&&t<7.91;
    if(parked&&this.parked&&this.lastBloom===s.bloom)return;
    this.lastBloom=s.bloom;
    this.parked=parked;
    if(t<2.78&&!this.previous)return;
    this.previous=t>=2.78;
    c.clearRect(0,0,w,h);
    if(this.tile.style.opacity!=='0')this.tile.style.opacity='0';
    const title=smooth(9.13,9.41,t);
    const css=document.documentElement.style;
    if(t>8.95||this.wasTitle)for(const [key,v] of Object.entries({header:smooth(8.96,9.72,t),brand:smooth(9.35,9.57,t),title,
      copy:smooth(9.06,9.58,t),controls:smooth(9.26,9.82,t),options:smooth(9.39,9.97,t)})){
      if(css.getPropertyValue('--aw-'+key)!==String(v))css.setProperty('--aw-'+key,String(v));
    }
    this.wasTitle=t>8.95;
    if(t<2.78)return;
    const x=w*.5,y=h*.274,size=Math.min(w*.163,h*.136),space=size*.94;
    // A single glyph persists across each handoff. The two endpoints never
    // appear at once. The W passes through the original, scored game tile.
    const first=smooth(3.28,3.55,t),second=smooth(3.8,4.05,t),final=smooth(4.34,4.87,t);
    const fadeIn=smooth(2.89,3.08,t);
    if(t<4.55){
      const incoming=smooth(3.35,3.53,t),outgoing=smooth(3.76,3.91,t);
      const a=fadeIn*(1-smooth(3.25,3.45,t));
      for(let j=0;j<3;j++)this.letter('WIN'[j],x+space*(j-1.5)-first*size*.3,y,size,a,paper);
      const dx=mix(1.5,-1,first);
      this.letter('D',x+space*dx,y-Math.sin(first*Math.PI)*size*.48,size,fadeIn*(1-outgoing),gold);
      this.letter('E',x,y+(1-incoming)*size*.2,size,incoming*(1-outgoing),paper);
      const wx=x+space*mix(1,-1.5,second),wy=y-size*.52*Math.sin(Math.PI*second);
      const transform=smooth(3.55,3.69,t)*(1-smooth(4.11,4.23,t));
      const late=1-smooth(4.27,4.51,t);
      this.letter('W',wx,wy,size,incoming*clamp(1-4*transform)*late,gold);
      if(transform>0)this.stamp(wx,wy,size*(.74+.07*transform),-.09+.12*Math.sin(second*tau),transform);
      for(let j=0;j<2;j++)this.letter('OR'[j],x+space*(j-.5),y+(1-second)*size*.16,size,smooth(3.88,4.06,t)*late,paper);
      c.save();c.globalAlpha=.9*fadeIn*late;
      for(const side of [-1,1]){
        const end=x+side*space*(2.15-.43*(first-second));
        jewel(c,end,y,size*.092,gold);
        c.strokeStyle=gold;c.lineWidth=1;c.beginPath();c.moveTo(end+side*size*.18,y);c.lineTo(end+side*size*.61,y);c.stroke();
      }
      c.restore();
    }
    if(t<3.9)return;
    const gather=smooth(7.91,8.39,t),place=smooth(8.32,8.82,t);
    const lead=this.heading[0]??{x:w*.33,y:h*.18,size};
    const parkX=w*.5-Math.min(w*.34,k*.58),parkY=h*.25;
    const dx=mix(mix(mix(x+space*1.5,parkX,final),x,gather),lead.x,place);
    const dy=mix(mix(mix(y,parkY,final)-size*.65*Math.sin(final*Math.PI),lead.y,gather),lead.y,place);
    const tiny=final*(1-gather);
    const ds=mix(size*(1-.9*tiny),lead.size,place);
    const visible=1-title;
    c.save();c.globalAlpha=smooth(4.3,4.5,t)*visible;
    if(tiny>0){
      light(c,dx,dy,Math.min(40,size*.4),gold,.75*tiny*s.bloom);
      jewel(c,dx,dy,Math.min(8,size*.08)*tiny,'#fff1ac');
    }
    c.restore();
    this.letter('D',dx,dy,ds,visible*smooth(3.92,4.06,t)*(1-.94*tiny),place<.5?gold:paper);
    if(t<8)return;
    this.heading.slice(1).forEach(({letter,x:lx,y:ly,size:sz,italic},i)=>{
      const p=smooth(8.43+i*.052,8.83+i*.052,t);
      this.letter(letter,lx+sz*.19*(1-p),ly+(1-p)*sz*.28,sz,visible*p,paper,italic);
    });
    if(this.heading.length){
      const a=this.heading.at(-1)!;
      for(const side of [-1,1]){
        const px=side>0?a.x+a.size*.55:lead.x-lead.size*.62;
        light(c,px,lead.y,a.size*.6,gold,bell((t-9.21)/.18)*s.bloom);
        jewel(c,px,lead.y,a.size*.18*bell((t-9.24)/.21),gold);
      }
    }
    if(this.logo&&t>8.06){
      const f=smooth(8.06,9.34,t),l=this.logo;
      const px=mix(parkX,l.left+l.width/2,f);
      const py=mix(parkY,l.top+l.height/2,f)-k*.053*Math.sin(f*Math.PI);
      this.stamp(px,py,mix(size*.41,this.targetSize,f),-.087-.22*Math.sin(f*tau),smooth(8.06,8.47,t)*(1-smooth(9.35,9.57,t)));
    }
  }
  dispose(){
    this.layer.width=1;
    for(const k of ['header','brand','title','copy','controls','options'])document.documentElement.style.removeProperty('--aw-'+k);
  }
}
