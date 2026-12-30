import {mapping} from './mapping.js'
import {pads,icon} from './kit.js'
import {Engine,midiFile} from './audio.js'
import {Tracker,defaultZones} from './tracker.js'

const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('drums.'+key))??fallback}catch{return fallback}}
function save(key,data){
 try{localStorage.setItem('drums.'+key,JSON.stringify(data))}
 catch{notify('Storage is full. Export your take before leaving.')}
}
let toast
function notify(message){
 const el=$('#modal').open?$('#message'):$('#notice')
 el.textContent=message;clearTimeout(toast)
 toast=setTimeout(()=>el.textContent='',4300)
}
function modal(title,html){
 $('#content').innerHTML='<h1>'+title+'</h1>'+html+'<p role="status" id="message"></p>'
 $('#notice').textContent=''
 if(!$('#modal').open)$('#modal').showModal()
}
const close=()=>$('#modal').close()
const defaults=()=>pads.map(p=>({note:p[2],level:.82,pan:0,mute:false,solo:false}))
const engine=new Engine(read('mix',defaults()))
engine.kit=read('kit',0)
$('#kit').selectedIndex=engine.kit
const settings=read('tracking',{mic:false,hands:true,tips:false,cam:'',input:'',threshold:3,sensitivity:64,curve:1,cooldown:65,window:65,offset:0,zones:defaultZones()})
if(settings.hands===undefined){
 settings.hands=!settings.tips
 if(settings.hands)settings.mic=false
}
settings.contact??='8'
const tracker=new Tracker($('video'),engine,settings,hit,updateCamera,msg=>{showMap(false);updateCamera();notify(msg)})
all('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i))
const view=mapping({tracker,settings,hit,notify,save})
const {edit,showMap}=view
function updateCamera(){view.update()}
$('#meters').innerHTML=pads.map(([name,,,c])=>'<div class="meter" style="--color:'+c+'"><i></i>'+name+'<div><b></b></div><span>0</span></div>').join('')
const meters=all('.meter')
let count=0,sum=0,peak=0,history=[]
let takes=read('takes',[]),selected=takes[0],recording=null,playback=null,loop=false,metro=null
const bpm=()=>clamp(Number($('#bpm').value)||120,30,300)
const clock=t=>String(Math.floor(t/60000)).padStart(2,'0')+':'+String(Math.floor(t/1000)%60).padStart(2,'0')+'.'+String(Math.floor(t/10)%100).padStart(2,'0')
function hit(id,velocity=105,source='touch',contact){
 const v=clamp(Math.round(velocity),1,127),now=performance.now()
 engine.strike(id,v,source)
 if(recording&&source!=='playback')recording.hits.push([Math.round(now-recording.start),id,v,engine.mix[id].note])
 sum+=v;peak=Math.max(v,peak)
 $('#count').textContent=++count;$('#avg').textContent=Math.round(sum/count);$('#peak').textContent=peak
 history.push([now,v,pads[id][3]])
 view.pulse(id,v,source,contact)
 const meter=meters[id]
 meter.classList.add('live')
 clearTimeout(meter.fade)
 meter.fade=setTimeout(()=>meter.classList.remove('live'),240)
 meter.querySelector('b').style.width=v*100/127+'%'
 meter.querySelector('span').textContent=v
}
$('#reset').onclick=()=>{
 sum=count=peak=0;history=[]
 for(const el of all('.stats strong,.meter span'))el.textContent=0
 all('.meter b').forEach(e=>e.style.width='0')
}
window.addEventListener('keydown',e=>{
 if($('#modal').open||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.matches('input,select,textarea'))return
 if(e.key==='Escape')$('#stage').classList.remove('focus')
 const i=pads.findIndex(p=>'Key'+p[1]===e.code)
 if(i>=0){e.preventDefault();hit(i,e.shiftKey?55:111,'key')}
})
all('[data-tab]').forEach(b=>b.onclick=()=>{
 const tab=b.dataset.tab
 all('main>section').forEach(el=>el.hidden=el.id!==tab)
 all('nav button').forEach(el=>el.classList.toggle('active',el.dataset.tab===tab))
 if(tab!=='studio' && (tracker.armed||tracker.training))edit(false)
 if(tab==='mixer')mixer()
 if(tab==='takes')library()
})
$('#labels').onclick=e=>{
 e.currentTarget.setAttribute('aria-pressed',!$('#instrument').classList.toggle('nokeys'))
 view.refresh()
}
$('#expand').onclick=()=>$('#stage').classList.toggle('focus')
$('#kit').onchange=e=>{engine.load(e.target.selectedIndex);save('kit',engine.kit);engine.start()}
let muted=false
function level(){
 const v=muted?0:+$('#master').value
 $('#level').textContent=v+'%';engine.setLevel(v/100)
 $('#mute').innerHTML=icon(v?'volume':'muted')
}
$('#mute').onclick=()=>{muted=!muted;level()}
$('#master').oninput=()=>{muted=false;level()}
$('#bpm').onchange=()=>$('#bpm').value=bpm()
$('#click').onclick=()=>{
 if(metro){clearInterval(metro);metro=null;$('#click').setAttribute('aria-pressed',false);return}
 const c=engine.start()
 let next=c.currentTime,beat=0
 metro=setInterval(()=>{
   if(next<c.currentTime-.1)next=c.currentTime
   while(next<c.currentTime+.08){
    engine.tick(beat++%4===0,next)
    setTimeout(()=>{if(metro)$('#click').classList.add('beat');setTimeout(()=>$('#click').classList.remove('beat'),85)},(next-c.currentTime)*1000)
    next+=60/bpm()
   }
 },20)
 $('#click').setAttribute('aria-pressed',true)
}
function mixer(){
 const list=$('#channels');list.replaceChildren()
 engine.mix.forEach((m,id)=>{
  const row=document.createElement('div')
  row.className='channel';row.style.setProperty('--color',pads[id][3])
  row.innerHTML='<button class="audition">'+pads[id][0]+'</button><label>Volume<input type="range" min="0" max="1.5" step=".01" value="'+m.level+'"></label><label>Pan<input type="range" min="-1" max="1" step=".01" value="'+m.pan+'"></label><label>Note<input type="number" min="0" max="127" value="'+m.note+'"></label><button>Mute</button><button>Solo</button><button class="load">Load sample</button><input hidden type="file" accept="audio/*"><button title="Restore drum sound">Clear</button>'
  const [play,mute,solo,load,clear]=row.querySelectorAll('button')
  const [vol,pan,note,file]=row.querySelectorAll('input')
  play.onclick=()=>hit(id)
  vol.oninput=()=>{m.level=+vol.value;save('mix',engine.mix)}
  pan.oninput=()=>{m.pan=+pan.value;save('mix',engine.mix)}
  note.onchange=()=>{note.value=m.note=clamp(Math.round(+note.value),0,127);save('mix',engine.mix)}
  for(const [button,k] of [[mute,'mute'],[solo,'solo']]){
   button.setAttribute('aria-pressed',m[k])
   button.onclick=()=>{m[k]=!m[k];button.setAttribute('aria-pressed',m[k]);save('mix',engine.mix)}
  }
  if(engine.custom.has(id))load.textContent=engine.custom.get(id).name
  load.onclick=()=>file.click()
  clear.onclick=()=>{engine.custom.delete(id);mixer()}
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return
    try{
      if(f.size>10000000)throw Error()
      const buffer=await engine.start().decodeAudioData(await f.arrayBuffer())
      if(buffer.duration>10)throw Error()
      engine.custom.set(id,{buffer,name:f.name});load.textContent=f.name;hit(id)
    }catch{notify('Choose a supported drum sample up to 10 seconds and 10 MB.')}
  }
  list.append(row)
 })
}
$('#resetmix').onclick=()=>{engine.mix=defaults();save('mix',engine.mix);mixer()}
function stop(){
 clearInterval(playback?.timer);playback=null
 if(recording){
   const {hits,start,bpm,channel}=recording
   if(hits.length){
    selected={hits,length:Math.max(100,Math.round(performance.now()-start)),name:'Take '+new Date().toLocaleTimeString(),bpm,channel}
    takes.unshift(selected);save('takes',takes);notify('Take saved · '+hits.length+' hits')
   }else notify('Empty take discarded')
   recording=null
 }
 $('#record').classList.remove('on');$('#bpm').disabled=false
 $('#state').textContent='Ready'
 $('#time').textContent='00:00.00'
 if(!$('#takes').hidden)library()
}
$('#record').onclick=()=>{
 if(recording){stop();return}
 engine.start();stop();recording={start:performance.now(),hits:[],bpm:bpm(),channel:engine.channel}
 $('#bpm').disabled=true;$('#record').classList.add('on');$('#state').textContent='Recording'
}
function panic(){
 stop()
 if(tracker.armed||tracker.training)edit(false)
 if(metro)$('#click').click()
 engine.silence()
}
$('#stop').onclick=panic
function play(take){
 if(!take){notify('Record a take first using the red button.');return}
 stop();engine.start();selected=take
 $('#bpm').value=take.bpm;$('#state').textContent='Playing'
 let pos=0
 playback={start:performance.now()}
 playback.timer=setInterval(()=>{
   const elapsed=performance.now()-playback.start
   if(elapsed>take.length+250){stop();return}
   while(pos<take.hits.length && take.hits[pos][0]<=elapsed){
     const [,id,v]=take.hits[pos++];hit(id,v,'playback')
   }
   if(elapsed>=take.length){
     if(loop){playback.start+=take.length;pos=0}
     else stop()
   }
 },4)
 if(!$('#takes').hidden)library()
}
$('#play').onclick=()=>{if(recording)stop();play(selected)}
$('#loop').onclick=e=>{loop=!loop;e.currentTarget.setAttribute('aria-pressed',loop)}
function library(){
 const list=$('#library');list.replaceChildren()
 if(!takes.length)list.textContent='Press Record and play the kit to save your first take.'
 takes.forEach(t=>{
  const row=document.createElement('div')
  row.className='take'+(t===selected?' chosen':'')
  row.innerHTML='<input type="text" aria-label="Take name" maxlength="60"><span>'+clock(t.length)+' · '+t.hits.length+' hits · '+t.bpm+' BPM</span><button class="push">Play</button><button>Export MIDI</button><button>Delete</button>'
  const input=row.querySelector('input'),[listen,download,del]=row.querySelectorAll('button')
  input.value=t.name;input.onchange=()=>{input.value=t.name=input.value.trim()||t.name;save('takes',takes)}
  listen.onclick=()=>play(t)
  download.onclick=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(midiFile(t));a.download=t.name+'.mid';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }
  del.onclick=()=>{
    if(!confirm('Delete this local take?'))return
    if(selected===t&&playback)stop()
    takes=takes.filter(x=>x!==t);if(selected===t)selected=takes[0]
    save('takes',takes);library()
  }
  list.append(row)
 })
}
const wave=$('#wave').getContext('2d')
setInterval(()=>{
 const now=performance.now(),session=recording||playback
 if(session)$('#time').textContent=clock(now-session.start)
 history=history.filter(h=>now-h[0]<4000)
 wave.clearRect(0,0,800,72)
 wave.fillStyle='#41474b'
 for(let x=0;x<800;x+=7)wave.fillRect(x,34,3,4)
 for(const [t,v,c] of history){
   wave.fillStyle=c;wave.fillRect(795-(now-t)/5,36-v*.26,5,v*.52)
 }
},33)

// MIDI and audio have independent destinations. Never echo incoming MIDI.
let midi=null,portIn=null
function options(select,items,label,value){
 select.replaceChildren(new Option(label,''))
 for(const [id,name] of items)select.add(new Option(name,id))
 if([...select.options].some(o=>o.value===value))select.value=value
}
function midiPanel(){
 if(!$('#ports'))return
 $('#ports').hidden=!midi
 $('#connect').hidden=!!midi
 if(!midi)return
 if(portIn?.state==='disconnected'){portIn.onmidimessage=null;portIn=null}
 if(engine.output?.state==='disconnected')engine.output=null
 for(const [id,ports,active] of [['#in',midi.inputs,portIn],['#out',midi.outputs,engine.output]]){
   options($(id),[...ports.values()].filter(p=>p.state==='connected').map(p=>[p.id,p.name]),'Off',active?.id)
 }
 $('#channel').value=engine.channel+1
 $('#in').onchange=e=>{
   if(portIn)portIn.onmidimessage=null
   portIn=midi.inputs.get(e.target.value)
   if(portIn)portIn.onmidimessage=({data:[status,n,v]})=>{
     if((status&240)!==144||!v)return
     const id=engine.mix.findIndex(x=>x.note===n)
     if(id>=0)hit(id,v,'midi')
   }
   portStatus()
 }
 $('#out').onchange=e=>{engine.silence();engine.output=midi.outputs.get(e.target.value);portStatus()}
 $('#channel').onchange=e=>{engine.silence();e.target.value=clamp(Math.round(+e.target.value),1,16);engine.channel=+e.target.value-1}
 portStatus()
}
function portStatus(){
 $('.dot').classList.toggle('on',portIn?.state==='connected'||engine.output?.state==='connected')
}
$('#devices').onclick=()=>{
 const c=engine.start()
 modal('MIDI & Audio',`
 <h2>Audio output</h2><p>For a PA, connect your interface’s line outputs to the mixer. Start with the mixer level down.</p>
 <label>Local drum sound<input id="monitor" type="checkbox"></label>
 <label>Output<select id="output"><option>System default</option></select></label>
 <div class="line"><button id="choose">Choose device</button><button id="soundcheck">Test snare</button></div>
 <p id="route"></p>
 <h2>MIDI routing</h2><p>Connect a controller or send notes to a drum module or virtual MIDI port. Incoming notes play locally on any channel.</p>
 <button id="connect">Enable MIDI</button>
 <div id="ports" hidden><label>Input<select id="in"></select></label><label>Output<select id="out"></select></label>
 <label>Output channel<input id="channel" type="number" min="1" max="16"></label>
 <small>Channel 10 is the percussion default. Edit note numbers in Mixer.</small></div>
 <div class="line"><button id="panic">All notes off</button><button id="done" class="push">Done</button></div>`)
 $('#done').onclick=close
 $('#monitor').checked=engine.monitor
 $('#monitor').onchange=e=>engine.monitor=e.target.checked
 $('#soundcheck').onclick=()=>hit(4,78)
 $('#panic').onclick=panic
 $('#choose').hidden=!navigator.mediaDevices?.selectAudioOutput||!c.setSinkId
 const refresh=async()=>{
   if(!c.setSinkId||!navigator.mediaDevices){
     $('#output').disabled=true;$('#route').textContent='Select your audio interface in system sound settings.';return
   }
   const devices=await navigator.mediaDevices.enumerateDevices()
   if(!$('#output'))return
   options($('#output'),devices.filter(d=>d.kind==='audiooutput'&&d.deviceId&&d.deviceId!=='default').map((d,i)=>[d.deviceId,d.label||'Device '+(i+1)]),'System default',c.sinkId)
   $('#route').textContent='If your interface is missing, set it as the system default.'
 }
 const switchTo=async id=>{
   try{await c.setSinkId(id);await refresh()}catch{notify('Cannot switch audio. Check output permissions.');refresh()}
 }
 $('#choose').onclick=async()=>{try{await switchTo((await navigator.mediaDevices.selectAudioOutput()).deviceId)}catch{notify('Output selection cancelled or unavailable.')}}
 $('#output').onchange=e=>switchTo(e.target.value)
 refresh().catch(()=>notify('Use the system default output.'))
 if(!navigator.requestMIDIAccess){$('#connect').disabled=true;$('#connect').textContent='MIDI unavailable · try desktop Chrome'}
 $('#connect').onclick=async()=>{
  try{
    midi=await navigator.requestMIDIAccess()
    midi.onstatechange=()=>{portStatus();midiPanel()}
    midiPanel()
    if(!midi.outputs.size&&!midi.inputs.size)notify('No MIDI ports found. Connect a device or start a virtual port.')
  }catch{notify('MIDI permission denied or unavailable. Use HTTPS and check site settings.')}
 }
 midiPanel()
}
function setup(){
 if(tracker.stream)edit(false)
 modal('Surface tracking',`
 <p>Mount your camera above and slightly in front of the kit. Include both feet. Use headphones while setting up. Camera and mic processing stays on this device.</p>
 <label>Camera<select id="cams"></select></label>
 <label>Tracking<select id="mode"><option>3D hands</option><option>Green + pink tips</option><option>Motion</option></select></label>
 <label id="jointRow">Strike with<select id="joint"><option value="8">Index finger</option><option value="auto">Any fingertip</option><option value="21">Palm</option></select></label>
 <p id="tipHelp"></p>
 <label>Confirm with microphone<input id="mic" type="checkbox"></label>
 <div id="micsettings"><label>Microphone<select id="inputs"></select></label></div>
 <details><summary>Sensitivity & timing</summary><div id="ranges"></div></details>
 <details><summary>Individual zones & dynamics</summary><p>Disable unused zones and adjust how strongly each responds.</p><div id="zones"></div><button id="clearzones">Reset positions and gains</button></details>
 <p>Drag each drum into position. In hand mode, use Set surface to teach its depth. Press Play to start.</p>
 <button class="primary" id="open">Open camera & map</button><div class="line"><button id="disconnect">Turn off camera</button><button id="cancel" class="push">Cancel</button></div>`)
 const s=structuredClone(settings)
 $('#disconnect').hidden=!tracker.stream
 $('#disconnect').onclick=()=>{tracker.close();showMap(false);updateCamera();close()}
 $('#cancel').onclick=close
 $('#joint').value=s.contact
 $('#joint').onchange=e=>s.contact=e.target.value
 $('#mode').selectedIndex=s.hands?0:s.tips?1:2
 $('#mode').onchange=()=>{
   s.hands=$('#mode').selectedIndex===0
   s.tips=$('#mode').selectedIndex===1
   $('#jointRow').hidden=!s.hands
   $('#tipHelp').textContent=s.hands?'The hand model downloads on first use. Leave the mic off for air drumming. For physical taps, turn it on to filter near misses.':s.tips?'Wrap one tip in bright green and one in pink tape. Keep other bright green and pink objects out of frame. Strike downward in the image. Feet still use motion.':'Detects changes inside each zone. Keep zones small and separated to reduce accidental hits.'
 }
 $('#mode').onchange()
 function fillDevices(devices=[]){
   if(!$('#cams'))return
   for(const [name,kind,id] of [['#cams','videoinput','cam'],['#inputs','audioinput','input']]){
    options($(name),devices.filter(d=>d.kind===kind&&d.deviceId).map((d,i)=>[d.deviceId,d.label||'Device '+(i+1)]),'Default',s[id])
   }
 }
 fillDevices();navigator.mediaDevices?.enumerateDevices().then(fillDevices).catch(()=>{})
 function range(parent,name,obj,key,min,max,step,unit=''){
   const row=document.createElement('label')
   row.innerHTML='<span>'+name+'</span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+obj[key]+'"><output>'+obj[key]+unit+'</output>'
   row.querySelector('input').oninput=e=>{obj[key]=+e.target.value;row.querySelector('output').textContent=obj[key]+unit}
   $(parent).append(row)
   return row
 }
 range('#ranges','Motion sensitivity',s,'sensitivity',1,100,1)
 range('#ranges','Retrigger delay',s,'cooldown',20,240,5,' ms')
 range('#ranges','Velocity curve',s,'curve',.4,2,.1)
 range('#micsettings','Impact threshold',s,'threshold',1.5,10,.5,'×')
 range('#micsettings','Match window',s,'window',20,130,5,' ms')
 range('#micsettings','Mic offset',s,'offset',-100,100,5,' ms')
 $('#mic').checked=s.mic
 $('#mic').onchange=()=>{$('#micsettings').hidden=!$('#mic').checked}
 $('#mic').onchange()
 function zoneSettings(){
  $('#zones').replaceChildren()
  s.zones.forEach((z,i)=>{
   const row=range('#zones',pads[i][0],z,'gain',.25,2.5,.05,'×')
   const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=z.enabled
   toggle.onchange=()=>z.enabled=toggle.checked;row.prepend(toggle)
  })
 }
 zoneSettings()
 $('#clearzones').onclick=()=>{s.zones=defaultZones();zoneSettings()}
 $('#open').onclick=async e=>{
   if(!navigator.mediaDevices?.getUserMedia){notify('Camera access needs HTTPS or localhost in a supported browser.');return}
   s.mic=$('#mic').checked;s.cam=$('#cams').value;s.input=$('#inputs').value
   if(s.zones.every(z=>!z.enabled)){notify('Enable at least one zone.');return}
   const button=e.currentTarget;button.disabled=true;button.textContent='Waiting for devices…'
   const prev=structuredClone(settings)
   Object.assign(settings,s)
   try{
    view.opening()
    await tracker.open()
    if(!$('#modal').open||!button.isConnected||document.hidden){tracker.close();updateCamera();showMap(false);return}
    save('tracking',settings);close();showMap(true);edit(true)
   }catch(error){
    Object.assign(settings,prev);tracker.close();updateCamera();showMap(false)
    button.disabled=false;button.textContent='Retry camera'
    notify('Input unavailable ('+error.name+'). Check permissions, try default devices or turn off mic confirmation.')
   }
 }
}
all('.setup,#tune').forEach(el=>el.onclick=setup)
$('#help').onclick=()=>modal('Playing guide',`
 <h2>Play immediately</h2><p>Tap a drum or use the keys shown on it. Hold Shift for softer hits. Z and X play independent kicks. Press the red circle to record and stop to save a take.</p>
 <h2>Play with your hands</h2><p>Connect the camera and choose 3D hands. Select a drum and press Set surface. Hold one index finger or palm still at the intended center until it saves. Use Side view to inspect depth. Press Play, lift your hand and strike down through the head. The white skeleton follows each hand. Green marks the active joints and the last strike.</p>
 <p>Depth is estimated from palm size and joint positions. Keep the camera fixed. Use colored tips for real sticks. Kick zones use motion. For cushions, enable microphone confirmation and use Calibrate for five even taps after placing the surface.</p>
 <h2>Dial in the detector</h2><p>For missed soft hits, raise sensitivity or lower the mic threshold. For doubles, lengthen the retrigger delay. A negative mic offset helps when video arrives late. If speakers cause false triggers, use headphones or switch off the mic. Motion alone can register near misses.</p>
 <h2>Send to a stage or DAW</h2><p>MIDI & Audio lets you select a wired audio output or a MIDI port. Disable local drum sound when monitoring an external drum instrument. The stop square cuts sound and stops playback, recording and the click.</p>`)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
   if(tracker.stream){tracker.close();showMap(false);updateCamera()}
   if(metro)$('#click').click()
   stop();engine.silence()
 }
})
window.addEventListener('pagehide',()=>{tracker.close();engine.silence()})
