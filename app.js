const content = document.getElementById('content');
const nav = document.getElementById('main-nav');
const menu = document.querySelector('.menu-toggle');
const toast = document.getElementById('toast');
let data = {players: [], live: [], history: [], modes: [], store: {}};
let connected = false, selectedMode = '', search = '', metric = 'elo', toastTimer;
let sceneModule=null, views=[], showcaseView=null, showcaseObserver=null, showcaseChoice='azure';
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = String(text);
  return node;
};
const add = (parent, ...children) => { parent.append(...children); return parent; };
const link = (text, href, cls) => { const node = el('a', cls, text); node.href = href; return node; };
const iconPaths = {
  copy: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V4H4v12h4"/>',
  users: '<path d="M16 20v-3a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v3zM16 5a4 4 0 0 1 0 8M20 20v-3a4 4 0 0 0-3-4"/> <circle cx="10" cy="7" r="4"/>',
  trophy: '<path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4M17 5h4v3a4 4 0 0 1-4 4M12 15v5M7 21h10"/>',
  swords: '<path d="m4 3 4 1 11 13-2 2L4 8zM14 17l5-5M17 19l3 3M20 3l-4 1-5 6M8 13l-3 4 2 2 4-5M4 12l6 6M3 22l4-4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  shield: '<path d="m12 2 9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6zM8 12l3 3 5-6"/>'
};
function icon(name) {
  const span = el('span', 'inline-icon');
  span.innerHTML = '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' + (iconPaths[name] || '') + '</svg>';
  return span;
}
const defaultModes = ['nodebuff','crystal','mace','modern','shield','uhc','thawingdisks','sumo','spear','diamondpot','netheritepot','smp','vanilla','gapple','combo','classic','archer','builduhc','boxing'];
const modeInfo = {
  nodebuff: ['No Debuff','Classic potion combat with fast, precise swordplay.','potion','#456459'],
  crystal: ['Crystal PvP','Explosive combat built around end crystals and positioning.','crystal','#635579'],
  mace: ['Mace PvP','Use height and timing to land powerful smash attacks.','mace','#665b4b'],
  modern: ['Modern PvP','Modern combat mechanics, shields and timed attacks.','sword','#45666b'],
  shield: ['Axe & Shield','Trade hits and break defenses with axe and shield.','shield','#68523c'],
  uhc: ['UHC','Resource management and tactical combat in a buildable arena.','apple','#6c5735'],
  thawingdisks: ['Thawing Disks','A precision challenge focused on landing your disks.','disk','#466675'],
  sumo: ['Sumo','Use movement and knockback to push your opponent out.','block','#506945'],
  spear: ['Spear PvP','Control distance with a long-reaching weapon.','spear','#5d6044'],
  diamondpot: ['Diamond Pot','Diamond armor and instant healing for extended fights.','potion','#396e73'],
  netheritepot: ['Netherite Pot','Heavy armor and quick healing in close combat.','potion','#65525f'],
  smp: ['SMP PvP','Survival-style combat with a versatile equipment loadout.','block','#536847'],
  vanilla: ['Vanilla PvP','A straightforward survival combat loadout.','sword','#566674'],
  gapple: ['Gapple','Classic golden apple combat.','apple','#766039'],
  combo: ['Combo','Practice sustained hits and movement.','sword','#466967'],
  classic: ['Classic','Traditional sword combat with a simple kit.','sword','#555f66'],
  archer: ['Archer','Ranged combat focused on aim and movement.','bow','#68553d'],
  builduhc: ['Build UHC','Build, use resources and fight across terrain.','block','#566940'],
  boxing: ['Boxing','Win through clean hits and controlled movement.','sword','#694f43']
};
function info(id) {
  if(id.startsWith('party:') || id.startsWith('ffa:')) {
    const [group,kit]=id.split(':',2), base=info(kit);
    return [base[0]+(group==='party'?' · Party':' · FFA'),base[1],base[2],base[3]];
  }
  return modeInfo[id] || [id.replace(/[-_]/g,' ').replace(/\b\w/g, c => c.toUpperCase()), 'Explore this combat kit and its tier rankings.', 'sword', '#4d635d'];
}
const modes = () => {
  const available = data.modes.length ? data.modes : defaultModes;
  return [...available].sort((a,b) => {
    const ai=defaultModes.indexOf(a), bi=defaultModes.indexOf(b);
    return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi);
  });
};
const address = () => data.network?.address || 'gladeispvp.net';
const nameOf = () => data.network?.name || 'GladeisPvP';
const profileLink = name => '#profile/' + encodeURIComponent(name);
function notify(message) {
  toast.textContent = message; toast.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('visible'), 2600);
}
async function copyAddress() {
  try {
    if (!navigator.clipboard) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(address());
    notify('Server address copied');
  } catch {
    const input = el('textarea'); input.value = address();
    input.style.cssText = 'position:fixed;opacity:0;left:0;top:0';
    document.body.append(input); input.select();
    const copied = document.execCommand('copy'); input.remove();
    if (copied) notify('Server address copied');
    else window.prompt('Copy the server address', address());
  }
}
function copyButton() {
  const button = el('button', 'button primary ip-button');
  button.type = 'button';
  add(button, icon('copy'), add(el('span'), el('small', '', 'Copy server IP'), el('b', '', address())));
  button.onclick = copyAddress; return button;
}
// Small original pixel-art item illustrations, drawn on a 24 by 24 grid.
function sprite(kind) {
  const cells = Array.from({length:24}, () => Array(24).fill(''));
  function rect(x,y,w,h,c) { for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(i>=0&&i<24&&j>=0&&j<24)cells[j][i]=c; }
  function poly(points,c) {
    for(let y=0;y<24;y++)for(let x=0;x<24;x++) {
      let inside=false, px=x+.5, py=y+.5;
      for(let i=0,j=points.length-1;i<points.length;j=i++) {
        const [a,b]=points[i], [d,e]=points[j];
        if((b>py)!=(e>py) && px<(d-a)*(py-b)/(e-b)+a)inside=!inside;
      }
      if(inside)cells[y][x]=c;
    }
  }
  const dark='#25323a', edge='#37444a', light='#d8f7ee', teal='#55c4c0', mid='#258787', gold='#f4c65e', brown='#82502d';
  if(kind==='sword' || kind==='spear') {
    poly([[5,16],[17,3],[22,1],[21,7],[9,19]],dark);
    poly([[7,16],[18,4],[21,3],[19,8],[9,18]],mid);
    poly([[8,15],[18,4],[20,4],[17,9],[10,17]],teal);
    poly([[9,15],[18,5],[19,5],[11,15]],light);
    poly([[3,20],[7,16],[10,19],[6,23],[3,23],[2,22]],dark);
    poly([[4,20],[7,17],[9,19],[5,22]],brown);
    poly([[4,15],[6,13],[13,19],[11,21]],dark);
    poly([[5,15],[6,14],[12,19],[11,20]],gold);
    if(kind==='spear') {rect(3,20,3,3,gold);rect(19,1,2,2,light);}
  } else if(kind==='potion') {
    poly([[9,2],[15,2],[16,5],[15,9],[20,14],[20,20],[17,22],[7,22],[4,19],[4,15],[9,9],[8,5]],dark);
    rect(9,3,6,3,brown);rect(10,3,4,1,gold);rect(10,6,4,4,'#a9d9d0');
    poly([[10,9],[14,9],[18,15],[18,19],[15,21],[8,20],[6,18],[6,15]],'#8fc6bf');
    poly([[7,15],[17,13],[18,17],[16,20],[8,19]],'#cf4b55');
    rect(8,14,2,3,'#ff9391');rect(7,16,1,3,light);rect(15,17,2,2,'#8e303b');
  } else if(kind==='crystal' || kind==='disk') {
    const c=kind==='disk' ? '#67cbd5' : '#bb78e1', hi=kind==='disk' ? '#c8f8ef' : '#f0c6ff', sh=kind==='disk' ? '#367caa' : '#71469b';
    poly([[3,15],[8,9],[10,4],[15,2],[20,7],[21,16],[16,21],[7,21]],dark);
    poly([[5,15],[10,10],[12,5],[15,4],[18,8],[19,16],[15,19],[8,19]],sh);
    poly([[7,14],[12,10],[14,5],[17,8],[15,15],[10,18]],c);
    poly([[10,12],[13,6],[15,5],[14,10]],hi);
    rect(5,15,4,2,c);rect(15,16,3,2,c);
    if(kind==='disk'){rect(9,12,6,3,dark);rect(10,12,4,1,hi);}
  } else if(kind==='mace') {
    poly([[3,20],[13,9],[17,12],[7,23],[3,23]],dark);
    poly([[4,20],[13,10],[15,12],[6,22]],brown);
    poly([[10,5],[17,1],[23,6],[23,12],[17,16],[10,11]],dark);
    poly([[11,5],[17,2],[22,6],[16,10]],'#aebfbe');
    poly([[11,6],[16,10],[16,14],[11,10]],'#6c8286');
    poly([[17,10],[22,7],[22,11],[17,14]],'#445961');
    rect(15,4,3,2,light);
  } else if(kind==='shield') {
    poly([[3,5],[12,1],[21,5],[21,14],[17,19],[12,23],[6,19],[3,14]],dark);
    poly([[5,6],[12,3],[19,6],[19,13],[15,18],[12,20],[7,17],[5,13]],'#9b7746');
    poly([[7,7],[12,5],[17,7],[17,13],[12,18],[7,13]],brown);
    rect(11,6,2,11,'#a98856');rect(6,10,13,2,'#aeb7ad');rect(11,9,3,4,gold);
  } else if(kind==='apple') {
    poly([[5,10],[9,7],[12,8],[15,7],[19,9],[21,13],[18,20],[14,22],[10,21],[7,22],[3,16],[3,12]],dark);
    poly([[5,11],[9,9],[12,10],[16,9],[19,12],[18,17],[15,20],[11,19],[8,20],[5,16]],'#d99c28');
    rect(7,11,3,3,'#ffeb91');rect(11,4,2,6,brown);rect(13,3,5,3,'#71a447');
  } else if(kind==='block') {
    poly([[2,7],[12,2],[22,7],[22,17],[12,23],[2,17]],dark);
    poly([[3,8],[12,4],[21,8],[12,13]],'#72a650');
    poly([[3,9],[12,14],[12,21],[3,16]],'#8b613d');
    poly([[13,14],[21,9],[21,16],[13,21]],'#65472e');
    rect(5,9,3,3,'#659242');rect(9,12,3,3,'#659242');rect(15,12,3,2,'#527c3a');
  } else {
    poly([[4,3],[11,4],[18,10],[19,15],[15,20],[8,22],[7,19],[14,15],[15,11],[9,7],[4,6]],dark);
    poly([[5,4],[10,5],[17,10],[18,14],[15,18],[9,20],[10,18],[15,14],[15,11],[9,6]],brown);
    rect(6,6,2,13,'#c6b695');
  }
  const paths = {};
  cells.forEach((row,y) => row.forEach((c,x) => { if(c)paths[c]=(paths[c]||'')+'M'+x+' '+y+'h1v1h-1z'; }));
  const span=el('span'); span.innerHTML='<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">'+Object.entries(paths).map(([c,d])=>'<path fill="'+c+'" d="'+d+'"/>').join('')+'</svg>';
  return span.firstElementChild;
}
function section(title, eyebrow, href, action) {
  const s=el('section','section'), head=el('div','section-head'), titles=el('div');
  if(eyebrow)titles.append(el('div','eyebrow',eyebrow));
  titles.append(el('h2','',title)); head.append(titles);
  if(href)head.append(add(link(action+' ',href),icon('arrow')));
  s.append(head); return s;
}
function kitCard(id) {
  const [title,desc,art,glow]=info(id);
  const card=link('', '#tiers/'+encodeURIComponent(id), 'kit-card');
  const image=el('div','kit-art'); image.style.setProperty('--glow',glow); image.append(sprite(art));
  return add(card,image,add(el('div','kit-info'),el('h3','',title),el('p','',desc)));
}
function kitGrid(ids) { const grid=el('div','kit-grid'); ids.forEach(id=>grid.append(kitCard(id))); return grid; }
function playerRow(p,i) {
  const row=el('div','row'), avatar=el('span','avatar',p.name.slice(0,1).toUpperCase());
  return add(row,el('span','rank','#'+(i+1)),avatar,add(el('div','grow'),link(p.name,profileLink(p.name))),el('span','value',p.elo+' ELO'));
}
function matchesList(rows,live) {
  const panel=el('div','panel');
  if(!rows.length)return add(panel,el('div','empty',live ? 'No ranked matches are live right now.' : 'Completed ranked matches will appear here.'));
  rows.slice(0,20).forEach(m=>{
    const row=el('div','row'), infoNode=el('div','grow');
    if(live) {
      add(infoNode,link(m.a,profileLink(m.a)),el('span','muted',' vs '),link(m.b,profileLink(m.b)));
      infoNode.append(el('div','muted',info(m.mode)[0]+' · '+Math.floor(m.seconds/60)+'m '+m.seconds%60+'s'));
    } else {
      add(infoNode,link(m.winner,profileLink(m.winner)),el('span','muted',' defeated '),link(m.loser,profileLink(m.loser)));
      infoNode.append(el('div','muted',info(m.mode)[0]+' · '+new Date(m.time).toLocaleString()));
    }
    add(panel,add(row,infoNode,el('span','pill',live?'Live':m.winnerTier||'Unplaced')));
  });
  return panel;
}
const showcases={
  azure:['Azure Knight','A diamond-toned sentinel with an engraved breastplate and a gold-trimmed blade.','knight-azure.webp'],
  amethyst:['Amethyst Knight','A violet-armored duelist carrying a shield and a forged sword.','knight-violet.webp'],
  arena:['Arena Citadel','A floating stone battleground with watchtowers, spruce trees and a marked duel floor.','hero-world.webp']
};
function showcase() {
  const section=el('section','showcase'), copy=el('div','showcase-copy');
  const stage=el('div','showcase-stage'), view=el('div','showcase-view');
  view.tabIndex=0;view.setAttribute('role','img');view.setAttribute('aria-label','Interactive 3D model. Drag or use arrow keys to rotate.');
  const fallback=el('img','showcase-fallback');fallback.alt='';view.append(fallback);
  const controls=el('div','scene-controls');
  const hint=el('span','scene-hint','Drag to rotate');
  for(const [action,label,symbol] of [['out','Zoom out','−'],['in','Zoom in','+'],['reset','Reset view','↺']]){
    const button=el('button','scene-control',symbol);button.type='button';button.title=label;button.setAttribute('aria-label',label);
    button.onclick=()=>showcaseView?.control(action);controls.append(button);
  }
  const toolbar=add(el('div','scene-toolbar'),hint,controls);
  add(stage,el('div','stage-grid'),el('div','stage-ring'),view,toolbar);
  const desc=el('p','showcase-description'), choices=el('div','showcase-choices');
  add(copy,el('div','eyebrow','Interactive 3D gallery'),el('h2','','Explore the armory'),desc,choices);
  function choose(key) {
    showcaseChoice=key;
    const [title,description,image]=showcases[key];
    desc.textContent=description;fallback.src=image;view.dataset.model=key;
    view.setAttribute('aria-label',title+'. Interactive 3D model. Drag or use arrow keys to rotate.');
    view.classList.toggle('arena-fallback',key==='arena');
    choices.querySelectorAll('button').forEach(b=>{b.classList.toggle('selected',b.dataset.choice===key);b.setAttribute('aria-pressed',String(b.dataset.choice===key));});
    if(showcaseView){showcaseView.dispose();showcaseView=null;mountShowcase(view);}
  }
  Object.entries(showcases).forEach(([key,[title]],i)=>{
    const button=el('button','showcase-choice');button.type='button';button.dataset.choice=key;
    add(button,el('span','choice-index','0'+(i+1)),el('span','',title),icon('arrow'));
    button.onclick=()=>choose(key);choices.append(button);
  });
  choose(showcaseChoice);add(section,copy,stage);return section;
}
function mountShowcase(view) {
  if(sceneModule && view.isConnected && !showcaseView) {
    showcaseView=sceneModule.mountScene(view,view.dataset.model,{interactive:true});
  }
}
function clearViews() {
  views.forEach(v=>v.dispose());views=[];
  showcaseView?.dispose();showcaseView=null;
  showcaseObserver?.disconnect();showcaseObserver=null;
}
function mountViews() {
  if(!sceneModule)return;
  document.querySelectorAll('.hero-model').forEach(host=>{
    if(host.classList.contains('mounted'))return;
    host.classList.add('mounted');
    views.push(sceneModule.mountScene(host,host.dataset.model,{mirror:host.dataset.model==='amethyst'}));
  });
  const view=document.querySelector('.showcase-view');
  if(view && !showcaseObserver) {
    if('IntersectionObserver' in window){
      showcaseObserver=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){mountShowcase(view);showcaseObserver?.disconnect();showcaseObserver=null;}
      },{rootMargin:'250px'});
      showcaseObserver.observe(view);
    } else mountShowcase(view);
  }
}
function home() {
  const hero=el('section','hero'), inner=el('div','hero-inner');
  const motes=el('div','hero-motes');motes.setAttribute('aria-hidden','true');
  for(let i=0;i<22;i++){
    const mote=el('i');mote.style.setProperty('--x',((i*37+11)%100)+'%');
    mote.style.setProperty('--y',((i*23+17)%86)+'%');
    mote.style.setProperty('--delay',(-i*.43)+'s');motes.append(mote);
  }
  hero.append(motes);
  for(const [variant,key] of [['azure','azure'],['violet','amethyst']]) {
    const host=el('div','hero-figure hero-model '+variant),art=el('img','model-fallback');
    art.src='knight-'+variant+'.webp'; art.alt=''; host.setAttribute('aria-hidden','true');host.dataset.model=key;
    host.append(art);hero.append(host);
  }
  const status=add(el('div','status'+(connected?' online':'')),el('i'),document.createTextNode(connected?'Server connected':'Server offline'));
  const title=el('h1'), name=nameOf(), match=name.match(/^(.*?)(pvp)$/i);
  if(match)add(title,document.createTextNode(match[1]),el('span','','PvP')); else title.textContent=name;
  const arc=el('span'); arc.innerHTML='<svg class="hero-arc" viewBox="0 0 600 18" preserveAspectRatio="none" aria-hidden="true"><path d="M2 13 Q300 -8 598 13 Q320 1 2 16Z" fill="#eab349"/><path d="M60 11 Q300 -4 540 11 Q300 2 60 13Z" fill="#ffe59a"/></svg>';
  title.append(arc.firstElementChild);
  add(inner,status,title,el('div','hero-tag','Competitive Minecraft PvP Network'),el('p','','Train your skills, challenge rivals and climb the ranks in a world built for competitive Minecraft.'),
    add(el('div','hero-actions'),copyButton(),add(link('Explore kits','#kits','button'),icon('arrow')),link('Tier rankings','#tiers','button')));
  hero.append(inner); content.append(hero);
  const body=el('div','container home-body'), metrics=el('div','metrics');
  [
    ['users',connected?data.online:'—','Players online'],
    ['trophy',connected?data.players.filter(p=>Object.values(p.modes||{}).some(m=>m.assessments>0)).length:'—','Ranked players'],
    ['swords',connected?data.live.length:'—','Live matches'],
    ['target',connected?(data.network?.trainingDrills??'—'):'—','Training drills']
  ].forEach(([ico,value,label])=>{
    metrics.append(add(el('div','metric'),add(el('div','metric-icon'),icon(ico)),add(el('div'),el('b','',value),el('small','',label))));
  });
  body.append(metrics);
  body.append(showcase());
  const kits=section('Choose your combat style',connected?'Combat kits':'Default combat kits','#kits','All kits');
  kits.append(kitGrid(modes().slice(0,8))); body.append(kits);
  const columns=el('div','columns');
  const live=section('Live matches','Arena activity','#matches','Match center'); live.classList.add('home-live');live.append(matchesList(data.live,true));
  const leaders=section('Top players','Network rankings','#leaderboards','Leaderboard'), board=el('div','panel');
  leaders.classList.add('home-leaders');
  data.players.slice(0,5).forEach((p,i)=>board.append(playerRow(p,i)));
  if(!data.players.length)board.append(el('div','empty','Player rankings will appear when the server connects.'));
  leaders.append(board); add(columns,live,leaders); body.append(columns); content.append(body);
}
function updateHomeLive() {
  const status=content.querySelector('.hero .status');
  if(!status)return;
  status.classList.toggle('online',connected);
  status.replaceChildren(el('i'),document.createTextNode(connected?'Server connected':'Server offline'));
  const values=[
    connected?data.online:'—',
    connected?data.players.filter(p=>Object.values(p.modes||{}).some(m=>m.assessments>0)).length:'—',
    connected?data.live.length:'—',
    connected?(data.network?.trainingDrills??'—'):'—'
  ];
  content.querySelectorAll('.metric b').forEach((node,i)=>node.textContent=values[i]);
  const live=content.querySelector('.home-live .panel'), leaders=content.querySelector('.home-leaders .panel');
  if(live)live.replaceWith(matchesList(data.live,true));
  if(leaders){
    const board=el('div','panel');
    data.players.slice(0,5).forEach((p,i)=>board.append(playerRow(p,i)));
    if(!data.players.length)board.append(el('div','empty','Player rankings will appear when the server connects.'));
    leaders.replaceWith(board);
  }
}
function page(title,sub) {
  const p=el('div','container page'), heading=el('div','page-heading');
  add(heading,el('div','eyebrow',nameOf()+' Network'),el('h1','',title),el('p','sub',sub));
  p.append(heading); content.append(p); return p;
}
function table(headers,rows) {
  const wrap=el('div','panel scroll'), t=el('table','table'), head=el('tr'), body=el('tbody');
  headers.forEach(h=>head.append(el('th','',h))); t.append(add(el('thead'),head));
  rows.forEach(row=>{
    const tr=el('tr');
    row.forEach(v=>{ const td=el('td'); td.append(v instanceof Node?v:document.createTextNode(String(v??'—'))); tr.append(td); });
    body.append(tr);
  });
  t.append(body); wrap.append(t);
  if(!rows.length)wrap.append(el('div','empty','No matching records yet.'));
  return wrap;
}
function selectControl(values,current,onChange,label) {
  const select=el('select'); select.setAttribute('aria-label',label);
  values.forEach(([value,text])=>{const o=el('option','',text);o.value=value;o.selected=value===current;select.append(o);});
  select.onchange=()=>onChange(select.value); return select;
}
function tiers(routeMode) {
  const p=page('Tier rankings','Explore competitive placements for each game mode.');
  const ids=data.tierModes?.length?data.tierModes:modes();
  if(routeMode && ids.includes(routeMode))selectedMode=routeMode;
  if(!ids.includes(selectedMode))selectedMode=ids[0]||'';
  const select=selectControl(ids.map(id=>[id,info(id)[0]]),selectedMode,id=>{
    selectedMode=id; history.replaceState(null,'','#tiers/'+encodeURIComponent(id)); render();
  },'Select game mode');
  p.append(add(el('div','controls'),select));
  const rows=data.players.filter(x=>x.modes?.[selectedMode]).sort((a,b)=>b.modes[selectedMode].elo-a.modes[selectedMode].elo)
    .map((x,i)=>['#'+(i+1),link(x.name,profileLink(x.name)),x.modes[selectedMode].tier,x.modes[selectedMode].elo,x.modes[selectedMode].assessments]);
  p.append(table(['Rank','Player','Tier','ELO','Assessments'],rows));
}
function leaderboards() {
  const p=page('Leaderboards','Compare network players by competitive performance.');
  const options=[['elo','ELO'],['wins','Wins'],['kills','Kills'],['losses','Losses']];
  p.append(add(el('div','controls'),selectControl(options,metric,v=>{metric=v;render();},'Ranking metric')));
  const rows=[...data.players].sort((a,b)=>(b[metric]||0)-(a[metric]||0))
    .map((x,i)=>['#'+(i+1),link(x.name,profileLink(x.name)),x[metric]||0,x.wins,x.losses]);
  p.append(table(['Rank','Player',options.find(x=>x[0]===metric)[1],'Wins','Losses'],rows));
}
function profiles() {
  const p=page('Player profiles','Search for a player to view their results and mode placements.');
  const input=el('input'); input.placeholder='Search player name'; input.value=search; input.setAttribute('aria-label','Search player name');
  const results=el('div');
  function draw() { results.replaceChildren(table(['Player','ELO','Wins','Losses'],data.players.filter(x=>x.name.toLowerCase().includes(search.toLowerCase()))
    .map(x=>[link(x.name,profileLink(x.name)),x.elo,x.wins,x.losses]))); }
  input.oninput=()=>{search=input.value;draw();}; add(p,add(el('div','controls'),input),results); draw();
}
function profile(name) {
  const x=data.players.find(p=>p.name.toLowerCase()===name.toLowerCase());
  const p=page(x?x.name:'Player not found',x?(x.title||'Network player'):'This profile is not in the current feed.');
  if(!x)return;
  const grid=el('div','grid');
  [['ELO',x.elo],['Wins',x.wins],['Losses',x.losses]].forEach(([label,value])=>grid.append(add(el('div','panel stat-card'),el('div','muted',label),el('span','value',value))));
  p.append(grid); const s=section('Mode placements');
  s.append(table(['Mode','Tier','ELO','Assessments'],Object.entries(x.modes||{}).map(([k,v])=>[info(k)[0],v.tier,v.elo,v.assessments]))); p.append(s);
}
function matches() {
  const p=page('Match center','Follow live ranked duels and recent results from the server.');
  const live=section('Live matches'), recent=section('Recent results');
  live.append(matchesList(data.live,true)); recent.append(matchesList(data.history,false)); add(p,live,recent);
}
function store() {
  const p=page('Title store','Spend earned coins on cosmetic titles in the Minecraft lobby. Use /store to buy or equip.');
  const grid=el('div','grid');
  Object.entries(data.store||{}).forEach(([name,price])=>grid.append(add(el('div','panel stat-card'),el('div','eyebrow','Cosmetic title'),el('h3','',name),el('span','value',price+' coins'))));
  if(!grid.children.length)grid.append(el('div','empty','Store items will appear when the server connects.'));
  p.append(grid);
}
function client() {
  const p=page('Join the server','Add GladeisPvP to Minecraft Java Edition multiplayer.');
  const panel=el('div','panel');
  add(panel,el('div','eyebrow','Java Edition'),el('h2','',address()),el('p','muted','Server version '+(data.network?.minecraftVersion||'1.21.11')),copyButton());
  p.append(panel);
}
function render() {
  const route=location.hash.slice(1)||'home', [path,...rest]=route.split('/');
  clearViews();
  content.replaceChildren();
  const active=path==='profile'?'profiles':path==='client'?'':path;
  nav.querySelectorAll('a').forEach(a=>{a.classList.toggle('active',a.hash==='#'+active);if(a.hash==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  if(path==='kits') {const p=page('Combat kits','Explore the available game modes and their tier rankings.');p.append(kitGrid(modes()));}
  else if(path==='tiers')tiers(rest.length?decode(rest.join('/')):'');
  else if(path==='leaderboards')leaderboards();
  else if(path==='matches')matches();
  else if(path==='profiles')profiles();
  else if(path==='profile')profile(decode(rest.join('/')));
  else if(path==='store')store();
  else if(path==='client')client();
  else home();
  mountViews();
}
function decode(value) { try{return decodeURIComponent(value);}catch{return value;} }
function closeMenu() { nav.classList.remove('open'); menu.setAttribute('aria-expanded','false'); menu.setAttribute('aria-label','Open navigation'); }
menu.onclick=()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
nav.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu();});
document.querySelector('.skip-link').onclick=e=>{e.preventDefault();content.tabIndex=-1;content.focus();};
window.addEventListener('hashchange',()=>{closeMenu();render();window.scrollTo(0,0);});
async function refresh() {
  const previous=JSON.stringify({...data,updated:0}), wasConnected=connected;
  const homeKey=()=>JSON.stringify([nameOf(),address(),modes()]);
  const previousHomeKey=homeKey();
  try {
    const response=await fetch('data.json?t='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw new Error('Feed unavailable');
    const next=await response.json();
    data={players:[],live:[],history:[],modes:[],store:{},...next};
    connected=Date.now()-(data.updated||0)<45000 && (data.updated||0)>0;
  } catch { connected=false; }
  document.title=nameOf()+' Network';
  if(wasConnected!==connected || previous!==JSON.stringify({...data,updated:0})) {
    const route=location.hash.slice(1)||'home';
    if(route==='home' && previousHomeKey===homeKey()){
      updateHomeLive();
      const eyebrow=content.querySelector('.home-body .section .eyebrow');
      if(eyebrow)eyebrow.textContent=connected?'Combat kits':'Default combat kits';
    } else if(!content.contains(document.activeElement) || !['INPUT','SELECT'].includes(document.activeElement.tagName))render();
  }
}
render();
window.gladeisLoader?.track(refresh(),'Connecting to the network');
if(!window.gladeisLoader)refresh();
const sceneBoot=import('./scene.js').then(module=>{
  sceneModule=module;mountViews();return module.preloadHero();
}).catch(()=>{});
window.gladeisLoader?.track(sceneBoot,'Preparing 3D models');
setInterval(refresh,10000);
