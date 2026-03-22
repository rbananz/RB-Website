// theme.js — Alyxer Theme Engine v4 — 12 themes
// Apply BEFORE paint: <script src="/theme.js"></script> in <head>

const THEMES = {
  obsidian: {
    label:'Obsidian', desc:'Deep black, red fire',
    preview:['#07070a','#1f1f25','#e03535','#4da8ff','#18d87a'],
    '--bg':'#07070a','--bg2':'#0b0b0e',
    '--surface':'#0f0f13','--s2':'#141418','--s3':'#19191e','--s4':'#1f1f25','--s5':'#262628',
    '--b1':'rgba(255,255,255,.042)','--b2':'rgba(255,255,255,.072)','--b3':'rgba(255,255,255,.11)','--b4':'rgba(255,255,255,.17)',
    '--t1':'#f0f0fa','--t2':'#9494b0','--t3':'#50506a',
    '--red':'#e03535','--red-h':'#c82828','--red-s':'#ff4d4d','--red-g':'rgba(224,53,53,.22)','--red-d':'rgba(224,53,53,.09)',
    '--green':'#18d87a','--green-d':'rgba(24,216,122,.1)',
    '--gold':'#f0a429','--gold-d':'rgba(240,164,41,.1)',
    '--blue':'#4da8ff','--blue-d':'rgba(77,168,255,.1)',
    '--purple':'#9d7aff','--purple-d':'rgba(157,122,255,.1)',
    '--accent-glow':'rgba(224,53,53,.12)',
    '--topbar':'rgba(7,7,10,.95)',
  },
  void: {
    label:'Void', desc:'Pure black, no compromise',
    preview:['#000000','#0a0a0a','#e03535','#6644ff','#00ff88'],
    '--bg':'#000000','--bg2':'#040404',
    '--surface':'#080808','--s2':'#0e0e0e','--s3':'#141414','--s4':'#1a1a1a','--s5':'#222222',
    '--b1':'rgba(255,255,255,.032)','--b2':'rgba(255,255,255,.055)','--b3':'rgba(255,255,255,.09)','--b4':'rgba(255,255,255,.15)',
    '--t1':'#ffffff','--t2':'#888888','--t3':'#444444',
    '--red':'#e03535','--red-h':'#c82828','--red-s':'#ff3333','--red-g':'rgba(224,53,53,.2)','--red-d':'rgba(224,53,53,.07)',
    '--green':'#00ff88','--green-d':'rgba(0,255,136,.07)',
    '--gold':'#ffaa00','--gold-d':'rgba(255,170,0,.07)',
    '--blue':'#6644ff','--blue-d':'rgba(102,68,255,.1)',
    '--purple':'#aa44ff','--purple-d':'rgba(170,68,255,.1)',
    '--accent-glow':'rgba(224,53,53,.1)',
    '--topbar':'rgba(0,0,0,.98)',
  },
  galaxy: {
    label:'Galaxy', desc:'Deep space indigo',
    preview:['#04050f','#141830','#7c6cfc','#36d9b8','#f0c040'],
    '--bg':'#04050f','--bg2':'#07091a',
    '--surface':'#0c0e22','--s2':'#11152e','--s3':'#171c3a','--s4':'#1e2446','--s5':'#252d54',
    '--b1':'rgba(120,110,255,.06)','--b2':'rgba(120,110,255,.1)','--b3':'rgba(120,110,255,.16)','--b4':'rgba(120,110,255,.24)',
    '--t1':'#e8eaff','--t2':'#8890cc','--t3':'#454880',
    '--red':'#fc6c7c','--red-h':'#e05560','--red-s':'#ff8090','--red-g':'rgba(252,108,124,.2)','--red-d':'rgba(252,108,124,.08)',
    '--green':'#36d9b8','--green-d':'rgba(54,217,184,.1)',
    '--gold':'#f0c040','--gold-d':'rgba(240,192,64,.1)',
    '--blue':'#7c6cfc','--blue-d':'rgba(124,108,252,.12)',
    '--purple':'#c87cfc','--purple-d':'rgba(200,124,252,.1)',
    '--accent-glow':'rgba(124,108,252,.15)',
    '--topbar':'rgba(4,5,15,.97)',
  },
  ember: {
    label:'Ember', desc:'Warm amber, orange fire',
    preview:['#0c0a07','#231e16','#f07020','#ffcc44','#80d840'],
    '--bg':'#0c0a07','--bg2':'#110e09',
    '--surface':'#17130d','--s2':'#1e1810','--s3':'#261f14','--s4':'#2e2618','--s5':'#382e1e',
    '--b1':'rgba(240,160,60,.06)','--b2':'rgba(240,160,60,.1)','--b3':'rgba(240,160,60,.16)','--b4':'rgba(240,160,60,.24)',
    '--t1':'#f8eedc','--t2':'#aa9070','--t3':'#665040',
    '--red':'#f07020','--red-h':'#d05810','--red-s':'#ff8840','--red-g':'rgba(240,112,32,.22)','--red-d':'rgba(240,112,32,.09)',
    '--green':'#80d840','--green-d':'rgba(128,216,64,.1)',
    '--gold':'#ffcc44','--gold-d':'rgba(255,204,68,.1)',
    '--blue':'#40b8e8','--blue-d':'rgba(64,184,232,.1)',
    '--purple':'#c880e0','--purple-d':'rgba(200,128,224,.1)',
    '--accent-glow':'rgba(240,112,32,.14)',
    '--topbar':'rgba(12,10,7,.97)',
  },
  arctic: {
    label:'Arctic', desc:'Ice blue, glacial steel',
    preview:['#060c14','#0e1c2e','#38b6ff','#00ffcc','#ffd060'],
    '--bg':'#060c14','--bg2':'#090f1a',
    '--surface':'#0d1622','--s2':'#121d2c','--s3':'#182538','--s4':'#1e2e46','--s5':'#263654',
    '--b1':'rgba(56,182,255,.06)','--b2':'rgba(56,182,255,.1)','--b3':'rgba(56,182,255,.16)','--b4':'rgba(56,182,255,.24)',
    '--t1':'#dff0ff','--t2':'#7aadcc','--t3':'#3a6080',
    '--red':'#ff4466','--red-h':'#dd2244','--red-s':'#ff6688','--red-g':'rgba(255,68,102,.2)','--red-d':'rgba(255,68,102,.08)',
    '--green':'#00ffcc','--green-d':'rgba(0,255,204,.09)',
    '--gold':'#ffd060','--gold-d':'rgba(255,208,96,.09)',
    '--blue':'#38b6ff','--blue-d':'rgba(56,182,255,.12)',
    '--purple':'#88aaff','--purple-d':'rgba(136,170,255,.1)',
    '--accent-glow':'rgba(56,182,255,.14)',
    '--topbar':'rgba(6,12,20,.97)',
  },
  rose: {
    label:'Rose', desc:'Dark romance, pink accent',
    preview:['#0d0709','#201014','#f05080','#ff99cc','#40e8a0'],
    '--bg':'#0d0709','--bg2':'#120a0c',
    '--surface':'#180d11','--s2':'#1e1016','--s3':'#25141c','--s4':'#2c1922','--s5':'#34202a',
    '--b1':'rgba(240,80,120,.06)','--b2':'rgba(240,80,120,.1)','--b3':'rgba(240,80,120,.16)','--b4':'rgba(240,80,120,.24)',
    '--t1':'#fde8f0','--t2':'#bb7088','--t3':'#704050',
    '--red':'#f05080','--red-h':'#cc3060','--red-s':'#ff7099','--red-g':'rgba(240,80,128,.22)','--red-d':'rgba(240,80,128,.09)',
    '--green':'#40e8a0','--green-d':'rgba(64,232,160,.1)',
    '--gold':'#ffcc88','--gold-d':'rgba(255,204,136,.1)',
    '--blue':'#88aaff','--blue-d':'rgba(136,170,255,.1)',
    '--purple':'#ee88ff','--purple-d':'rgba(238,136,255,.1)',
    '--accent-glow':'rgba(240,80,128,.14)',
    '--topbar':'rgba(13,7,9,.97)',
  },
  matrix: {
    label:'Matrix', desc:'Terminal green, hacker vibes',
    preview:['#010801','#0a1a0a','#00e050','#44ffaa','#aaff44'],
    '--bg':'#010801','--bg2':'#030f03',
    '--surface':'#071507','--s2':'#0c1e0c','--s3':'#112611','--s4':'#162e16','--s5':'#1c381c',
    '--b1':'rgba(0,224,80,.05)','--b2':'rgba(0,224,80,.09)','--b3':'rgba(0,224,80,.14)','--b4':'rgba(0,224,80,.22)',
    '--t1':'#ccffcc','--t2':'#66bb66','--t3':'#336633',
    '--red':'#ff4444','--red-h':'#dd2222','--red-s':'#ff6666','--red-g':'rgba(255,68,68,.2)','--red-d':'rgba(255,68,68,.08)',
    '--green':'#00e050','--green-d':'rgba(0,224,80,.1)',
    '--gold':'#aaff44','--gold-d':'rgba(170,255,68,.09)',
    '--blue':'#44ffaa','--blue-d':'rgba(68,255,170,.09)',
    '--purple':'#88ff88','--purple-d':'rgba(136,255,136,.09)',
    '--accent-glow':'rgba(0,224,80,.14)',
    '--topbar':'rgba(1,8,1,.98)',
  },
  dusk: {
    label:'Dusk', desc:'Sunset purple, golden hour',
    preview:['#0a0710','#1c1228','#c060ff','#ff8844','#ffd040'],
    '--bg':'#0a0710','--bg2':'#0e0b18',
    '--surface':'#140f22','--s2':'#1a1430','--s3':'#221a3e','--s4':'#2a214c','--s5':'#32285a',
    '--b1':'rgba(180,100,255,.06)','--b2':'rgba(180,100,255,.1)','--b3':'rgba(180,100,255,.16)','--b4':'rgba(180,100,255,.24)',
    '--t1':'#f0e8ff','--t2':'#9988cc','--t3':'#554477',
    '--red':'#c060ff','--red-h':'#a040dd','--red-s':'#d880ff','--red-g':'rgba(192,96,255,.22)','--red-d':'rgba(192,96,255,.09)',
    '--green':'#40e8a0','--green-d':'rgba(64,232,160,.1)',
    '--gold':'#ff8844','--gold-d':'rgba(255,136,68,.1)',
    '--blue':'#6688ff','--blue-d':'rgba(102,136,255,.1)',
    '--purple':'#ff44cc','--purple-d':'rgba(255,68,204,.1)',
    '--accent-glow':'rgba(192,96,255,.14)',
    '--topbar':'rgba(10,7,16,.97)',
  },
  blood: {
    label:'Blood', desc:'Deep crimson, maximum drama',
    preview:['#0a0404','#200808','#cc1122','#ff3344','#ff8844'],
    '--bg':'#0a0404','--bg2':'#100606',
    '--surface':'#160808','--s2':'#1c0a0a','--s3':'#240e0e','--s4':'#2c1212','--s5':'#361616',
    '--b1':'rgba(220,20,40,.06)','--b2':'rgba(220,20,40,.1)','--b3':'rgba(220,20,40,.16)','--b4':'rgba(220,20,40,.24)',
    '--t1':'#ffe8e8','--t2':'#cc6666','--t3':'#884444',
    '--red':'#cc1122','--red-h':'#aa0011','--red-s':'#ff3344','--red-g':'rgba(204,17,34,.25)','--red-d':'rgba(204,17,34,.1)',
    '--green':'#22dd88','--green-d':'rgba(34,221,136,.09)',
    '--gold':'#ff8844','--gold-d':'rgba(255,136,68,.09)',
    '--blue':'#4488ff','--blue-d':'rgba(68,136,255,.09)',
    '--purple':'#cc44ff','--purple-d':'rgba(204,68,255,.09)',
    '--accent-glow':'rgba(204,17,34,.15)',
    '--topbar':'rgba(10,4,4,.98)',
  },
  slate: {
    label:'Slate', desc:'Steel blue, corporate cold',
    preview:['#0a0c10','#161b28','#4488cc','#66aadd','#22dd88'],
    '--bg':'#0a0c10','--bg2':'#0d1016',
    '--surface':'#111520','--s2':'#161b28','--s3':'#1c2232','--s4':'#222a3c','--s5':'#2a3348',
    '--b1':'rgba(100,140,200,.06)','--b2':'rgba(100,140,200,.1)','--b3':'rgba(100,140,200,.16)','--b4':'rgba(100,140,200,.22)',
    '--t1':'#e2e8f8','--t2':'#7a8aaa','--t3':'#445066',
    '--red':'#4488cc','--red-h':'#2266aa','--red-s':'#66aadd','--red-g':'rgba(68,136,204,.2)','--red-d':'rgba(68,136,204,.08)',
    '--green':'#22dd88','--green-d':'rgba(34,221,136,.09)',
    '--gold':'#ffcc44','--gold-d':'rgba(255,204,68,.09)',
    '--blue':'#88ccff','--blue-d':'rgba(136,204,255,.09)',
    '--purple':'#9988ff','--purple-d':'rgba(153,136,255,.09)',
    '--accent-glow':'rgba(68,136,204,.12)',
    '--topbar':'rgba(10,12,16,.97)',
  },
  neon: {
    label:'Neon', desc:'Cyberpunk, glowing hot pink',
    preview:['#080410','#14082a','#ff0090','#00ffff','#aaff00'],
    '--bg':'#080410','--bg2':'#0e061e',
    '--surface':'#120830','--s2':'#180c3e','--s3':'#20104e','--s4':'#28165e','--s5':'#301c6e',
    '--b1':'rgba(255,0,144,.07)','--b2':'rgba(255,0,144,.12)','--b3':'rgba(255,0,144,.18)','--b4':'rgba(255,0,144,.26)',
    '--t1':'#fff0ff','--t2':'#cc88cc','--t3':'#885588',
    '--red':'#ff0090','--red-h':'#cc0070','--red-s':'#ff44aa','--red-g':'rgba(255,0,144,.25)','--red-d':'rgba(255,0,144,.1)',
    '--green':'#aaff00','--green-d':'rgba(170,255,0,.09)',
    '--gold':'#ffdd00','--gold-d':'rgba(255,221,0,.09)',
    '--blue':'#00ffff','--blue-d':'rgba(0,255,255,.09)',
    '--purple':'#cc00ff','--purple-d':'rgba(204,0,255,.09)',
    '--accent-glow':'rgba(255,0,144,.18)',
    '--topbar':'rgba(8,4,16,.98)',
  },
  sand: {
    label:'Sand', desc:'Desert warmth, earth tones',
    preview:['#0f0c08','#201a10','#d48840','#e8c060','#88cc44'],
    '--bg':'#0f0c08','--bg2':'#140f0a',
    '--surface':'#1a1510','--s2':'#221c14','--s3':'#2a2218','--s4':'#32291e','--s5':'#3c3224',
    '--b1':'rgba(220,160,60,.06)','--b2':'rgba(220,160,60,.1)','--b3':'rgba(220,160,60,.16)','--b4':'rgba(220,160,60,.22)',
    '--t1':'#f8ecd8','--t2':'#b09070','--t3':'#7a6048',
    '--red':'#d48840','--red-h':'#b86820','--red-s':'#f0a050','--red-g':'rgba(212,136,64,.2)','--red-d':'rgba(212,136,64,.09)',
    '--green':'#88cc44','--green-d':'rgba(136,204,68,.1)',
    '--gold':'#e8c060','--gold-d':'rgba(232,192,96,.1)',
    '--blue':'#60aad0','--blue-d':'rgba(96,170,208,.09)',
    '--purple':'#c080e0','--purple-d':'rgba(192,128,224,.09)',
    '--accent-glow':'rgba(212,136,64,.12)',
    '--topbar':'rgba(15,12,8,.97)',
  },
};

function applyTheme(name) {
  const t = THEMES[name] || THEMES.obsidian;
  const r = document.documentElement;
  Object.entries(t).forEach(([k,v]) => {
    if (k !== 'label' && k !== 'desc' && k !== 'preview') r.style.setProperty(k, v);
  });
  const tb = document.querySelector('.topbar');
  if (tb) tb.style.background = t['--topbar'];
  localStorage.setItem('alyxer-theme', name);
}

function getTheme() {
  return localStorage.getItem('alyxer-theme') || 'obsidian';
}

// Apply vars immediately before paint (no flash)
(function() {
  const t = THEMES[localStorage.getItem('alyxer-theme') || 'obsidian'] || THEMES.obsidian;
  const r = document.documentElement;
  Object.entries(t).forEach(([k,v]) => {
    if (k !== 'label' && k !== 'desc' && k !== 'preview') r.style.setProperty(k, v);
  });
})();

document.addEventListener('DOMContentLoaded', () => {
  const t = THEMES[getTheme()] || THEMES.obsidian;
  const tb = document.querySelector('.topbar');
  if (tb) tb.style.background = t['--topbar'];
});

window.AlyxerTheme = { THEMES, applyTheme, getTheme };
