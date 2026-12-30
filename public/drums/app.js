import {pads,icon,drawKit} from './kit.js'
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
const settings=read('tracking',{mic:true,tips:false,cam:'',input:'',threshold:3,sensitivity:64,curve:1,cooldown:65,window:65,offset:0,zones:defaultZones()})
const tracker=new Tracker($('video'),engine,settings,hit,updateCamera,msg=>{showMap(false);updateCamera();notify(msg)})
all('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i))
$('#instrument').innerHTML=drawKit()
$('#meters').innerHTML=pads.map(([name,,,c])=>'<div class="meter" style="--color:'+c+'"><i></i>'+name+'<div><b></b></div><span>0</span></div>').join('')
const keys=all('.pad'),meters=all('.meter')
let count=0,sum=0,peak=0,history=[],timers=[]
let takes=read('takes',[]),selected=takes[0],recording=null,playback=null,loop=false,metro=null
const bpm=()=>clamp(Number($('#bpm').value)||120,30,300)
const clock=t=>String(Math.floor(t/60000)).padStart(2,'0')+':'+String(Math.floor(t/1000)%60).padStart(2,'0')+'.'+String(Math.floor(t/10)%100).padStart(2,'0')
function hit(id,velocity=105,source='touch'){
 const v=clamp(Math.round(velocity),1,127),now=performance.now()
 engine.strike(id,v,source)
 if(recording&&source!=='playback')recording.hits.push([Math.round(now-recording.start),id,v,engine.mix[id].note])
 sum+=v;peak=Math.max(v,peak)
 $('#count').textContent=++count;$('#avg').textContent=Math.round(sum/count);$('#peak').textContent=peak
 history.push([now,v,pads[id][3]])
 const target=$('#zone'+id)
 keys[id].classList.add('hit');target?.classList.add('hit')
 const meter=meters[id]
 meter.querySelector('b').style.width=v*100/127+'%'
 meter.querySelector('span').textContent=v
 clearTimeout(timers[id])
 timers[id]=setTimeout(()=>{keys[id].classList.remove('hit');target?.classList.remove('hit')},95)
}
$('#reset').onclick=()=>{
 sum=count=peak=0;history=[]
 for(const el of all('.stats strong,.meter span'))el.textContent=0
 all('.meter b').forEach(e=>e.style.width='0')
}
keys.forEach((el,i)=>{
 el.onpointerdown=e=>{e.preventDefault();hit(i,e.pointerType==='pen'?e.pressure*127:e.shiftKey?62:108)}
 el.onkeydown=e=>{if(['Enter',' '].includes(e.key)&&!e.repeat){e.preventDefault();hit(i)}}
})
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
$('#labels').onclick=e=>e.currentTarget.setAttribute('aria-pressed',!$('#instrument').classList.toggle('nokeys'))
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
let editing=false,zone=4
function showMap(want){
 $('#instrument').hidden=want;$('#surface').hidden=!want
 $('#kitview').classList.toggle('active',!want);$('#camview').classList.toggle('active',want)
 $('#mapbar').hidden=!want||!tracker.stream;$('#keybar').hidden=want
 $('#empty').hidden=!!tracker.stream;$('#frame').hidden=!tracker.stream
 fit()
}
function fit(){
 const video=tracker.video
 if(!video.videoWidth)return
 const room=$('#room'),scale=Math.min(room.clientWidth/video.videoWidth,room.clientHeight/video.videoHeight)
 $('#frame').style.width=video.videoWidth*scale+'px';$('#frame').style.height=video.videoHeight*scale+'px'
}
new ResizeObserver(fit).observe($('#room'))
tracker.video.onresize=fit
$('#kitview').onclick=()=>{if(tracker.training)edit(true);showMap(false)}
$('#camview').onclick=()=>showMap(true)
function updateCamera(){
 const {stream,armed,stats}=tracker
 $('#status').classList.toggle('on',armed)
 $('#status').textContent=stream?(armed?'Live':'Paused'):'Off'
 $('#setup').classList.toggle('primary',!stream)
 $('#cameraInfo').textContent=stream?
  (settings.tips?'Color tips':'Motion')+(settings.mic?' + mic':' only')+' · '+stats.fps+' fps · '+stats.accepted+' hits · '+stats.rejected+' unconfirmed':
  'Map your sticks and foot taps to real surfaces using your camera.'
 if($('#setup').dataset.open!==String(!!stream)){
  $('#setup').dataset.open=String(!!stream)
  $('#setup').innerHTML=icon('cam')+(stream?'Camera settings':'Set up camera')
 }
 $('#arm').textContent=armed?'Pause':editing?'Play':'Start tracking'
}
function placement(id){
 const z=settings.zones[id],el=$('#zone'+id)
 el.style.left=z.x*100+'%';el.style.top=z.y*100+'%'
 el.style.width=z.r*200+'%';el.style.aspectRatio=1/.74
 el.hidden=!z.enabled
 el.classList.toggle('selected',editing&&id===zone)
}
function trainingUI(){
 const t=tracker.training
 $('#training').hidden=!t
 $('#learn').hidden=!editing||!settings.mic
 $('#learn').textContent=t?'Cancel':'Calibrate'
 $('#size').disabled=!!t
 if(t)$('#training').textContent='Hold still for a second, then tap '+pads[t.id][0]+' five times, one second apart.'
}
function drawMap(){
 const parent=$('#targets');parent.replaceChildren()
 parent.classList.toggle('editing',editing)
 pads.forEach(([name,,,color],id)=>{
  const el=document.createElement('button')
  el.className='target';el.id='zone'+id;el.textContent=name;el.style.setProperty('--color',color)
  parent.append(el);placement(id)
  let drag
  el.onpointerdown=e=>{
    if(tracker.training)return
    if(!editing){hit(id);return}
    e.preventDefault();el.setPointerCapture(e.pointerId)
    const z=settings.zones[id];drag={x:e.clientX,y:e.clientY,left:z.x,top:z.y}
    zone=id;all('.target').forEach((_,i)=>placement(i));$('#size').value=z.r*1000
    $('#size').title='Size · '+name
  }
  el.onpointermove=e=>{
    if(!drag||!editing)return
    const z=settings.zones[id]
    z.x=clamp(drag.left+(e.clientX-drag.x)/parent.clientWidth,z.r,1-z.r)
    const edge=Math.min(.45,z.r*.74*parent.clientWidth/parent.clientHeight)
    z.y=clamp(drag.top+(e.clientY-drag.y)/parent.clientHeight,edge,1-edge)
    placement(id)
  }
  el.onlostpointercapture=()=>{drag=null;save('tracking',settings)}
 })
 const nodes=all('.target')
 tracker.highlight=(id,value)=>{
  if(editing)nodes[id].style.boxShadow='inset 0 0 0 5px rgb(255 255 255 / '+Math.min(1,value*6)+')'
 }
 if(settings.tips){
   const dots=['#62ff79','#ff66bc'].map(c=>{
     const dot=document.createElement('b')
     dot.className='trackedTip';dot.style.background=c;dot.hidden=true;parent.append(dot)
     return dot
   })
   tracker.tipPositions=points=>points.forEach((point,k)=>{
    const dot=dots[k];dot.hidden=!point
    if(point){dot.style.left=point[0]*100+'%';dot.style.top=point[1]*100+'%'}
   })
 }else tracker.tipPositions=null
}
function edit(value){
 editing=value;tracker.armed=false;tracker.reset()
 if(!settings.zones[zone].enabled)zone=settings.zones.findIndex(z=>z.enabled)
 trainingUI()
 $('#edit').textContent=value?'Done':'Edit zones'
 $('#size').hidden=!value;$('#size').value=settings.zones[zone].r*1000
 drawMap();updateCamera()
}
$('#edit').insertAdjacentHTML('afterend','<input id="size" hidden type="range" min="22" max="185" aria-label="Selected zone size">')
$('#size').insertAdjacentHTML('afterend','<button id="learn" hidden>Calibrate</button>')
$('#surface').insertAdjacentHTML('beforeend','<div id="training" hidden role="status"></div>')
$('#learn').onclick=()=>{
 if(tracker.training){edit(true);return}
 tracker.learn(zone,result=>{
  if(typeof result==='number'){
   $('#training').textContent=result+' / 5 · Keep tapping '+pads[zone][0]+' once a second'
  }else{
   save('tracking',settings);trainingUI();notify(result)
  }
 })
 trainingUI()
}
$('#size').oninput=e=>{settings.zones[zone].r=+e.target.value/1000;placement(zone);save('tracking',settings)}
$('#edit').onclick=()=>edit(!editing)
$('#arm').onclick=()=>{
 const enable=!tracker.armed
 engine.start();edit(false);tracker.armed=enable;updateCamera()
 if(enable)notify('Hold still for a second while the camera settles.')
}
function setup(){
 if(tracker.training||tracker.armed)edit(false)
 modal('Surface tracking',`
 <p>Mount your camera above and slightly in front of the kit. Include both feet. Use headphones while setting up. Camera and mic processing stays on this device.</p>
 <label>Camera<select id="cams"></select></label>
 <label>Stick detection<select id="mode"><option>Zone motion</option><option>Green + pink tips</option></select></label>
 <p id="tipHelp"></p>
 <label>Confirm with microphone<input id="mic" type="checkbox"></label>
 <div id="micsettings"><label>Microphone<select id="inputs"></select></label></div>
 <div id="ranges"></div>
 <details><summary>Individual zones & dynamics</summary><p>Disable unused zones and adjust how strongly each responds.</p><div id="zones"></div><button id="clearzones">Reset positions and gains</button></details>
 <p>After opening, drag the targets into position. Select a target to resize it. With the mic enabled, use Calibrate to learn timing and gain from five hits. Press Play to arm tracking.</p>
 <button class="primary" id="open">Open camera & map</button><div class="line"><button id="disconnect">Turn off camera</button><button id="cancel" class="push">Cancel</button></div>`)
 const s=structuredClone(settings)
 $('#disconnect').hidden=!tracker.stream
 $('#disconnect').onclick=()=>{tracker.close();showMap(false);updateCamera();close()}
 $('#cancel').onclick=close
 $('#mode').selectedIndex=Number(s.tips)
 $('#mode').onchange=()=>{
   s.tips=!!$('#mode').selectedIndex
   $('#tipHelp').textContent=s.tips?'Wrap one tip in bright green and one in pink tape. Keep other bright green and pink objects out of frame. Strike downward in the image. Feet still use motion.':'Detects changes inside each zone. Keep zones small and separated to reduce accidental hits.'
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
 <h2>Play on cushions</h2><p>Use Set up camera. Drag zones to the actual contact points, select each to resize, then press Play. Use a fixed camera, bright light and a clear sight line. Avoid overlap. Press Escape to exit focus mode.</p>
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
