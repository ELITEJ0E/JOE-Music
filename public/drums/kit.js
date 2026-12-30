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

