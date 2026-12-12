import {validateCredentials} from './auth-validation.mjs?v=3.5.0';
import{Game,rank,suit,suits,label,evaluate,beats,choose}from'./engine.mjs?v=3.5.0';
const uiText = value => window.royalLocale?.text?.(value) ?? value;
const $=id=>document.getElementById(id);let game=null,selected=new Set(),timer=null,dealing=false,dealTimer=null,paused=false;const art=['jack','queen','king'];
let onlineRoom=null, onlineBusy=false, pollTimer=null, me=null, seenResult='', fetching=false;
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const motifNames=[
 ['Bambus','Paproć','Herbata','Jaśmin','Liść bananowca','Owoc lotosu','Figowiec','Orchidea','Jadeitowy posłaniec','Królowa jaśminu','Jadeitowy monarcha','Słoń','Złoty pawilon'],
 ['Bursztyn','Moneta','Pierścień','Pryzmat','Klucz','Kielich','Wisior','Brosza','Bursztynowy posłaniec','Rubinowa królowa','Bursztynowy monarcha','Rubin','Skarbiec'],
 ['Półksiężyc','Pióro','Zimorodek','Motyl','Srebrna ryba','Czapla','Łódź','Żółw','Szafirowy posłaniec','Królowa nocy','Nocny monarcha','Paw','Świątynia'],
 ['Pąk róży','Muszla','Hibiskus','Kwiat wiśni','Wachlarz','Lilia wodna','Ptak śpiewak','Parasolka','Koralowy posłaniec','Królowa lotosu','Karminowy monarcha','Lotos','Lampion']
];
const suitNames=['trefl','karo','pik','kier'];
function emblemPath(c){
 return rank(c)===14?'assets/ace-'+suit(c)+'.webp':'assets/emblem-'+c+'.webp';
}
function card(c,interactive=false){
 const el=document.createElement(interactive?'button':'div'),family=suit(c),r=rank(c);
 el.className='card illustrated-card'+([1,3].includes(family)?' red':'');
 el.dataset.family=family;
 el.style.setProperty('--accent',['#518049','#c99431','#347696','#c65a68'][family]);
 el.style.setProperty('--tilt',((family%2?-1:1)*(1.8+(r-3)*.28))+'deg');
 el.style.setProperty('--period',(540+c*8)+'ms');
 el.style.setProperty('--gleam',(30+c*2)+'deg');
 if(interactive){el.type='button';el.dataset.card=c;el.setAttribute('aria-label',label(c));el.setAttribute('aria-pressed','false');}
 const sym=suits[family],value=label(c).slice(0,-1);
 const corner='<span class="corner">'+value+'<small>'+sym+'</small></span>';
 el.innerHTML=corner+corner.replace('class="corner"','class="corner bottom" aria-hidden="true"')+
  '<span class="card-emblem" aria-hidden="true"><img alt="" draggable="false" src="'+emblemPath(c)+'"></span>';
 return el;
}
function hasGesture(id){
 return (id>=32 && id<=43) || [3,11,12,15,22,23,28,44,47].includes(id);
}
function attachGesture(node,id){
 const sprite=document.createElement('i');
 sprite.className='moving-court';
 sprite.style.setProperty('--frames','url("assets/court-motion-'+id+'.webp")');
 node.querySelector('.card-emblem').append(sprite);
}
function playedCard(id,index){
 const node=card(id);
 node.style.setProperty('--order',index);
 const palette=[['#6bebb3','#d2ffac'],['#ffa95e','#ffe79d'],['#61bfff','#bba1ff'],['#ff809b','#ffd1b6']];
 const [glow,spark]=palette[suit(id)];
 node.style.setProperty('--glow',glow);node.style.setProperty('--spark',spark);
 if(hasGesture(id))attachGesture(node,id);
 return node;
}
let galleryIndex=0;
function displayGalleryCard(index){
 galleryIndex=(index+52)%52;
 const family=Math.floor(galleryIndex/13),order=[14,15,3,4,5,6,7,8,9,10,11,12,13];
 const r=order[galleryIndex%13],id=(r-3)*4+family;
 const name=({11:'Walet',12:'Dama',13:'Król',14:'As',15:'2'})[r]||r;
 const gallery=$('gallery-card');
 gallery.classList.remove('play-gesture');gallery.replaceChildren(card(id));
 $('replay-gesture').hidden=!hasGesture(id);
 $('replay-gesture').onclick=()=>{
  const preview=card(id);attachGesture(preview,id);gallery.classList.add('play-gesture');gallery.replaceChildren(preview);
 };
 $('gallery-name').textContent=window.royalLocale?.gallery(label(id),motifNames[family][r-3]) ?? (name+' '+suitNames[family]+' · '+motifNames[family][r-3]);
 $('deck-family').value=String(family);
}
$('deck-family').onchange=e=>displayGalleryCard(13*Number(e.target.value));
document.querySelector('.deck-fan').append(...[44,46,47].map(id=>card(id)));
$('deck-open').onclick=()=>{displayGalleryCard(0);$('deck-gallery').showModal();};
$('deck-prev').onclick=()=>displayGalleryCard(galleryIndex-1);
$('deck-next').onclick=()=>displayGalleryCard(galleryIndex+1);
$('deck-gallery').addEventListener('keydown',e=>{
 if(e.key==='ArrowLeft')displayGalleryCard(galleryIndex-1);
 if(e.key==='ArrowRight')displayGalleryCard(galleryIndex+1);
});
[32,37,43].forEach(c=>$('hero-cards').append(card(c)));
function stop(){clearTimeout(timer);timer=null;}
function human(){return !!game&&!game.over&&game.turn===0&&!paused&&!dealing&&!onlineBusy;}
function controls(){const combo=evaluate([...selected]);$('play').disabled=!human()||!combo||!!game.current&&!beats(combo,game.current);$('pass').disabled=!human()||!game.current;$('selected-count').textContent=selected.size;$('hand').querySelectorAll('button').forEach(el=>{el.disabled=!human();el.classList.toggle('selected',selected.has(+el.dataset.card));el.setAttribute('aria-pressed',String(selected.has(+el.dataset.card)));});}
function fitHand(){if(!game||matchMedia('(max-width:600px) and (orientation:portrait)').matches)return;const hand=$('hand'),style=getComputedStyle(hand),area=hand.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);const width=hand.firstElementChild?.getBoundingClientRect().width||92;const count=game.players[0].hand.length;const gap=count>1?Math.min(8,(area-count*width)/(count-1)):0;hand.style.setProperty('--overlap',`${gap}px`);}
window.addEventListener('resize',fitHand);
let audioContext, soundBus, soundOn=true;
try { soundOn=localStorage.getItem('royal-sound')!=='off'; } catch {}
const soundButton=$('sound');
function updateSoundButton(){
 soundButton.textContent=soundOn?'Dźwięk ♪':'Dźwięk ×';
 soundButton.setAttribute('aria-pressed',String(soundOn));
}
function unlockSound(){
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!soundOn || !Audio)return;
 try {
  if(!audioContext){
   audioContext=new Audio();
   soundBus=audioContext.createGain();soundBus.gain.value=.6;soundBus.connect(audioContext.destination);
  }
  if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
 } catch {}
}
function chime(kind){
 if(!soundOn || document.hidden || !soundBus || audioContext.state!=='running')return;
 const notes={capture:[440,554.37,659.25],round:[440,554.37,659.25,880],match:[329.63,440,554.37,659.25,880]}[kind];
 const spacing=kind==='capture'?.105:.155;
 notes.forEach((frequency,i)=>{
  const start=audioContext.currentTime+.015+i*spacing;
  const tail=i===notes.length-1?.56:.29;
  for(const [ratio,volume] of [[1,.105],[2.76,.021]]){
   const tone=audioContext.createOscillator(),env=audioContext.createGain();
   tone.frequency.value=frequency*ratio;env.gain.setValueAtTime(.0001,start);
   env.gain.exponentialRampToValueAtTime(volume,start+.009);
   env.gain.exponentialRampToValueAtTime(.0001,start+tail);
   tone.connect(env);env.connect(soundBus);tone.start(start);tone.stop(start+tail+.02);
   tone.onended=()=>{tone.disconnect();env.disconnect();};
  }
 });
}
document.addEventListener('click',unlockSound,{capture:true});
soundButton.onclick=()=>{
 soundOn=!soundOn;try{localStorage.setItem('royal-sound',soundOn?'on':'off');}catch{}
 unlockSound();if(soundBus)soundBus.gain.value=soundOn?.6:0;
 updateSoundButton();
};
updateSoundButton();

function sweepTable(cards, seat) {
 if (!cards.length)return;
 chime('capture');
 if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
 const table=document.querySelector('.table');
 const target=seat===0 ? $('hand') : $('opponents').children[seat-1];
 const from=$('pile').getBoundingClientRect(), to=target.getBoundingClientRect(), bounds=table.getBoundingClientRect();
 const x=from.left+from.width/2, y=from.top+from.height/2;
 const figure=cards.filter(id=>rank(id)>=11 && rank(id)<=13).sort((a,b)=>b-a)[0];
 const portrait=document.createElement('div');
 portrait.className='winner-portrait';portrait.setAttribute('aria-hidden','true');
 const face=document.createElement('img');
 face.src=figure===undefined?'assets/'+(seat===0?'king':art[seat-1])+'.png':emblemPath(figure);
 face.alt='';
 const ribbon=document.createElement('strong');
 ribbon.textContent=seat===0?'Twój stół':game.players[seat].name;
 portrait.append(face,ribbon);table.querySelector('.winner-portrait')?.remove();table.append(portrait);
 const avatar=target.querySelector('.avatar');
 if(avatar?.animate)avatar.animate([{scale:'1'},{scale:'1.42',offset:.45},{scale:'1'}],{duration:720});
 portrait.addEventListener('animationend',event=>{if(event.target===portrait)portrait.remove();});
 const layer=document.createElement('div');
 layer.className='sweep-layer';layer.setAttribute('aria-hidden','true');
 layer.style.left=(x-bounds.left)+'px';layer.style.top=(y-bounds.top)+'px';
 layer.style.setProperty('--dx',(to.left+to.width/2-x)*.8+'px');
 layer.style.setProperty('--dy',(to.top+to.height/2-y)*.8+'px');
 cards.forEach((id,i)=>{
  const flight=document.createElement('div'), rotor=document.createElement('div');
  flight.className='capture-flight';rotor.className='capture-rotor';
  flight.style.setProperty('--spread',((i-(cards.length-1)/2)*17)+'px');
  flight.style.setProperty('--delay',(i*32)+'ms');
  rotor.append(card(id));
  const back=document.createElement('i');back.className='gilt-back';back.textContent='✦';
  rotor.append(back);flight.append(rotor);layer.append(flight);
 });
 table.querySelector('.sweep-layer')?.remove();table.append(layer);
 layer.addEventListener('animationend',event=>{
  if(event.target===layer.lastElementChild && event.animationName==='capture-flight')layer.remove();
 });
}

function decorateResult(end) {
 chime(end?'match':'round');
 const scene=$('victory-scene'), cards=end?[44,45,46,47]:(game.current?.cards||[]);
 scene.replaceChildren();
 $('result').dataset.finish=end?'match':'round';
 cards.forEach((id,i)=>{
  const tile=document.createElement('div');
  tile.className='victory-tile';
  tile.style.setProperty('--angle',((i-(cards.length-1)/2)*13)+'deg');
  tile.style.setProperty('--delay',(i*65)+'ms');
  tile.append(card(id));scene.append(tile);
 });
 if(end)for(let i=0;i<9;i++){
  const lantern=document.createElement('i');lantern.className='victory-lantern';
  lantern.style.left=(5+(i*37)%90)+'%';lantern.style.setProperty('--delay',(i%4*155)+'ms');
  scene.append(lantern);
 }
}
function render({pileChanged=true,deal=false}={}){if(!game)return;$('round-label').textContent=`ROZDANIE ${game.round} / ${game.totalRounds??10}`;$('turn-label').textContent=game.over?'Koniec rozdania':game.turn===0?'Twoja tura':`${game.players[game.turn].name} zagrywa`;$('hand-label').textContent=`TWOJA RĘKA · ${game.players[0].hand.length} kart`;$('score-label').textContent=`${game.players[0].score} pkt karnych · ${game.players[0].wins??0} wygranych`;
 $('match-scores').innerHTML=game.players.map((p,i)=>`<tr class="${!game.over&&game.turn===i?'current-player':''}"><th scope="row">${escapeHTML(p.name)}${i===0?' ('+escapeHTML(uiText('Ty'))+')':''}</th><td>${p.score}</td><td>${p.wins??0}</td></tr>`).join('');
 $('opponents').innerHTML=game.players.slice(1).map((p,i)=>`<div class="seat ${['left','top','right'][i]} ${!game.over&&game.turn===i+1?'active':''}"><img class="avatar" src="assets/${art[i]}.png" alt=""><div class="seat-info"><strong>${escapeHTML(p.name)}</strong><small>${p.hand.length} kart</small><span class="seat-score">${p.score} pkt · ${p.wins??0} wygr.</span></div></div>`).join('');
 $('pile-owner').textContent=game.current?`Zagrał: ${game.players[game.leader].name}`:`Stół przejmuje: ${game.players[game.leader].name}`;$('pile-title').textContent=game.current?`DO PRZEBICIA · ${game.current.name}`:'NOWY STÓŁ';const pile=$('pile'), capture=game.capture;
 if(!deal && capture && capture.sequence>Number(pile.dataset.capture||0))sweepTable(capture.cards,capture.seat);
 pile.dataset.capture=String(capture?.sequence??0);
 const pileKey=JSON.stringify([game.round,game.leader,game.current?.cards||[]]);if(pileChanged&&(deal||$('pile').dataset.cards!==pileKey)){const previous=JSON.parse($('pile').dataset.cards||'null');
 if(!capture && !deal && !game.current && previous && previous[0]===game.round && previous[1]===game.leader)sweepTable(previous[2],game.leader);
 $('pile').dataset.cards=pileKey;$('pile').replaceChildren();if(game.current)game.current.cards.forEach((c,index)=>$('pile').append(playedCard(c,index)));else $('pile').innerHTML='<span class="empty-pile">Wybierz swój układ</span>';const origin=game.leader===0?$('hand'):$('opponents').children[game.leader-1];
 const source=origin.getBoundingClientRect(),target=$('pile').getBoundingClientRect();
 $('pile').style.setProperty('--from-x',(source.left+source.width/2-target.left-target.width/2)+'px');
 $('pile').style.setProperty('--from-y',(source.top+source.height/2-target.top-target.height/2)+'px');$('pile').classList.remove('fly');void $('pile').offsetWidth;$('pile').classList.add('fly');}
 const hand=$('hand');hand.classList.toggle('short-hand',game.players[0].hand.length<=12);hand.classList.toggle('deal',deal);const handKey=JSON.stringify(game.players[0].hand);if(deal||hand.dataset.cards!==handKey){hand.dataset.cards=handKey;hand.replaceChildren();game.players[0].hand.forEach((c,i)=>{const node=card(c,true);node.style.setProperty('--i',i);node.addEventListener('click',()=>{if(!human())return;if(selected.has(c))selected.delete(c);else if(selected.size<5)selected.add(c);else return feedback('Możesz wybrać maksymalnie 5 kart.',true);controls();if(selected.size&&!evaluate([...selected]))feedback('Dobierz karty do pary, trójki lub układu pięciu kart.');else if(selected.size&&game.current&&!beats(evaluate([...selected]),game.current))feedback('Ten układ nie przebija kart na stole.',true);else feedback(selected.size?`Wybrano: ${[...selected].map(label).join(' ')}.`:game.message);});hand.append(node);});}feedback(game.message);controls();requestAnimationFrame(fitHand);}
function feedback(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error);}
function beginDeal(){dealing=true;selected.clear();render({deal:true});clearTimeout(dealTimer);dealTimer=setTimeout(()=>{dealing=false;$('hand').classList.remove('deal');controls();schedule();},1100);}
function matchOptions(prefix){const totalRounds=Number($(prefix+'-rounds').value),botMode=$(prefix+'-bot-mode').value;if(!Number.isInteger(totalRounds)||totalRounds<1||totalRounds>50){$(prefix+'-rounds').reportValidity();throw Error('Wybierz od 1 do 50 rozdań.');}return {totalRounds,botMode};}
function start(count){const options=matchOptions('local');$('local-error').textContent='';onlineRoom=null;clearTimeout(pollTimer);$('online').hidden=true;stop();clearTimeout(dealTimer);game=new Game(count,Math.random,options);game.players[0].name=uiText("Ty");if(game.leader===0)game.message=game.message.replace(/^Ty /,game.players[0].name+" ");paused=false;$('welcome').hidden=true;$('game').hidden=false;for(const d of document.querySelectorAll('dialog[open]'))d.close();beginDeal();}
function schedule(){stop();if(onlineRoom)return;if(!game||game.over||paused||dealing||game.turn===0||document.hidden)return;timer=setTimeout(()=>{if(!game||paused||document.hidden)return;const index=game.turn;try{const c=game.botChoice(index),previous=game.current;if(c)game.play(index,c.cards);else game.pass(index);render({pileChanged:game.current!==previous});if(game.over)showResult();else schedule();}catch(e){feedback(e.message,true);}},850);}
function action(kind){if(!human())return;if(onlineRoom){roomAction(kind,{cards:[...selected]}).catch(e=>feedback(e.message,true));return;}try{const before=game.current;if(kind==='play')game.play(0,[...selected]);else game.pass(0);selected.clear();render({pileChanged:before!==game.current});if(game.over)showResult();else schedule();}catch(e){feedback(e.message,true);}}
function showResult(){stop();const end=game.round===(game.totalRounds??10);const ranking=game.players.map((p,i)=>({...p,index:i})).sort((a,b)=>a.score-b.score);const tied=ranking.filter(p=>p.score===ranking[0].score);$('result-subtitle').textContent=end?'KONIEC MECZU':`ROZDANIE ${game.round} ZAKOŃCZONE`;$('result-title').textContent=end?(tied.length>1?'Remis na pierwszym miejscu':ranking[0].index===0?'Wygrywasz mecz!':`${ranking[0].name} wygrywa mecz`):(game.winner===0?'Wygrywasz rozdanie!':`${game.players[game.winner].name} wygrywa`);$('scores').innerHTML=ranking.map(p=>`<div class="score-row ${end?p.score===ranking[0].score?'winner':'':p.index===game.winner?'winner':''}"><span>${escapeHTML(p.name)}</span><span>${p.score} pkt karnych<br><small>+${p.lastPenalty??0} w rozdaniu · ${p.wins??0} wygranych</small></span></div>`).join('');$('next').textContent=end?'Nowy mecz':'Następne rozdanie';if(onlineRoom){$('next').disabled=!onlineRoom.host;$('next').textContent=onlineRoom.host?(end?'Wróć do pokoju':'Następne rozdanie'):'Czekamy na gospodarza';}else $('next').disabled=false;if(!$('result').open){decorateResult(end);$('result').showModal();}controls();}
function menu(){if(onlineRoom){for(const d of document.querySelectorAll('dialog[open]'))d.close();$('game').hidden=true;$('online').hidden=false;game=null;paused=false;renderRoom();return;}stop();clearTimeout(dealTimer);game=null;selected.clear();paused=false;dealing=false;for(const d of document.querySelectorAll('dialog[open]'))d.close();$('game').hidden=true;$('welcome').hidden=false;document.querySelector('[data-start]').focus();}
document.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>{try{start(+b.dataset.start);}catch(e){$('local-error').textContent=e.message;}});document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());$('welcome-rules').onclick=()=>$('rules').showModal();$('play').onclick=()=>action('play');$('pass').onclick=()=>action('pass');$('menu').onclick=()=>{if(onlineRoom){menu();return;}paused=true;stop();$('quit-confirm').hidden=true;$('pause').showModal();controls();};$('resume').onclick=()=>$('pause').close();$('pause').addEventListener('close',()=>{if(game){paused=false;controls();schedule();}});$('pause-rules').onclick=()=>$('rules').showModal();$('quit').onclick=()=>$('quit-confirm').hidden=false;$('quit-yes').onclick=menu;$('result-menu').onclick=menu;$('result').addEventListener('cancel',e=>e.preventDefault());$('next').onclick=()=>{if(!game)return;if(onlineRoom){roomAction('next').catch(onlineError);return;}const count=game.players.length;$('result').close();if(game.round===(game.totalRounds??10))start(count);else{game.nextRound();beginDeal();}};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else feedback('Ta przeglądarka nie obsługuje pełnego ekranu.');}catch{feedback('Pełny ekran nie jest dostępny w tej przeglądarce.');}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else schedule();});document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target===document.body&&human())action('play');});
// Optional browser agent API. Uses the same actions and state as the visible game.
const context=document.modelContext;if(context?.registerTool){const controller=new AbortController();for(const tool of [
{name:'read_poker_state',description:'Read this game: visible hand, current play, turn and scores. Opponent hands stay hidden.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>game?{round:game.round,turn:game.turn,current:game.current,hand:game.players[0].hand.map(c=>({id:c,label:label(c)})),players:game.players.map(p=>({name:p.name,cards:p.hand.length,score:p.score})),over:game.over}:{screen:'menu'}},
{name:'start_poker_match',description:'Start a new match from the main menu with 3 or 4 players including the human.',inputSchema:{type:'object',properties:{players:{type:'integer',enum:[3,4]}},required:['players'],additionalProperties:false},annotations:{readOnlyHint:false},execute:input=>{if(game)throw Error('A match is already active.');if(!input||![3,4].includes(input.players))throw Error('Choose 3 or 4 players.');start(input.players);return{started:true,players:input.players};}}
]){try{Promise.resolve(context.registerTool(tool,{signal:controller.signal})).catch(()=>{});}catch{}}window.addEventListener('pagehide',()=>controller.abort(),{once:true});}

function onlineError(e){$('online-message').textContent=e.message||String(e);if(game)feedback(e.message||String(e),true);}
async function request(path,body){const r=await fetch('/api'+path,{method:body===undefined?'GET':'POST',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),credentials:'same-origin'});let data;try{data=await r.json();}catch{throw Error('Nie udało się połączyć z serwerem. Spróbuj ponownie.');}if(!r.ok)throw Object.assign(Error(data.error||'Błąd serwera.'),{status:r.status});return data;}
async function showOnline(){
 if (location.hostname==='rafalk1987.github.io') {
  const destination = new URL('https://tajski-poker.rafal-klodos-tajski-poker.workers.dev/');
  const room = new URL(location.href).searchParams.get('room');
  if (room && /^[A-Z2-9]{10}$/i.test(room)) destination.searchParams.set('room',room.toUpperCase());
  else destination.searchParams.set('online','1');
  if (document.documentElement.lang) destination.searchParams.set('lang', document.documentElement.lang);
  location.assign(destination.href);
  return;
 }
 stop();clearTimeout(dealTimer);dealing=false;paused=false;game=null;$('welcome').hidden=true;$('game').hidden=true;$('online').hidden=false;$('online-message').textContent='Łączenie…';try{const data=await request('/me');if(!data.mandatoryHandStrength)throw Error('Serwer pokoju wymaga aktualizacji do wersji z obowiązkową siłą ręki. Trening jest dostępny w menu.');me=data;$('auth-panel').hidden=!!data.user;$('lobby-panel').hidden=!data.user;$('room-panel').hidden=true;$('auth-form').hidden=data.authMode!=='password';$('online-message').textContent='';if(data.user){$('nickname').value=data.user.name;if(onlineRoom){renderRoom();queuePoll();}else await recentRooms();}}catch(e){onlineError(e);}}
async function recentRooms(){const data=await request('/rooms');const box=$('recent-rooms');box.replaceChildren();for(const r of data.rooms.filter(r=>r.status!=='closed')){const b=document.createElement('button');b.className='outline';b.textContent=`Wróć do stołu ${r.code}`;b.onclick=()=>acceptRoom(r);box.append(b);}}
function renderRoom(){if(!onlineRoom)return;const settings=$('room-settings');if(settings.dataset.room!==onlineRoom.code){settings.dataset.room=onlineRoom.code;$('room-rounds').value=onlineRoom.totalRounds??10;$('room-bot-mode').value=onlineRoom.botMode??'classic';}settings.hidden=!onlineRoom.host||onlineRoom.status!=='waiting';$('room-details').textContent=`${onlineRoom.totalRounds??10} rozdań · boty ${onlineRoom.botMode==='expert'?'ekspert':onlineRoom.botMode==='adaptive'?'adaptacyjne':'klasyczne'}`;$('room-details').textContent+=' · minimum '+(onlineRoom.capacity===3?9:7)+' pkt na rękę';$('lobby-panel').hidden=true;$('room-panel').hidden=false;$('room-title').textContent=onlineRoom.code;$('room-members').replaceChildren();for(let i=0;i<onlineRoom.capacity;i++){const div=document.createElement('div');div.className='member';div.textContent=onlineRoom.members[i]?`${i+1}. ${onlineRoom.members[i].name}${onlineRoom.members[i].host?' · '+uiText('gospodarz'):''}${onlineRoom.members[i].bot?' · '+uiText('komputer'):''}`:`${i+1}. ${uiText('Wolne miejsce')}`;if(!onlineRoom.members[i])div.classList.add('muted');$('room-members').append(div);}$('room-hint').textContent=onlineRoom.status==='playing'?'Mecz trwa. Wyjście z pokoju kończy go dla wszystkich.':'Zbierz pełną ekipę lub zaproś co najmniej jedną osobę i uzupełnij wolne miejsca botami.';$('room-start').textContent=onlineRoom.status==='playing'?'Wróć do meczu':'Rozpocznij mecz';const missing=onlineRoom.capacity-onlineRoom.members.length;$('room-bots').hidden=onlineRoom.status!=='waiting'||!onlineRoom.host||missing===0;$('room-bots').disabled=onlineRoom.members.length<2;$('room-bots').textContent=`Uzupełnij botami (${missing}) i rozpocznij`;$('room-start').disabled=onlineRoom.status==='waiting'&&(!onlineRoom.host||onlineRoom.members.length!==onlineRoom.capacity);}
function acceptRoom(r,force=true){const newDeal=!!r.game && (!onlineRoom?.game || onlineRoom.game.round!==r.game.round);const wasPlaying=!!onlineRoom?.game;const changed=!onlineRoom||onlineRoom.version!==r.version;onlineRoom=r;if(r.status==='closed'){onlineRoom=null;game=null;for(const d of document.querySelectorAll('dialog[open]'))d.close();showOnline().then(()=>onlineError(Error('Pokój został zamknięty. Możesz utworzyć nowy.')));return;}renderRoom();if(r.game&&(force||!$('game').hidden||!wasPlaying)){
 if(changed||force){const n=r.members.length,seat=r.seat,rotate=i=>i<0?i:(i-seat+n)%n;const players=Array.from({length:n},(_,i)=>{const p=r.game.players[(i+seat)%n];return {...p,hand:p.hand||Array(p.count).fill(null)};});game={...r.game,capture:r.game.capture?{...r.game.capture,seat:rotate(r.game.capture.seat)}:null,players,turn:rotate(r.game.turn),leader:rotate(r.game.leader),winner:rotate(r.game.winner)};selected=new Set([...selected].filter(c=>players[0].hand.includes(c)));$('welcome').hidden=true;$('online').hidden=true;$('game').hidden=false;render({deal:newDeal});if(game.over){const key=r.code+':'+game.round;if(seenResult!==key||force){seenResult=key;showResult();}}else{seenResult='';$('result').close();}}
 }else if(!r.game){seenResult='';game=null;$('result').close();$('game').hidden=true;$('online').hidden=false;}queuePoll();}
function queuePoll(){clearTimeout(pollTimer);if(onlineRoom)pollTimer=setTimeout(poll,1500);}
async function poll(){if(!onlineRoom)return;if(onlineBusy||fetching||document.hidden){queuePoll();return;}fetching=true;const c=onlineRoom.code;try{const r=await request('/rooms/'+c);if(onlineRoom?.code===c){$('online-message').textContent='';acceptRoom(r,false);}}catch(e){onlineError(e);}finally{fetching=false;queuePoll();}}
async function roomAction(action,extra={}){if(onlineBusy||!onlineRoom)return;onlineBusy=true;controls();try{const r=await request('/rooms/'+onlineRoom.code+'/'+action,{version:onlineRoom.version,...extra});selected.clear();acceptRoom(r);}catch(e){if(e.status===409)queuePoll();throw e;}finally{onlineBusy=false;controls();}}
$('online-open').onclick=showOnline;$('online-back').onclick=()=>{if(onlineRoom){onlineError(Error('Najpierw opuść pokój albo wróć do meczu.'));return;}$('online').hidden=true;$('welcome').hidden=false;};
$('auth-form').onsubmit=async e=>{e.preventDefault();const validation=showAuthValidation();if(!validation.valid){$(validation.loginError?'login':'password').focus();return;}const buttons=e.currentTarget.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);try{await request('/auth/'+(e.submitter?.value||'login'),{login:validation.login,password:$('password').value});$('password').value='';$('password').type='password';$('toggle-password').textContent='Pokaż hasło';$('toggle-password').setAttribute('aria-pressed','false');clearAuthValidation();await showOnline();}catch(err){onlineError(err);}finally{buttons.forEach(b=>b.disabled=false);}};
$('profile-form').onsubmit=async e=>{e.preventDefault();try{await request('/profile',{name:$('nickname').value});$('online-message').textContent='Pseudonim zapisany.';}catch(err){onlineError(err);}};
async function ensureProfile(){await request('/profile',{name:$('nickname').value});}
document.querySelectorAll('[data-create]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await ensureProfile();acceptRoom(await request('/rooms',{capacity:+b.dataset.create}));}catch(e){onlineError(e);}finally{b.disabled=false;}});
$('join-form').onsubmit=async e=>{e.preventDefault();try{await ensureProfile();acceptRoom(await request('/rooms/'+$('room-code').value.trim().toUpperCase()+'/join',{}));}catch(err){onlineError(err);}};
async function startRoom(fillBots=false){try{await roomAction('start',{fillBots,...matchOptions('room')});}catch(e){onlineError(e);}}
$('room-bots').onclick=()=>startRoom(true);
$('room-start').onclick=()=>{if(onlineRoom?.game)acceptRoom(onlineRoom);else startRoom();};
$('room-leave').onclick=async()=>{if(!onlineRoom)return;if(onlineRoom.status==='playing'&&!confirm(uiText('Opuszczenie pokoju kończy mecz dla wszystkich. Kontynuować?')))return;try{await request('/rooms/'+onlineRoom.code+'/leave',{version:onlineRoom.version});onlineRoom=null;game=null;clearTimeout(pollTimer);await showOnline();}catch(e){onlineError(e);}};
$('copy-invite').onclick=async()=>{const link=new URL(location.href);link.hash='';link.search='';link.searchParams.set('room',onlineRoom.code);try{await navigator.clipboard.writeText(link.href);$('online-message').textContent='Link skopiowany — wyślij go znajomym.';}catch{$('online-message').textContent=link.href;}};
$('logout').onclick=async()=>{try{await request('/auth/logout',{});await showOnline();}catch(e){onlineError(e);}};
const invited=new URL(location.href).searchParams.get('room');if(invited){$('room-code').value=invited.toUpperCase();showOnline();}

if(new URL(location.href).searchParams.has('online'))showOnline();

function showAuthValidation(only){const result=validateCredentials($('login').value,$('password').value);for(const field of ['login','password']){if(only&&only!==field)continue;const error=result[field+'Error'];$(field+'-error').textContent=error;$(field).setAttribute('aria-invalid',String(!!error));}return result;}
function clearAuthValidation(){for(const field of ['login','password']){$(field+'-error').textContent='';$(field).removeAttribute('aria-invalid');}}
for(const field of ['login','password']){$(field).addEventListener('blur',()=>showAuthValidation(field));$(field).addEventListener('input',()=>{if($(field).hasAttribute('aria-invalid'))showAuthValidation(field);});}
$('toggle-password').onclick=()=>{const show=$('password').type==='password';$('password').type=show?'text':'password';$('toggle-password').textContent=show?'Ukryj hasło':'Pokaż hasło';$('toggle-password').setAttribute('aria-pressed',String(show));};
