export const pads=[
  ['Crash 1','Q',49,'#ffd47e',188,119,97,'cym'],
  ['Rack tom','W',48,'#a1e778',403,128,100,'tom'],
  ['Crash 2','E',57,'#ffbb70',619,109,91,'cym'],
  ['Hi-hat','A',42,'#5de5c8',122,321,86,'cym'],
  ['Snare','S',38,'#b0fa6b',331,334,112,'snare'],
  ['Floor tom','D',41,'#89befb',577,332,114,'tom'],
  ['Ride','F',51,'#c6afff',766,260,107,'cym'],
  ['Left kick','Z',35,'#f18ea8',365,499,0,'foot'],
  ['Right kick','X',36,'#ff976e',548,499,0,'foot']
]
const paths={
 logo:'M3 11c0-4 18-4 18 0v6c0 5-18 5-18 0z M3 11c0 4 18 4 18 0M7 13v6m10-6v6M4 2l7 5m9-5-7 5',
 kit:'M3 10c0-4 18-4 18 0v8c0 4-18 4-18 0z M3 10c0 4 18 4 18 0M8 13v7m8-7v7M4 2l6 4m10-4-6 4',
 mix:'M5 3v8m0 4v6M3 11h4v4H3zM12 3v3m0 4v11M10 6h4v4h-4zM19 3v11m0 4v3m-2-7h4v4h-4z',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 midi:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 22v-4h4v4M6 12h.5M8 8h.5M12 6.5h.5M16 8h.5M18 12h.5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14m0 3h.1',
 down:'M6 9l6 6 6-6', x:'M6 6l12 12M6 18 18 6',
 pads:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 cam:'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2zM16 10l6-4v12l-6-4',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 keyboard:'M2 5h20v14H2zM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
 scan:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M2 12h20',
 activity:'M2 12h5l3-9 4 18 3-9h5',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
 play:'M6 4v16l13-8z',stop:'M6 6h12v12H6z',
 loop:'M3 11V8q0-3 3-3h14l-3-3m3 3-3 3M21 13v3q0 3-3 3H4l3 3m-3-3 3-3',
 metro:'M10 3h4l6 18H4zM10 16l10-12M7 16h10',
 volume:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
 muted:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6'
}
export const icon=name=>'<svg width="'+(name==='logo'?26:18)+'" height="'+(name==='logo'?26:18)+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','stop'].includes(name)?'currentColor':'none')+'"><path d="'+paths[name]+'"/></svg>'

const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const gradient=(id,colors,radial=false)=>{
 const tag=radial?'radialGradient':'linearGradient'
 return '<'+tag+' id="'+id+'" '+(radial?'':'x2="0.85" y2="0.65"')+'>'+colors.split(' ').map((c,i,a)=>'<stop offset="'+i/(a.length-1)+'" stop-color="#'+c+'"/>').join('')+'</'+tag+'>'
}
const circle=(r,fill,props='')=>'<circle r="'+r+'" fill="'+fill+'" '+props+'/>'
const rot=(i,content)=>'<g transform="rotate('+i+')">'+content+'</g>'
const metal='url(#metal)'
function cymbal(r,i){
 const rays=repeat(200,j=>{
  const v=Math.cos((j+i*7)*Math.PI/50)
  return rot(j*1.8,'<path d="M0 0 L-2 -'+(r-1)+'h4Z" fill="'+(v>0?'#fff6c2':'#421c00')+'" opacity="'+(Math.abs(v)**4*.47)+'"/>')
 })
 return circle(r+1,'#593912','cy="4"')+circle(r,'url(#gold)','stroke="#f5d890"')+rays+
 repeat(Math.floor(r/2)-10,j=>circle(21+j*2,'none','stroke="#482100" stroke-width=".7" opacity=".36"'))+
 circle(r-5,'none','stroke="#ffedc5" opacity=".55"')+circle(r*.25,'url(#bell)')+circle(12,'#1a1813')+circle(7,metal)+circle(4,'#222')+
 rot(i*25-55,'<text y="-'+r*.68+'" text-anchor="middle" font-size="12" font-weight="1000" letter-spacing="1" fill="#341e0b" opacity=".65" font-style="italic">JOE</text>')
}
function drum(r,snare){
 return circle(r+2,'#06090b','cy="6"')+circle(r,metal)+circle(r-3,'#16191b')+circle(r-7,metal)+
 circle(r-10,'url(#'+(snare?'skin':'slate')+')','stroke="#090b0d" stroke-width="3"')+
 circle(r-15,'none','stroke="#0a1011" opacity=".35"')+
 circle(r-19,'none','stroke="#f5ffff" opacity=".09"')+
 repeat(10,j=>rot(36*j+18,'<g transform="translate(0 -'+(r-5)+')"><rect x="-7" y="-9" width="14" height="16" rx="4" fill="url(#metal)" stroke="#121619"/>'+circle(4,'#121518')+'<path d="M-2 0h4M0 -2v4" stroke="#ccd1d6"/></g>'))+
 '<text y="-'+(r-35)+'" fill="'+(snare?'#303633':'#b7c1c3')+'" font-size="10" font-style="italic" text-anchor="middle" font-weight="900">JOE</text>'
}
function label(key,name,y){
 return '<g class="key" transform="translate(0 '+y+')"><rect width="31" height="27" x="-15.5" y="-15" rx="7" fill="#0e1012" stroke="#ffffff64"/><text fill="#fff" y="4" font-size="16" text-anchor="middle" font-weight="700">'+key+'</text></g><text y="'+(y+32)+'" fill="white" text-anchor="middle" stroke="#080b0da6" stroke-width="3" paint-order="stroke" font-size="16" font-weight="650">'+name+'</text>'
}
export function drawKit(){
 const defs=gradient('metal','3b3e42 dee0df 67696c 171b20 a1a6ab ffffff 505155 161a1e b4babf')+
 gradient('gold','c58935 dba753 f0c773 b78630 d7a446 84551f d7a253',true)+gradient('bell','6e461d ffeeac a8691a 704515')+
 gradient('slate','555d63 474f53 3d444a 2f3639 111719',true)+gradient('skin','deded8 d4d5cf cccdc8 aeafaa 646966',true)
 const hardware=['M188 119l215 9 216-19 147 151-189 72-174-204-72 206-209-13 66-202','M331 334l34 165m212-167-29 167'].map(d=>'<path d="'+d+'" stroke="#070809" stroke-width="14" fill="none"/><path d="'+d+'" stroke="url(#metal)" stroke-width="7" fill="none"/>').join('')
 return '<svg viewBox="0 0 900 560" aria-label="Playable drums"><defs>'+defs+'<filter id="shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="9" stdDeviation="9" flood-opacity=".8"/></filter></defs>'+hardware+
 pads.map(([name,key,n,color,x,y,r,type],i)=>{
 const shape=r?circle(r+1,'#a5ff5e55','class="halo" stroke="#a5ff5e" stroke-width="5"'):'<rect class="halo" x="-82" y="-33" width="164" height="66" rx="18" fill="#a5ff5e33" stroke="#a5ff5e" stroke-width="4"/>'
 const foot='<rect x="-82" y="-33" width="164" height="66" rx="18" fill="url(#metal)"/><rect x="-79" y="-30" width="158" height="60" rx="16" fill="#20262b"/>'+repeat(6,j=>'<path d="M-65 '+(j*6-15)+'h20m90 0h20" stroke="#51565d" stroke-width="2"/>')
 return '<g class="pad" role="button" tabindex="0" aria-label="'+name+', '+key+'" transform="translate('+x+' '+y+')"><g filter="url(#shadow)">'+(r?type==='cym'?cymbal(r,i):drum(r,type==='snare'):foot)+'</g>'+shape+label(key,name,type==='cym'?39:r?-6:-10)+'</g>'
 }).join('')+'</svg>'
}
