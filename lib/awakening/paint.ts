import {clamp,tau} from './timeline';
type Ctx=CanvasRenderingContext2D;
export type Art={meadow:HTMLImageElement,galaxy:HTMLImageElement,lotus:HTMLImageElement};
export async function artwork():Promise<Art>{
  async function load(path:string){
    const image=new Image();image.decoding='async';image.src='/'+path+'.webp';
    await image.decode();return image;
  }
  const [galaxy,meadow,lotus]=await Promise.all(['galaxy','meadow','lotus'].map(load));
  return {galaxy,meadow,lotus};
}
export function jewel(c:Ctx,x:number,y:number,r:number,fill:string){
  c.save();c.translate(x,y);c.scale(r*.72,r);c.fillStyle=fill;
  c.beginPath();c.moveTo(0,-1);
  for(let i=0;i<4;i++){c.quadraticCurveTo(.05,-.05,1,0);c.rotate(Math.PI/2)}
  c.fill();c.restore();
}
export function light(c:Ctx,x:number,y:number,r:number,color:string,amount:number){
  if(amount<=0||r<=0)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffddf');g.addColorStop(.1,color+'cf');g.addColorStop(.33,color+'59');g.addColorStop(1,color+'00');
  c.save();c.globalAlpha*=clamp(amount);c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
export function seal(c:Ctx,x:number,y:number,r:number,t:number){
  c.save();c.translate(x,y);c.rotate(t*.02);c.strokeStyle='#ffda80';c.fillStyle='#f4dca7';c.lineWidth=1;
  for(const [a,opacity] of [[1,.48],[.92,.23],[.67,.5],[.64,.21],[.42,.32]]){
    c.globalAlpha=opacity;c.beginPath();c.arc(0,0,a*r,0,tau);c.stroke();
  }
  for(let i=0;i<96;i++){
    c.rotate(tau/96);
    c.globalAlpha=i%4?.43:.86;
    c.beginPath();c.moveTo(.74*r,0);c.lineTo(r*(i%4?.82:.9),0);c.stroke();
    if(i%12===0)jewel(c,r,0,.09*r,'#ffdb84');
  }
  c.globalAlpha=1;light(c,0,0,r,'#ffae2a',.77);jewel(c,0,0,.48*r,'#ffdd7b');jewel(c,0,0,.32*r,'#fffff3');
  c.restore();
}
