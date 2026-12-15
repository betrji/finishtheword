import {Lettering} from './lettering';
import {Radiance} from './radiance';
import {Field} from './field';
import {defaultShot,sample,type Shot,type Registration,smooth} from './timeline';
type Ctx=CanvasRenderingContext2D;
import {atmosphere,paintedSky} from './firmament';
import {Descent} from './descent';
import {seal,type Art} from './paint';
export {artwork} from './paint';
export class Engine {
  private ctx:Ctx;
  private titles:Lettering;
  private gpu:ReturnType<typeof atmosphere>=null;
  private backup:ReturnType<typeof paintedSky>;
  private descent=new Descent();
  private field=new Field();
  private radiance=new Radiance();
  moving=false;
  quality=1;
  private covered=false;
  private lastAlpha='';
  width=0;height=0;
  registration:Registration={x:0,y:0,unit:1};
  mode='Canvas';
  constructor(private canvas:HTMLCanvasElement,private sky:HTMLCanvasElement,private art:Art,letters:HTMLCanvasElement,tile:HTMLDivElement){
    this.titles=new Lettering(letters,tile);
    this.backup=paintedSky(art);
    try {this.gpu=atmosphere(sky,art)}catch(err){console.warn('Using painted sky',err);this.gpu=null}
    if(this.gpu)this.mode='WebGL';
    this.ctx=canvas.getContext('2d')!;
    if(matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<5)this.quality=.76;
    if(document.documentElement.dataset.effects==='low')this.quality=.48;
  }
  resize(){
    const w=this.width=this.canvas.clientWidth,h=this.height=this.canvas.clientHeight;
    const budget=this.moving?(this.gpu?2100000:1670000)*this.quality:2150000;
    const pixel=Math.min(devicePixelRatio,1.6,Math.sqrt(budget/(w*h||1)));
    for(const surface of [this.canvas,this.sky]){
      const width=Math.max(1,Math.round(w*pixel)),height=Math.max(1,Math.round(h*pixel));
      if(surface.width!==width)surface.width=width;
      if(surface.height!==height)surface.height=height;
    }
    this.ctx.setTransform(pixel,0,0,pixel,0,0);
    this.registration=this.titles.measure(w,h);
  }
  paint(seconds:number,shot:Shot=defaultShot,cover=false){
    const c=this.ctx,w=this.width,h=this.height;
    if(!w||!h)return;
    const s=sample(cover?1.25:seconds,w,h,shot,this.quality,this.registration);
    const covered=s.time<8.20;
    if(this.covered!==covered){
      document.documentElement.toggleAttribute('data-aw-covered',covered);
      this.covered=covered;
    }
    const alpha=String(1-smooth(8.32,9.42,s.time));
    if(alpha!==this.lastAlpha)this.canvas.parentElement!.style.opacity=this.lastAlpha=alpha;
    this.titles.draw(s);
    if(alpha==='0')return;
    if(this.gpu?.draw(s))c.clearRect(0,0,w,h);
    else this.backup(c,s);
    if(cover){seal(c,w*.5,h*(h<=540?.21:.31),Math.min(h*.087,w*.145),s.time);return}
    this.descent.air(c,s);
    this.field.draw(c,s);
    this.descent.drop(c,s,this.art);
    this.descent.guide(c,s);
    this.radiance.draw(c,s,this.art);
  }
  dispose(){ document.documentElement.removeAttribute('data-aw-covered');this.titles.dispose();this.gpu?.dispose(); this.canvas.width=this.sky.width=1; }
}
