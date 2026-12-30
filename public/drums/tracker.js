import {HandSpace,startHands} from './hands.js'
import {pads} from './kit.js'
export const defaultZones=()=>pads.map(([, , , ,x,y,r])=>({x:x/900,y:y/560,r:r?r/1100:.062,enabled:true,gain:1}))
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
export class Tracker{
 constructor(video,engine,settings,emit,update,error){
  Object.assign(this,{video,engine,settings,emit,update,error})
  this.canvas=document.createElement('canvas')
  this.g=this.canvas.getContext('2d',{willReadFrequently:true})
  this.reset()
 }
 reset(){
  this.epoch=(this.epoch||0)+1
  this.space=new HandSpace(this.settings)
  this.training=null;this.prev=null;this.history=[null,null];this.onsets=[];this.queue=[]
  this.states=pads.map(()=>({floor:.003,prev:0,ready:true,last:-Infinity}))
  this.stats={accepted:0,rejected:0,noise:0,fps:0}
  this.startTime=this.fpsTime=performance.now();this.frames=0
 }
 async open(){
  this.close()
  const s=this.settings,c=this.engine.start()
  const stream=await navigator.mediaDevices.getUserMedia({
    video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:60},...(s.cam?{deviceId:{exact:s.cam}}:{facingMode:'user'})},
    audio:s.mic?{autoGainControl:false,noiseSuppression:false,echoCancellation:false,...(s.input?{deviceId:{exact:s.input}}:{})}:false
  })
  try{
   this.stream=stream
   this.video.srcObject=stream
   await this.video.play()
   if(s.mic){
     if(!this.worklet){await c.audioWorklet.addModule('/drums/impact.js');this.worklet=true}
     this.mic=c.createMediaStreamSource(stream)
     this.analyzer=new AudioWorkletNode(c,'impact')
     this.analyzer.port.postMessage(s.threshold)
     this.analyzer.port.onmessage=({data:[time,power]})=>{
       if(!this.armed&&!this.training)return
       const now=performance.now(),stamp=now-(c.currentTime-time)*1000
       this.onsets.push({stamp,power});this.match(now)
     }
     this.mic.connect(this.analyzer).connect(c.destination)
   }
   for(const t of stream.getTracks())t.onended=()=>{this.close();this.error('Input disconnected. Reopen camera setup.')}
   this.reset()
   if(s.hands){
     this.vision=startHands(this.video,(result,time,epoch)=>{
       if(epoch!==this.epoch||!this.stream)return
       const now=performance.now()
       if(now-time>400){this.onHands?.([],time);return}
       const {hands,hits}=this.space.frame(result,time,this.video.videoHeight/this.video.videoWidth)
       this.onHands?.(hands,time)
       if(hits.length)this.dispatch(hits,now,Math.min(...hits.map(h=>h.time)))
     },()=>{
       this.armed=false
       this.training=null
       this.onHands?.([],0,true)
     })
   }
   let prior=-Infinity
   const step=(now,meta)=>{
    if(this.stream!==stream)return
    if(this.video.readyState>=2 && (meta || this.lastFrame!==this.video.currentTime)){
      this.lastFrame=this.video.currentTime
      const at=meta?.captureTime
      const stamp=Number.isFinite(at)&&Math.abs(at-now)<500?at:now
      if(stamp>prior){
        prior=stamp
        this.scan(now,stamp)
        this.vision?.submit(stamp,this.epoch)
      }
    }
    if(this.video.requestVideoFrameCallback)this.video.requestVideoFrameCallback(step)
    else requestAnimationFrame(t=>step(t))
   }
   step(performance.now())
  }catch(e){this.close();throw e}
 }
 close(){
  this.armed=false
  this.vision?.close();this.vision=null
  this.stream?.getTracks().forEach(t=>t.stop())
  this.stream=null;this.video.srcObject=null
  this.mic?.disconnect();this.analyzer?.disconnect()
  if(this.analyzer)this.analyzer.port.onmessage=null
  this.reset()
 }
 // Use independently timestamped mic transients to validate optical attacks.
 // One transient may support a chord of distinct pads in the same camera frame.
 learn(id,progress){
   this.reset()
   this.training={id,progress,deltas:[],powers:[],last:-Infinity,until:performance.now()+18000}
 }
 match(now){
   const s=this.settings
   this.onsets=this.onsets.filter(o=>now-o.stamp<520)
   this.queue=this.queue.filter(group=>{
    const offset=this.training?0:s.offset
    const best=this.onsets.filter(o=>(!o.used||Math.abs(o.used-group.time)<24)&&Math.abs(o.stamp-group.time-offset)<=(this.training?165:s.window))
     .sort((a,b)=>Math.abs(a.stamp-group.time-offset)-Math.abs(b.stamp-group.time-offset))[0]
    if(best){
     best.used??=group.time
     if(this.training){
      const t=this.training
      if(now-t.last>250){
       t.last=now
       t.deltas.push(best.stamp-group.time)
       t.powers.push(group.hits[0].strength*.6+best.power*.4)
       if(t.deltas.length===5){
        const sorted=t.deltas.sort((a,b)=>a-b)
        this.training=null
        if(sorted[3]-sorted[1]>80||Math.abs(sorted[2])>100){
          t.progress('Timing varied too much. Try again with slower, evenly spaced taps.')
        }else{
          s.offset=Math.round(sorted[2])
          const typical=t.powers.sort((a,b)=>a-b)[2]
          s.zones[t.id].gain=clamp(Math.round(100*(.78**(1/s.curve))/typical)/100,.25,2.5)
          t.progress('Saved · mic offset '+s.offset+' ms · zone gain '+s.zones[t.id].gain+'×')
        }
       }else t.progress(t.deltas.length)
      }
     }else if(this.armed)group.hits.forEach(h=>this.fire(h,best.power))
     return false
    }
    if(now-group.arrival>(this.training?165:Math.max(12,s.window+s.offset))){this.stats.rejected+=group.hits.length;return false}
    return true
   })
 }
 fire(contact,mic){
  const {id,strength}=contact
  const z=this.settings.zones[id]
  const power=mic===undefined?strength:strength*.6+mic*.4
  const v=clamp(Math.round(127*(power*z.gain)**this.settings.curve),1,127)
  this.stats.accepted++
  this.emit(id,v,'camera',contact)
 }
 dispatch(hits,now,stamp){
   if(now-this.startTime<650)return
   if(this.training)hits=hits.filter(h=>h.id===this.training.id)
   if((!this.armed&&!this.training)||!hits.length)return
   if(this.settings.mic||this.training){
     this.queue.push({time:stamp,arrival:now,hits})
     this.match(now)
   }else hits.forEach(h=>this.fire(h))
 }
 scan(now,stamp){
   const s=this.settings,video=this.video
   const w=320,h=Math.round(w*video.videoHeight/video.videoWidth)
   if(!h)return
   if(this.canvas.width!==w||this.canvas.height!==h){
     this.canvas.width=w;this.canvas.height=h;this.reset()
   }
   this.g.drawImage(video,0,0,w,h)
   const data=this.g.getImageData(0,0,w,h).data,luma=new Uint8Array(w*h)
   const markers=s.tips?new Uint8Array(w*h):null
   let changed=0
   for(let p=0,j=0;p<luma.length;p++,j+=4){
    const r=data[j],g=data[j+1],b=data[j+2]
    luma[p]=(r+2*g+b)>>2
    if(this.prev&&Math.abs(luma[p]-this.prev[p])>24)changed++
    if(markers)markers[p]=g>110&&g>r*1.38&&g>b*1.25?1:r>130&&b>85&&r>g*1.55&&b>g*1.3?2:0
   }
   const hits=[]
   if(this.training && now>this.training.until){
     const t=this.training;this.training=null
     t.progress('Calibration timed out. Check your mic, zone and sensitivity.')
   }
   if(this.prev && changed<luma.length*.36){
    const warm=now-this.startTime<750
    s.zones.forEach((z,id)=>{
     if(!z.enabled||((s.tips||s.hands)&&id<7))return
     const state=this.states[id],x=z.x*w,y=z.y*h,r=z.r*w,ry=r*(z.tilt??.63)
     let total=0,moved=0
     for(let row=Math.max(0,Math.ceil(y-ry));row<=Math.min(h-1,y+ry);row++){
       const dx=Math.sqrt(Math.max(0,1-((row-y)/ry)**2))*r
       for(let col=Math.max(0,Math.ceil(x-dx));col<=Math.min(w-1,x+dx);col++){
        const j=row*w+col
        total++;if(Math.abs(luma[j]-this.prev[j])>22)moved++
       }
     }
     const score=moved/Math.max(1,total)
     this.highlight?.(id,score)
     const threshold=state.floor*2.4+.004+(100-s.sensitivity)*.00072
     if(warm||score<threshold)state.floor+=(score-state.floor)*(warm?.24:.045)
     if(score<threshold*.68)state.ready=true
     if(!warm && state.ready && score>threshold && score>state.prev*1.22 && now-state.last>s.cooldown){
       hits.push({id,strength:Math.min(1,Math.sqrt(score)*2.15)})
       state.ready=false;state.last=now
     }
     state.prev=score
    })
    if(markers)this.trackTips(markers,w,h,now,hits)
    if(hits.length)this.dispatch(hits,now,stamp)
   }else this.history=[null,null]
   this.prev=luma
   if(s.mic)this.match(now)
   this.frames++
   if(now-this.fpsTime>=1000){
     this.stats.fps=Math.round(this.frames*1000/(now-this.fpsTime))
     this.frames=0;this.fpsTime=now
     this.update(this.stats)
   }
 }
 // Connected components keep background pixels out of each colored tip's center.
 trackTips(mask,w,h,now,hits){
   const tips=[null,null],stack=[]
   for(let i=0;i<mask.length;i++){
     if(!mask[i])continue
     const label=mask[i];stack.push(i);mask[i]=0
     let n=0,x=0,y=0
     while(stack.length){
       const p=stack.pop()
       n++;x+=p%w;y+=Math.floor(p/w)
       for(const q of [p-1,p+1,p-w,p+w])if(mask[q]===label){mask[q]=0;stack.push(q)}
     }
     if(n>=3&&n<w*h*.009&&n>(tips[label-1]?.n||0))tips[label-1]={n,x:x/n,y:y/n}
   }
   this.tipPositions?.(tips.map(t=>t&&[t.x/w,t.y/h]))
   tips.forEach((point,k)=>{
    const p=this.history[k],s=this.settings
    if(!point){this.history[k]=null;return}
    const q={...point,time:now,ready:p?.ready??true,last:p?.last??-Infinity}
    this.history[k]=q
    if(!p||now-p.time>120)return
    const dy=q.y-p.y,speed=dy*1000/(h*Math.max(1,now-p.time))
    if(speed<-.08)q.ready=true
    if(!q.ready||speed<.08+(100-s.sensitivity)*.006||now-q.last<s.cooldown)return
    let best=1,id=-1,contact
    s.zones.slice(0,7).forEach((z,i)=>{
      if(!z.enabled)return
      const u=clamp((z.y*h-p.y)/dy,0,1)
      const d=(((p.x+(q.x-p.x)*u)/w-z.x)/z.r)**2+((p.y+dy*u-z.y*h)/((z.tilt??.63)*w*z.r))**2
      if(d<best){
        best=d;id=i
        contact={u:((p.x+(q.x-p.x)*u)/w-z.x)/z.r,v:(p.y+dy*u-z.y*h)/((z.tilt??.63)*w*z.r),
          part:'Tip',side:k?'Pink':'Green'}
      }
    })
    if(id>=0){q.ready=false;q.last=now;hits.push({id,...contact,strength:Math.min(1,Math.sqrt(speed*.45))})}
   })
 }
}
