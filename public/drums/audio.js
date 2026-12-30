import {pads} from './kit.js'

// Precompute individual drum voices. The audio thread only needs to play buffers.
function voice(ctx,id,kit,variant){
 const cym=pads[id][7]==='cym', kick=id>6,hat=id===3
 const decay=[1,.77,1.38,.54][kit]
 const length=(kick ? .62 : hat ? .17 : cym ? 1.85 : .63)*decay
 const rate=ctx.sampleRate,buf=ctx.createBuffer(1,Math.ceil(length*rate),rate)
 const a=buf.getChannelData(0)
 const f=[350,158,300,620,190,94,480,52,52][id]*[1,.9,.8,1.1][kit]*(1+.009*variant)
 let last=0,mid=0
 for(let j=0;j<a.length;j++){
   const t=j/rate,d=t/decay
   const n=Math.random()*2-1, high=(n-last)*.5
   last=n;mid+=(n-mid)*.38
   const p=2*Math.PI*f*(t+(kick ? .054:.009)*(1-Math.exp(-t*65)))
   let v
   if(cym){
     const metal=Math.sin(p*7.83)*Math.sin(p*2.52)+Math.sin(p*10.12)*Math.sin(p*5.75)
     v=(.55*high+.18*n+.1*metal)*Math.exp(-d*(hat?34:3))
     if(id===6)v+=.28*Math.sin(2*Math.PI*2441*t)*Math.exp(-d*6)
   }else{
     const snap=id===4
     v=(.77*Math.sin(p)+.2*Math.sin(p*1.53)*Math.exp(-d*23))*Math.exp(-d*(snap?26:kick?9:10))
     v+=(snap ? .7*(n-mid*.7)*Math.exp(-d*11):.15*high*Math.exp(-d*60))
     v+=.28*n*Math.exp(-d*(kit===1?160:300))
   }
   a[j]=Math.tanh(v*(kit===1?1.9:1.25))*Math.min(1,j/12,(a.length-j)/180)
 }
 return buf
}
export class Engine{
 constructor(mix){
  this.mix=mix
  this.custom=new Map()
  this.voices=new Set()
  this.kit=0;this.volume=.72;this.monitor=true;this.channel=9
  this.serial=Array(9).fill(0)
 }
 start(){
  if(!this.ctx){
    const c=this.ctx=new AudioContext({latencyHint:'interactive'})
    this.master=c.createGain()
    this.master.gain.value=this.volume
    const limiter=c.createDynamicsCompressor()
    limiter.threshold.value=-8;limiter.ratio.value=10;limiter.attack.value=.002
    this.master.connect(limiter).connect(c.destination)
    this.load(this.kit)
  }
  if(this.ctx.state==='suspended')this.ctx.resume()
  return this.ctx
 }
 load(kit){
  this.kit=kit
  if(this.ctx)this.samples=pads.map((_,i)=>[0,1].map(n=>voice(this.ctx,i,kit,n)))
 }
 setLevel(v){
  this.volume=v
  if(this.master)this.master.gain.setTargetAtTime(v,this.ctx.currentTime,.01)
 }
 strike(id,velocity,source){
  const c=this.start(), m=this.mix[id]
  if(m.mute || (!m.solo&&this.mix.some(x=>x.solo)))return
  if(source!=='midi'&&this.output?.state==='connected'){
    try{
      this.output.send([0x90|this.channel,m.note,velocity])
      this.output.send([0x80|this.channel,m.note,0],performance.now()+42)
    }catch{this.output=null}
  }
  if(!this.monitor)return
  const player=c.createBufferSource(),gain=c.createGain(),pan=c.createStereoPanner()
  player.buffer=this.custom.get(id)?.buffer||this.samples[id][this.serial[id]++%2]
  gain.gain.value=m.level*(velocity/127)**1.45
  pan.pan.value=m.pan
  player.connect(gain).connect(pan).connect(this.master)
  this.voices.add(player)
  player.onended=()=>this.voices.delete(player)
  player.start()
 }
 silence(){
   for(const s of this.voices)s.stop()
   if(this.output?.state==='connected'){
    this.output.clear()
    this.output.send([0xb0|this.channel,123,0])
   }
 }
 tick(strong,time){
  const c=this.ctx,o=c.createOscillator(),g=c.createGain()
  o.frequency.value=strong?1450:980
  g.gain.setValueAtTime(.26,time)
  g.gain.exponentialRampToValueAtTime(.0001,time+.05)
  o.connect(g).connect(this.master);o.start(time);o.stop(time+.055)
 }
}

// Single-track Standard MIDI File with absolute event times converted to deltas.
export function midiFile(take){
 const bytes=(n,len)=>Array.from({length:len},(_,i)=>n>>>((len-i-1)*8)&255)
 const variable=n=>{
   const r=[n&127]
   while((n>>>=7))r.unshift(128|(n&127))
   return r
 }
 const track=[0,255,81,3,...bytes(Math.round(60000000/take.bpm),3)]
 const events=[],ticks=ms=>Math.round(ms*take.bpm*480/60000)
 for(const [ms,id,v,note] of take.hits){
  const t=ticks(ms),ch=take.channel??9
  events.push([t,0x90|ch,note,v],[t+12,0x80|ch,note,0])
 }
 let prev=0
 for(const [t,...data] of events.sort((a,b)=>a[0]-b[0])){
   track.push(...variable(t-prev),...data);prev=t
 }
 track.push(...variable(Math.max(0,ticks(take.length)-prev)),255,47,0)
 return new Blob([new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,...bytes(track.length,4)]),new Uint8Array(track)],{type:'audio/midi'})
}
