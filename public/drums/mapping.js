import {DrumScene} from './scene.js'
import {region} from './hands.js'
import {pads} from './kit.js'

const $=s=>document.querySelector(s)
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
export function mapping({tracker,settings,hit,notify,save}){
  let editing=false,zone=4,drag,failed=false,reading=null,lastHandAt=0,missTimer,readTimer
  const app={settings,selected:()=>editing?zone:-1}
  const kit=new DrumScene($('#kitCanvas'),app)
  const map=new DrumScene($('#overlay'),app)
  const state=$('#trackingState')
  const persist=()=>save('tracking',settings)

  function plot(u,v){
    const c=$('#pin').getContext('2d')
    c.clearRect(0,0,140,140)
    c.lineWidth=2
    for(const r of [20,48,61]){
      c.strokeStyle=r===61?'#9aa4a9':'#40494c'
      c.beginPath();c.arc(70,70,r,0,Math.PI*2);c.stroke()
    }
    c.strokeStyle='#485255'
    c.beginPath();c.moveTo(9,70);c.lineTo(131,70);c.moveTo(70,9);c.lineTo(70,131);c.stroke()
    if(Number.isFinite(u)){
      c.fillStyle='#a3ff56';c.beginPath();c.arc(70+u*60,70+v*60,9,0,Math.PI*2);c.fill()
    }
  }
  plot()
  function pulse(id,velocity,source,contact){
    kit.strike(id,contact);map.strike(id,contact)
    const {u,v,side,part}=contact||{}
    $('#lastDrum').textContent=pads[id][0]+' · '+velocity
    const label=side?side+' '+part.toLowerCase():source==='camera'?'Motion':source==='key'?'Keyboard':source==='midi'?'MIDI':source==='playback'?'Playback':'Pad'
    $('#position').textContent=label+(Number.isFinite(u)?' · '+region(u,v):'')
    plot(u,v)
  }
  const play=(scene,event)=>{
    const point=scene.pick(event)
    if(!point)return
    event.preventDefault()
    hit(point.id,event.pointerType==='pen'?event.pressure*127:event.shiftKey?62:108,'touch',point)
  }
  kit.canvas.onpointerdown=e=>play(kit,e)
  pads.forEach(([name,key],i)=>{
    const button=document.createElement('button')
    button.textContent=name+' ('+key+')'
    button.onclick=()=>hit(i)
    $('#accessiblePads').append(button)
  })
  function fit(){
    const v=tracker.video
    if(!v.videoWidth)return
    const room=$('#room'),scale=Math.min(room.clientWidth/v.videoWidth,room.clientHeight/v.videoHeight)
    $('#frame').style.width=v.videoWidth*scale+'px'
    $('#frame').style.height=v.videoHeight*scale+'px'
    map.refresh()
  }
  new ResizeObserver(fit).observe($('#room'))
  tracker.video.onresize=fit
  function orbit(enable){
    map.angle=enable?Math.PI*.38:0
    $('#orbit').textContent=enable?'Camera view':'Side view'
    $('#orbit').setAttribute('aria-pressed',enable)
    $('#frame').classList.toggle('rotated',enable)
    map.refresh()
  }
  $('#orbit').onclick=()=>orbit(!map.angle)
  function showMap(want){
    $('#instrument').hidden=want;$('#surface').hidden=!want
    $('#kitview').classList.toggle('active',!want)
    $('#camview').classList.toggle('active',want)
    $('#mapbar').hidden=!want||!tracker.stream
    $('#adjust').hidden=!want||!tracker.stream||!editing
    $('#keybar').hidden=want
    $('#empty').hidden=!!tracker.stream;$('#frame').hidden=!tracker.stream
    if(!tracker.stream){
      clearTimeout(missTimer);map.hands=[];state.textContent=''
      failed=false;lastHandAt=0;cancelMark();orbit(false)
    }
    fit();kit.refresh();map.refresh()
  }
  $('#kitview').onclick=()=>{if(tracker.training)edit(true);cancelMark();showMap(false)}
  $('#camview').onclick=()=>showMap(true)
  function select(id){
    zone=id
    const z=settings.zones[id]
    $('#zoneName').value=id
    $('#size').value=z.r*1000
    $('#tilt').value=(z.tilt??.63)*100
    $('#depth').value=(z.depth??0)*100
    $('#mark').hidden=$('#depthLabel').hidden=!settings.hands||zone>=7
    map.refresh()
  }
  $('#zoneName').onchange=e=>{cancelMark();select(+e.target.value)}
  function move(x,y){
    const z=settings.zones[zone]
    const edge=Math.min(.49,z.r*(z.tilt??.63)/map.aspect)
    z.x=clamp(x,z.r,1-z.r);z.y=clamp(y,edge,1-edge)
    map.refresh()
  }
  for(const [name,key,scale] of [['size','r',1000],['tilt','tilt',100],['depth','depth',100]]){
    $('#'+name).oninput=e=>{
      const z=settings.zones[zone]
      z[key]=+e.target.value/scale;move(z.x,z.y);persist()
    }
  }
  map.canvas.onpointerdown=e=>{
    if(reading||tracker.training)return
    if(!editing){play(map,e);return}
    const picked=map.pick(e)
    if(picked)select(picked.id)
    const z=settings.zones[zone]
    if(map.angle)return
    if(!picked){
      const rect=map.canvas.getBoundingClientRect()
      move((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)
    }
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:z.x,top:z.y}
    map.canvas.setPointerCapture(e.pointerId)
  }
  map.canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.id||!editing)return
    move(drag.left+(e.clientX-drag.x)/map.w,drag.top+(e.clientY-drag.y)/map.h)
  }
  map.canvas.onlostpointercapture=()=>{drag=null;persist()}
  function lock(value){
    for(const el of document.querySelectorAll('#adjust input,#zoneName'))el.disabled=value
    $('#learn').disabled=!!reading
    $('#mark').disabled=!!tracker.training
  }
  function cancelMark(){
    clearTimeout(readTimer);reading=null
    $('#mark').textContent='Set surface';lock(!!tracker.training)
    $('#training').hidden=!tracker.training
  }
  $('#mark').onclick=()=>{
    if(reading){cancelMark();return}
    orbit(false)
    reading={after:performance.now()+1800,points:[]}
    $('#training').hidden=false
    $('#training').textContent='Hold one '+(settings.contact==='21'?'palm':'index fingertip')+' still at the center of '+pads[zone][0]+'.'
    $('#mark').textContent='Cancel';lock(true)
    readTimer=setTimeout(()=>{cancelMark();notify('Show one steady hand at the drum center, then try again.')},8500)
  }
  function capture(hands){
    if(!reading||performance.now()<reading.after)return
    if(hands.length!==1){reading.points=[];return}
    const p=hands[0].points[settings.contact==='21'?21:8]
    const data=reading.points
    if(data.length&&Math.hypot(p.x-data[0].x,p.y-data[0].y,p.z-data[0].z)>.034)data.length=0
    data.push(p)
    if(data.length<7)return
    const value=key=>median(data.map(p=>p[key]))
    const z=settings.zones[zone]
    z.depth=clamp(value('z'),-.38,.46)
    z.x=clamp(value('x'),0,1)
    z.y=clamp(value('y')/map.aspect,0,1)
    persist();select(zone);cancelMark()
    notify(pads[zone][0]+' surface saved. Lift your hand to play.')
  }
  tracker.tipPositions=points=>{
    map.tips=points
    map.refresh()
  }
  tracker.onHands=(hands,stamp,error=false)=>{
    clearTimeout(missTimer)
    failed=error
    lastHandAt=performance.now()
    map.hands=hands;map.refresh()
    if(error){
      cancelMark();update()
      state.textContent='Hand model unavailable. Switch to Motion in Settings.'
      return
    }
    state.textContent=hands.length?hands.map(h=>h.side).join(' + ')+' · '+(settings.contact==='21'?'Palm':settings.contact==='auto'?'Fingertips':'Index'):'Show your hands'
    capture(hands)
    missTimer=setTimeout(()=>{
      map.hands=[];map.refresh()
      if(tracker.stream&&settings.hands)state.textContent='Waiting for video'
    },650)
  }
  function update(){
    const {stream,armed,stats}=tracker
    $('#status').classList.toggle('on',armed)
    $('#status').textContent=stream?(failed?'Error':armed?'Live':'Paused'):'Off'
    const mode=settings.hands?'Hands':settings.tips?'Stick tips':'Motion'
    $('#cameraInfo').textContent=stream?mode+(settings.mic?' + mic':'')+' · '+stats.fps+' fps · '+stats.accepted+' hits · '+stats.rejected+' unconfirmed':'Track your hands in 3D and map drums to your desk or cushions.'
    $('#setup').lastChild.textContent=stream?'Camera settings':'Connect camera'
    $('#arm').disabled=failed
    $('#arm').textContent=armed?'Pause':'Play'
    $('#mark').disabled=!!tracker.training||failed
    $('#learn').disabled=!!reading||failed
  }
  function edit(value){
    editing=value;tracker.armed=false;tracker.reset();cancelMark()
    failed=tracker.vision?.failed??false
    if(!settings.zones[zone].enabled)zone=settings.zones.findIndex(z=>z.enabled)
    $('#zoneName').replaceChildren(...pads.flatMap(([name],i)=>settings.zones[i].enabled?[new Option(name,i)]:[]))
    $('#adjust').hidden=!value||$('#surface').hidden
    $('#learn').hidden=!value||!settings.mic
    $('#learn').textContent='Calibrate'
    $('#edit').textContent=value?'Done':'Edit map'
    if(!settings.hands){map.hands=[];state.textContent=settings.tips?'Stick tips':'Motion'}
    else if(!lastHandAt)state.textContent='Loading hand model…'
    select(zone);update()
  }
  $('#edit').onclick=()=>edit(!editing)
  $('#arm').onclick=()=>{
    const enable=!tracker.armed
    tracker.engine.start();edit(false);tracker.armed=enable;update()
    if(enable)notify('Lift your hands above the pads, then strike down.')
  }
  $('#edit').insertAdjacentHTML('afterend','<button id="learn" hidden>Calibrate</button>')
  $('#surface').insertAdjacentHTML('beforeend','<div id="training" hidden role="status"></div>')
  $('#learn').onclick=()=>{
    if(tracker.training){edit(true);return}
    tracker.learn(zone,result=>{
      if(typeof result==='number'){
        $('#training').textContent=result+' / 5 · Keep tapping '+pads[zone][0]+' once a second'
      }else{persist();edit(true);notify(result)}
    })
    $('#learn').textContent='Cancel'
    $('#training').hidden=false;lock(true)
    $('#training').textContent='Hold still for a second, then tap '+pads[zone][0]+' five times, one second apart.'
  }
  return {edit,showMap,update,pulse,opening(){
    cancelMark();lastHandAt=0;failed=false;map.hands=[];map.tips=[];orbit(false)
  },refresh:kit.refresh}
}
