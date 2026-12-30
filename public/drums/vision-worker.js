// Classic worker supports importScripts for the WASM loader.
import('./model.js').then(m=>m.createModel()).then(model=>{
  self.onmessage=({data:{bitmap,stamp,epoch}})=>{
    try{
      const {landmarks,handedness}=model.detectForVideo(bitmap,stamp)
      self.postMessage({result:{landmarks,handedness},stamp,epoch})
    }catch{self.postMessage({failed:true})}
    finally{bitmap.close()}
  }
  self.postMessage({ready:true})
}).catch(()=>self.postMessage({failed:true}))
