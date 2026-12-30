// Microphone audio is measured only, never routed into the monitor mix.
class Impact extends AudioWorkletProcessor {
 constructor(){
   super()
   this.floor=.0003;this.last=0;this.fast=0;this.prev=0
   this.port.onmessage=e=>{this.threshold=e.data}
 }
 process(inputs){
   const a=inputs[0]?.[0]
   if(!a)return true
   let energy=0
   for(const value of a){
     const x=value-this.prev*.92;this.prev=value
     energy+=x*x
   }
   const rms=Math.sqrt(energy/a.length)
   const limit=Math.max(.0007,this.floor*(this.threshold||3),this.fast*1.55)
   if(currentTime-this.last>.029 && rms>limit){
      this.port.postMessage([currentTime,Math.min(1,Math.sqrt(rms)*3)])
      this.last=currentTime
   }
   this.fast+=.27*(rms-this.fast)
   this.floor+=.025*(Math.min(rms,this.floor*5)-this.floor)
   return true
 }
}
registerProcessor('impact',Impact)
