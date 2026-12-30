// Orthographic camera space, measured in image widths. +Y down, +Z toward the lens.
export const bones = [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],
  [9,13,14,15,16],[13,17,18,19,20],[17,0]]
const parts = {4:'Thumb',8:'Index',12:'Middle',16:'Ring',20:'Little',21:'Palm'}
const clamp = (n,a,b)=>Math.max(a,Math.min(n,b))
const distance = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const mix = (a,b,k)=>a+(b-a)*k
const blend = (a,b,t)=>({x:mix(a.x,b.x,t), y:mix(a.y,b.y,t), z:mix(a.z,b.z,t)})
export const tilt = zone=>zone.tilt ?? .63

// A disc has two in-plane axes and a normal. The same basis drives rendering and contact.
export function relative(point, zone, aspect){
  const t=tilt(zone), n=Math.sqrt(1-t*t)
  const dy=point.y-zone.y*aspect, dz=point.z-(zone.depth??0)
  return {u:(point.x-zone.x)/zone.r, v:(dy*t+dz*n)/zone.r, height:dy*n-dz*t}
}
export function plane(zone, aspect, u=0, v=0, down=0){
  const t=tilt(zone), n=Math.sqrt(1-t*t)
  return {x:zone.x+zone.r*u, y:zone.y*aspect+zone.r*v*t+down*n,
    z:(zone.depth??0)+zone.r*v*n-down*t}
}
export function region(u,v){
  const d=Math.hypot(u,v)
  return d<.32?'Center':(d>.79?'Rim':'Head')+' · '+['right','front','left','back'][(4+Math.round(Math.atan2(v,u)*2/Math.PI))%4]
}

export class HandSpace {
  constructor(settings){
    this.settings=settings
    this.tracks=[]
    this.serial=0
  }
  frame(result, stamp, aspect){
    const s=this.settings, hits=[]
    const free=new Set(this.tracks.filter(h=>stamp-h.stamp<165 && stamp>h.stamp))
    const next=[]
    for(const [i,landmarks] of result.landmarks.entries()){
      const label=result.handedness?.[i]?.[0]
      // MediaPipe handedness assumes a mirrored selfie. Inference here sees raw frames.
      const side=label?.categoryName==='Left'?'Right':'Left'
      const raw=landmarks.map(p=>({x:p.x,y:p.y*aspect,z:-p.z}))
      if(raw.length!==21||raw.some(p=>!Number.isFinite(p.x+p.y+p.z)))continue
      const wrist=raw[0]
      const score=h=>Math.hypot(wrist.x-h.points[0].x,wrist.y-h.points[0].y)+(side===h.side?0:.046)
      const nearest=[...free].sort((a,b)=>score(a)-score(b))[0]
      const old=nearest && score(nearest)<.16?nearest:null
      if(old)free.delete(old)
      // Wrist-relative Z is not camera distance. Use several palm bones as a scale cue.
      const span=[distance(raw[5],raw[17]),distance(wrist,raw[9]),distance(wrist,raw[5])]
        .sort((a,b)=>a-b)[1]
      const depth=clamp((span-.09)*2.4,-.24,.28)
      const base=old?mix(old.base,depth,.3):depth
      const points=raw.map((p,k)=>{
        const point={...p,z:p.z+base}
        if(!old)return point
        return blend(old.points[k],point,distance(old.points[k],point)>.012 ? .86 : .5)
      })
      points.push(blend(points[0],points[9],.65))
      const hand={points,base,side:old?.side??side,stamp,track:old?.track??++this.serial,
        last:old?.last??-Infinity,ready:old?.ready??false,anchors:old?.anchors??new Map()}
      next.push(hand)
      if(!old)continue
      const dt=(stamp-old.stamp)/1000
      const fingers=s.contact==='auto'?[8,12,16,20,4]:[Number(s.contact??8)]
      let candidate=null
      for(let id=0;id<7;id++){
        const zone=s.zones[id]
        if(!zone.enabled)continue
        for(const joint of fingers){
          const a=relative(old.points[joint],zone,aspect),b=relative(points[joint],zone,aspect)
          const key=id*22+joint
          if(a.height< -Math.max(.006,zone.r*.09))hand.anchors.set(key,stamp)
          const speed=(b.height-a.height)/dt
          if(!hand.ready||stamp-hand.last<s.cooldown||a.height>0||b.height<=0||
            speed<.055+(100-s.sensitivity)*.0028||stamp-(hand.anchors.get(key)??-Infinity)>300)continue
          const t=-a.height/(b.height-a.height)
          const u=mix(a.u,b.u,t),v=mix(a.v,b.v,t)
          const radius=Math.hypot(u,v)
          if(radius>1)continue
          const rank=t+.15*radius
          if(!candidate||rank<candidate.rank)candidate={id,rank,u,v,part:parts[joint],side:hand.side,
            position:blend(old.points[joint],points[joint],t),time:mix(old.stamp,stamp,t),
            strength:clamp(Math.sqrt(speed*.73),.08,1)}
        }
      }
      if(candidate){
        hits.push(candidate)
        hand.last=stamp
        hand.ready=false
        hand.anchors.clear()
        hand.release={id:candidate.id,joint:Number(Object.keys(parts).find(k=>parts[k]===candidate.part))}
      }else if(!hand.ready){
        hand.release=old.release
        const release=hand.release
        if(!release)hand.ready=true
        else{
          const z=s.zones[release.id]
          const now=relative(points[release.joint],z,aspect)
          const prev=relative(old.points[release.joint],z,aspect)
          if(now.height<-.012||(Math.hypot(now.u,now.v)>1.1&&now.height<prev.height-.002))hand.ready=true
        }
      }
    }
    this.tracks=next
    return {hands:next,hits}
  }
}

// Keep inference off the audio/UI thread and discard excess frames instead of queuing them.
export function startHands(video,receive,fail){
  let failed=false,stopped=false,busy=false,ready=false,worker,local
  const close=()=>{
    stopped=true
    clearTimeout(timeout)
    worker?.terminate()
    local?.close()
  }
  const abort=()=>{if(!stopped){failed=true;close();fail()}}
  const timeout=setTimeout(abort,35000)
  async function fallback(){
    if(stopped||local||!worker)return
    worker.terminate();worker=null;busy=false;ready=false
    try{
      const {createModel}=await import('./model.js')
      local=await createModel()
      if(stopped){local.close();return}
      ready=true
      clearTimeout(timeout)
    }catch{abort()}
  }
  try{
    worker=new Worker('/drums/vision-worker.js')
    worker.onerror=e=>{e.preventDefault();fallback()}
    worker.onmessage=({data})=>{
      if(stopped||!worker)return
      if(data.failed){fallback();return}
      if(data.ready){ready=true;clearTimeout(timeout);return}
      busy=false
      receive(data.result,data.stamp,data.epoch)
    }
  }catch{worker={terminate(){}};fallback()}
  async function submit(stamp,epoch){
    if(stopped||busy||!ready||!video.videoWidth)return
    busy=true
    if(local){
      let result
      try{result=local.detectForVideo(video,stamp)}catch{abort();return}
      busy=false
      receive(result,stamp,epoch)
      return
    }
    try{
      const bitmap=await createImageBitmap(video)
      if(stopped||!worker){bitmap.close();return}
      worker.postMessage({bitmap,stamp,epoch},[bitmap])
    }catch{fallback()}
  }
  return {close,submit,get failed(){return failed}}
}
