const root='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14'
export async function createModel(){
  const {FilesetResolver, HandLandmarker}=await import(root+'/vision_bundle.mjs')
  const files=await FilesetResolver.forVisionTasks(root+'/wasm')
  return HandLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'},
    runningMode:'VIDEO',numHands:2,
    minHandDetectionConfidence:.58,minHandPresenceConfidence:.55,minTrackingConfidence:.5
  })
}
