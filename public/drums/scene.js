import {pads} from './kit.js'
import {plane,bones,relative} from './hands.js'

// Coordinates use the same camera basis as the tracked fingertips, including in orbit view.
const layout=[
  [.182,.135,.125,.39,-.10],[.423,.158,.104,.62,-.08],[.676,.114,.115,.41,-.12],
  [.126,.333,.096,.48,.12],[.355,.347,.128,.58,.13],[.635,.342,.126,.56,.12],
  [.847,.239,.125,.46,-.025],[.421,.525,.075,.59,.21],[.571,.525,.075,.59,.21]
].map(([x,y,r,tilt,depth])=>({x,y:y/.6,r,tilt,depth,enabled:true}))

const tau=2*Math.PI,green='#a3ff56',white='#ecf2f4'
const rgb=(a)=>'rgba(238,246,250,'+a+')'
function path(c,points,stroke,width=1,fill=null,closed=false){
  c.beginPath()
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  if(closed)c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function dot(c,[x,y],r,fill,line=null,width=1){
  c.beginPath();c.arc(x,y,r,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
}
function gradient(c,x,y,r,colors){
  const g=c.createLinearGradient(x-r,y-r*.33,x+r,y+r*.33)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
export class DrumScene{
  constructor(canvas,app){
    this.canvas=canvas
    this.app=app
    this.c=canvas.getContext('2d')
    this.flashes=new Map()
    this.hands=[]
    this.angle=0
    this.map=canvas.id==='overlay'
    this.refresh=()=>{if(!this.raf)this.raf=requestAnimationFrame(()=>this.draw())}
    new ResizeObserver(this.refresh).observe(canvas)
    this.refresh()
  }
  project(p){
    const x=p.x-.5,z=p.z,cos=Math.cos(this.angle),sin=Math.sin(this.angle)
    const scale=this.angle ? .82 : 1
    return [this.w*(.5+scale*(x*cos+z*sin)),this.h*.5+this.w*scale*(p.y-this.aspect*.5)]
  }
  point(id,u=0,v=0,down=0){
    return this.project(plane(this.zones[id],this.aspect,u,v,down))
  }
  // Invert the projected disc axes for pointer hits, including rotated views.
  pick(event){
    const rect=this.canvas.getBoundingClientRect()
    const px=event.clientX-rect.left-this.ox,py=event.clientY-rect.top-this.oy
    for(const id of [...(this.order||[])].reverse()){
      const [x,y]=this.point(id),a=this.point(id,1),b=this.point(id,0,1)
      const v=(py-y)/(b[1]-y),u=(px-x-v*(b[0]-x))/(a[0]-x)
      if(Number.isFinite(u+v)&&u*u+v*v<=1)return {id,u,v}
    }
  }
  strike(id,contact){
    this.flashes.set(id,{at:performance.now(),...contact})
    this.refresh()
  }
  grid(){
    const c=this.c
    for(let i=-12;i<=12;i++){
      const grid=(x,y)=>this.project({x:.5+x*.073,y:this.aspect*.58+y*.042,z:y*.055})
      path(c,[grid(i,-12),grid(i,12)],rgb(.041))
      path(c,[grid(-12,i),grid(12,i)],rgb(.041))
    }
  }
  hardware(id){
    const c=this.c, z=this.zones[id],r=this.w*z.r
    if(id>6)return
    const [x,y]=this.point(id)
    const bottom=Math.min(this.h*.82,y+r*(id===0||id===2?2.68:1.03))
    const line=(a,b,thick)=>{
      path(c,[a,b],'#050709',thick+3)
      path(c,[a,b],'#687076',thick)
      path(c,[a,b],'#bac5c9',.9)
    }
    const hub=[x,bottom-r*.34]
    for(const side of [-1,1,0]){
      const end=[x+side*r*.52,bottom+(side?0:r*.17)]
      line(hub,end,3)
      dot(c,end,3,'#131719','#818789')
    }
    line([x,y],hub,5)
    for(const t of [.45,.83]){
      const cy=y+(hub[1]-y)*t
      c.fillStyle='#8a949a';c.fillRect(x-6,cy,12,4)
      c.fillStyle='#222a2c';c.fillRect(x-5,cy+1,10,2)
    }
  }
  drum(id,now){
    const z=this.zones[id],c=this.c
    const [name,key]=pads[id],type=pads[id][7]
    const [x,y]=this.point(id)
    const r=z.r*this.w*(this.angle ? .82 : 1)
    const cym=type==='cym',foot=type==='foot'
    const depth=z.r*(foot ? .17 : cym ? .09 : id===4 ? .38 : .62)
    const at=(a,size=1,down=0)=>this.point(id,size*Math.cos(a),size*Math.sin(a),down)
    const rim=(size=1,d=0,start=0,end=tau)=>range(65,i=>at(start+i*(end-start)/64,size,d))
    const flash=this.flashes.get(id),age=now-(flash?.at??-2000)
    const hot=age<330,selected=this.map&&this.app.selected()===id
    const accent=hot||selected?green:white
    const shell=gradient(c,x,y,r,['#495154','#171b1e','#42494d','#181d21','#0b0f11','#42494d'])
    const head=gradient(c,x,y,r,cym?['#3a4449','#727d80','#333d40','#687174','#232a2f']:
      ['#252c30','#394246','#242c30'])
    const stroke=Math.max(.9,this.w/710)
    const line=(a,b,color,width=1)=>path(c,[a,b],color,width)
    const low=rim(1,depth),top=rim()
    if(!this.map){
      c.save();c.shadowColor='#000';c.shadowBlur=17;c.shadowOffsetY=9
      path(c,low,null,0,'#080b0c',true);c.restore()
    }
    path(c,low,this.map?rgb(.56):'#8f9a9e',stroke,this.map?rgb(.04):shell,true)
    path(c,[...rim(1,0,0,Math.PI),...rim(1,depth,0,Math.PI).reverse()],null,0,this.map?rgb(.09):shell,true)
    if(!cym){
      for(let i=0;i<=10;i++){
        const a=i*Math.PI/10
        const p=at(a),q=at(a,1,depth)
        line(p,q,rgb(.38),1)
        if(!this.map&&i%2===1){
          line(at(a,1,depth*.14),at(a,1,depth*.82),'#0d1215',7)
          line(at(a,1,depth*.14),at(a,1,depth*.82),'#c3ccce',3)
          dot(c,at(a,1,depth*.77),2.4,'#8b9698')
        }
      }
      path(c,rim(1,depth*.86,0,Math.PI),rgb(.45),stroke)
    }
    path(c,top,accent,stroke*(selected?2.3:1.45),this.map?'rgba(220,236,245,.18)':head,true)
    if(!this.map&&cym){
      for(let i=1;i<40;i++)path(c,rim(i/40),i%2?rgb(.18):'#050d1155',.7)
      for(let i=0;i<44;i++){
        const a=tau*i/44
        path(c,[[x,y],at(a,.98),at(a+tau/44,.98)],null,0,rgb(.21*Math.pow(Math.cos(2*a+id),6)),true)
      }
      path(c,rim(.24,-z.r*.036),'#e2e8e9a8',1,shell,true)
      dot(c,[x,y-3],r*.069,'#101315','#acb7b9')
      dot(c,[x,y-3],r*.026,white)
    }else{
      path(c,rim(.94),rgb(.75),stroke)
      path(c,rim(.9),rgb(.24))
      if(!this.map&&!foot)for(let i=0;i<10;i++)dot(c,at(i*tau/10,.967),r*.018,white,'#121920')
    }
    if(this.map){
      path(c,rim(.32),rgb(.36))
      path(c,rim(.79),rgb(.28))
      for(let i=0;i<8;i++)line(at(i*tau/8,.79),at(i*tau/8),rgb(.58))
      line(at(0,.08),at(Math.PI,.08),white)
      line(at(Math.PI/2,.16),at(-Math.PI/2,.16),white)
    }
    if(hot){
      c.save();c.globalAlpha=1-age/330
      path(c,top,green,3,'rgba(158,255,68,.35)',true);c.restore()
    }
    const fs=clamp(this.w*(this.map ? .013 : .016),10,15)
    c.save();c.textAlign='center';c.textBaseline='middle'
    c.font='600 '+fs+'px Inter, system-ui, sans-serif'
    const showKey=!this.map&&!this.canvas.parentElement.classList.contains('nokeys')
    const text=name,tw=c.measureText(text).width
    const ly=y+(this.map?-r*z.tilt*.57:cym?r*.24:0)
    const keyW=showKey?fs*1.65:0
    const width=tw+keyW+fs*1.35
    c.beginPath();c.roundRect(x-width/2,ly-fs*.92,width,fs*1.84,fs*.48)
    c.fillStyle=this.map?'#080c10c2':'#101518eb';c.fill()
    if(showKey){
      c.fillStyle=green
      c.fillText(key,x-width/2+fs*1.12,ly)
      line([x-width/2+keyW+1,ly-fs*.48],[x-width/2+keyW+1,ly+fs*.48],rgb(.24))
    }
    c.fillStyle=accent
    c.fillText(text,x+keyW/2,ly);c.restore()
  }
  skeleton(hand){
    const c=this.c
    const p=hand.points.map(j=>this.project(j))
    const joint=this.app.settings.contact==='21'?21:8
    const guide=hand.points[joint]
    let near=null
    for(const id of this.order){
      if(id>6)continue
      const local=relative(guide,this.zones[id],this.aspect)
      if(Math.hypot(local.u,local.v)>1||Math.abs(local.height)>.17)continue
      if(!near||Math.abs(local.height)<Math.abs(near.height))near={...local,id}
    }
    if(near){
      const projected=this.point(near.id,near.u,near.v)
      c.save()
      c.setLineDash([3,3])
      path(c,[projected,p[joint]],green,1.7)
      c.restore()
      dot(c,projected,6,near.height>0?green:'#06080980',white)
    }
    for(const chain of bones){
      const points=chain.map(k=>p[k])
      path(c,points,'#080d12bd',5.5)
      path(c,points,white,2.2)
    }
    p.slice(0,21).forEach((pos,k)=>{
      dot(c,pos,k===0?5:3.3,white,'#121617',1)
    })
    const selected=this.app.settings.contact
    for(const k of selected==='auto'?[4,8,12,16,20]:[Number(selected)]){
      dot(c,p[k],6,green,'#122507',1.8)
      dot(c,p[k],10,null,green)
    }
  }
  draw(){
    this.raf=0
    const now=performance.now()
    const {canvas,c}=this
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const ratio=Math.min(2,devicePixelRatio||1)
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
    }
    c.setTransform(ratio,0,0,ratio,0,0)
    c.clearRect(0,0,w,h)
    this.w=this.map?w:Math.min(w,h/.6)
    this.h=this.map?h:this.w*.6
    this.aspect=this.h/this.w
    this.ox=(w-this.w)/2;this.oy=(h-this.h)/2
    c.translate(this.ox,this.oy)
    c.lineJoin='round';c.lineCap='round'
    this.zones=this.map?this.app.settings.zones:layout
    this.order=this.zones.map((_,i)=>i).filter(i=>this.zones[i].enabled)
      .sort((a,b)=>this.zones[a].y-this.zones[b].y)
    if(!this.map||this.angle)this.grid()
    if(!this.map)for(const id of this.order)this.hardware(id)
    for(const id of this.order)this.drum(id,now)
    if(this.map){
      for(const hand of this.hands)this.skeleton(hand)
      if(this.app.settings.tips&&!this.angle)this.tips?.forEach((tip,k)=>{
        if(tip)dot(c,[tip[0]*w,tip[1]*h],6,k?'#ff64ac':green,white,2)
      })
    }
    for(const [id,f] of this.flashes){
      const age=now-f.at
      if(age>1100){this.flashes.delete(id);continue}
      if(Number.isFinite(f.u)){
        const p=this.point(id,f.u,f.v)
        dot(c,p,5,green,'#091009',2)
        dot(c,p,10+Math.min(1,age/300)*6,null,green,1.5)
      }
      if(age<350)this.refresh()
      else if(!this.clearTimer)this.clearTimer=setTimeout(()=>{this.clearTimer=null;this.refresh()},770)
    }
  }
}
function clamp(n,a,b){return Math.max(a,Math.min(n,b))}
