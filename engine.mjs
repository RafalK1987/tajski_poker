export const suits=['♣','♦','♠','♥'];
export const rank=c=>Math.floor(c/4)+3;
export const suit=c=>c%4;
export const label=c=>({11:'J',12:'Q',13:'K',14:'A',15:'2'}[rank(c)]||String(rank(c)))+suits[suit(c)];
const cmp=(a,b)=>{for(let i=0;i<Math.min(a.length,b.length);i++)if(a[i]!==b[i])return a[i]-b[i];return a.length-b.length;};
export function evaluate(input){
 if(!Array.isArray(input)||new Set(input).size!==input.length||input.some(c=>!Number.isInteger(c)||c<0||c>51))return null;
 const cards=[...input].sort((a,b)=>a-b),n=cards.length;if(![1,2,3,5].includes(n))return null;
 const groups=new Map();for(const c of cards)groups.set(rank(c),[...(groups.get(rank(c))||[]),c]);
 const highest=cards[n-1],top=[rank(highest),suit(highest)];
 if(n===1)return {cards,n,cat:0,tie:top,name:'Pojedyncza karta'};
 if(n<5)return groups.size===1?{cards,n,cat:0,tie:top,name:n===2?'Para':'Trójka'}:null;
 const flush=cards.every(c=>suit(c)===suit(cards[0]));
 const straight=groups.size===5&&cards.every((c,i)=>rank(c)===rank(cards[0])+i);
 const quad=[...groups].find(([r,c])=>c.length===4),triple=[...groups].find(([r,c])=>c.length===3);
 let cat,tie,name;
 if(flush&&straight){cat=5;tie=top;name='Poker';}
 else if(quad){const kick=cards.find(c=>rank(c)!==quad[0]);cat=4;tie=[quad[0],Math.max(...quad[1].map(suit)),rank(kick),suit(kick)];name='Kareta + karta';}
 else if(triple&&groups.size===2){cat=3;tie=[triple[0],Math.max(...triple[1].map(suit)),[...groups.keys()].find(r=>r!==triple[0])];name='Full';}
 else if(flush){cat=2;tie=[...cards].reverse().flatMap(c=>[rank(c),suit(c)]);name='Kolor';}
 else if(straight){cat=1;tie=top;name='Strit';}else return null;
 return {cards,n,cat,tie,name};
}
export const compare=(a,b)=>a.cat-b.cat||cmp(a.tie,b.tie);
export const beats=(a,b)=>!!a&&!!b&&a.n===b.n&&compare(a,b)>0;
export function combinations(hand,n){const out=[];function walk(start,chosen){if(chosen.length===n){const c=evaluate(chosen);if(c)out.push(c);return;}for(let i=start;i<=hand.length-(n-chosen.length);i++)walk(i+1,[...chosen,hand[i]]);}walk(0,[]);return out;}
export function choose(hand,current){const options=(current?[current.n]:[5,3,2,1]).flatMap(n=>combinations(hand,n)).filter(c=>!current||beats(c,current));return options.sort((a,b)=>(a.n===hand.length?-1:0)-(b.n===hand.length?-1:0)||(!current?b.n-a.n:0)||compare(a,b))[0]||null;}
export function handStrength(hand) {
 return hand.reduce((sum, card) => sum + Math.max(0, rank(card) - 10), 0);
}

function dealHands(count, random) {
 const size = 48 / count;
 const minimum = Math.ceil(size * 7 / 13);
 for (let attempt = 0; attempt < 1000; attempt++) {
  const deck = Array.from({length: 52}, (_, card) => card);
  for (let i = deck.length - 1; i > 0; i--) {
   const j = Math.floor(random() * (i + 1));
   [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const hands = Array.from({length: count}, (_, seat) =>
   Array.from({length: size}, (_, index) => deck[index * count + seat]));
  if (hands.every(hand => handStrength(hand) >= minimum)) {
   return {hands, hidden: deck.slice(48)};
  }
 }
 throw Error('Nie udało się rozdać kart. Spróbuj ponownie.');
}

export class Game {
 constructor(count,random=Math.random,options={}){const totalRounds=options.totalRounds??10;if(!Number.isInteger(totalRounds)||totalRounds<1||totalRounds>50)throw Error('Wybierz od 1 do 50 rozdań.');if(options.botMode!==undefined&&!['classic','adaptive','expert'].includes(options.botMode))throw Error('Wybierz poprawny tryb botów.');this.totalRounds=totalRounds;this.botMode=options.botMode??'classic';this.observations=[];if(![3,4].includes(count))throw Error('Wybierz 3 lub 4 graczy.');this.random=random;this.players=Array.from({length:count},(_,i)=>({name:i?'Bot '+i:'Ty',hand:[],score:0,wins:0,lastPenalty:0}));this.round=0;this.nextRound();}
 nextRound(){if(this.round>=(this.totalRounds??10))throw Error('Mecz zakończony.');const deal=dealHands(this.players.length,this.random);
  this.round++;this.capture=null;this.over=false;this.winner=-1;this.passes=0;
  this.players.forEach((player,seat)=>{player.hand=deal.hands[seat].sort((a,b)=>a-b);});
  this.hidden=deal.hidden;const lowest=Math.min(...this.players.flatMap(p=>p.hand));this.leader=this.players.findIndex(p=>p.hand.includes(lowest));this.players[this.leader].hand=this.players[this.leader].hand.filter(c=>c!==lowest);this.current=evaluate([lowest]);if(this.botMode==="expert")this.history=[{seat:this.leader,cards:[lowest]}];this.turn=(this.leader+1)%this.players.length;this.message=`${this.players[this.leader].name} rozpoczyna kartą ${label(lowest)}.`;}
 observe(index,n,passed){this.observations??=[];this.observations[index]??={};const stat=this.observations[index][n]??={plays:0,passes:0};stat[passed?'passes':'plays']++;}
 botChoice(index){if(this.botMode==="expert")return expertChoices(this,index)[0]??null;return this.botMode==='adaptive'?chooseAdaptive({hand:this.players[index].hand,current:this.current,seat:index,counts:this.players.map(p=>p.hand.length),observations:this.observations||[]}):choose(this.players[index].hand,this.current);}
 play(index,cards){if(this.over||index!==this.turn)throw Error('Poczekaj na swoją turę.');if(!Array.isArray(cards)||!cards.length)throw Error('Zaznacz karty do zagrania.');if(cards.some(c=>!this.players[index].hand.includes(c)))throw Error('Nie masz tych kart.');const combo=evaluate(cards);if(!combo)throw Error('Wybierz jedną kartę, parę, trójkę lub układ pięciu kart.');if(this.current&&!beats(combo,this.current))throw Error('Zagraj silniejszy układ o tej samej liczbie kart.');if(this.history)this.history.push({seat:index,cards:[...cards]});if(this.current)this.observe(index,this.current.n,false);this.players[index].hand=this.players[index].hand.filter(c=>!cards.includes(c));this.current=combo;this.leader=index;this.passes=0;this.message=`${this.players[index].name}: ${combo.name.toLowerCase()} — ${cards.map(label).join(' ')}.`;if(!this.players[index].hand.length){this.over=true;this.winner=index;this.players[index].wins=(this.players[index].wins??0)+1;this.players.forEach(p=>{p.lastPenalty=p.hand.length;p.score+=p.hand.length;});}else this.turn=(index+1)%this.players.length;}
 pass(index){if(this.over||index!==this.turn)throw Error('Poczekaj na swoją turę.');if(!this.current)throw Error('Przejmujesz stół — zagraj dowolny poprawny układ.');if(this.history)this.history.push({seat:index,cards:[]});this.observe(index,this.current.n,true);this.passes++;this.message=`${this.players[index].name} pasuje.`;if(this.passes>=this.players.length-1){this.capture={sequence:(this.capture?.sequence??0)+1,seat:this.leader,cards:[...this.current.cards]};this.current=null;this.passes=0;this.turn=this.leader;this.message=`${this.players[this.turn].name} przejmuje stół.`;}else this.turn=(index+1)%this.players.length;}
}

// Empirical opponent model: only public responses (plays/passes), no opponent hands.
// Laplace smoothing prevents one observed pass from dominating the decision.
export function chooseAdaptive({hand,current,seat,counts,observations=[]}){
 const options=(current?[current.n]:[5,3,2,1]).flatMap(n=>combinations(hand,n)).filter(c=>!current||beats(c,current));
 if(!options.length)return null;
 const finishing=options.find(c=>c.n===hand.length);if(finishing)return finishing;
 const threats=counts.some((n,i)=>i!==seat&&n<=2);
 const groups=new Map();for(const c of hand)groups.set(rank(c),(groups.get(rank(c))||0)+1);
 const utility=c=>{
  const remaining=hand.filter(x=>!c.cards.includes(x));
  const brokenPairs=[...groups].filter(([r,n])=>n>=2&&c.cards.some(x=>rank(x)===r)&&remaining.some(x=>rank(x)===r)).length;
  const strength=c.cat*14+c.tie[0];
  let responseWeakness=0;
  for(let i=0;i<counts.length;i++)if(i!==seat){const st=observations[i]?.[c.n]||{plays:0,passes:0};responseWeakness+=(st.passes+1)/(st.plays+st.passes+2);}
  responseWeakness/=Math.max(1,counts.length-1);
  // Learn which sizes opponents tend to pass; preserve groups unless under pressure.
  return c.n*5+(!current?responseWeakness*14:0)-brokenPairs*3+(threats?strength*.6:-strength*.18);
 };
 let best=options[0],score=utility(best);
 for(let i=1;i<options.length;i++){const v=utility(options[i]);if(v>score||(v===score&&compare(options[i],best)<0)){best=options[i];score=v;}}
 return best;
}

// Rank legal plays using only the acting hand and public observations.
export function expertChoices(game, seat) {
 const hand = game.players[seat].hand;
 const opponents = game.players.flatMap((p,i) => i===seat ? [] : [p.hand.length]);
 const candidates = (game.current ? [game.current.n] : [5,3,2,1])
   .flatMap(n => combinations(hand,n)).filter(c => !game.current || beats(c,game.current));
 const winning = candidates.find(c => c.n === hand.length);
 if (winning) return [winning];
 const known = new Set([...hand,...(game.history || []).flatMap(event => event.cards)]);
 const byRank = Array.from({length:16}, (_,r) => hand.filter(c=>rank(c)===r).length);
 const nextSeat = (seat+1)%game.players.length;
 // For a small hand, find the fewest legal leads needed to empty the remainder.
 // Anchor each partition on its lowest bit to avoid counting permutations.
 const bit = new Map(hand.map((card,i)=>[card,1<<i]));
 const maskOf = cards => cards.reduce((mask,x)=>mask|bit.get(x),0);
 const partitions = new Map([[0,0]]);
 const groupsByFirst = hand.map(()=>[]);
 if(hand.length<=12) {
   for(const size of [5,3,2,1]) for(const combo of combinations(hand,size)) {
     const mask=maskOf(combo.cards);
     groupsByFirst[hand.indexOf(combo.cards[0])].push(mask);
   }
 }
 function minLeads(mask) {
   if(partitions.has(mask)) return partitions.get(mask);
   const first=31-Math.clz32(mask & -mask);
   let best=hand.length;
   for(const group of groupsByFirst[first]) if((group & mask)===group) {
     best=Math.min(best,1+minLeads(mask^group));
     if(best===1) break;
   }
   partitions.set(mask,best);
   return best;
 }
 function score(c) {
   const rest = hand.filter(card=>!c.cards.includes(card));
   const splits = new Set(rest.filter(x=>byRank[rank(x)]>1 && c.cards.some(y=>rank(y)===rank(x))).map(rank)).size;
   const safeSingle = c.n===1 && Array.from({length:51-c.cards[0]},(_,i)=>c.cards[0]+1+i).every(x=>known.has(x));
   const immediateRisk = opponents.includes(c.n) && !safeSingle;
   const response = game.observations?.[nextSeat]?.[c.n];
   const weakness = response ? (1+response.passes)/(2+response.passes+response.plays) : .5;
   const plan = hand.length<=12 ? -minLeads(maskOf(rest))*13 : 0;
   return plan + c.n*5 - splits*4 + weakness*3 - (immediateRisk?16:0)
     + (opponents.some(n=>n<=2)?(c.cat*14+c.tie[0])*.65:-(c.cat*14+c.tie[0])*.20) + (safeSingle?5:0);
 }
 const shortlist = candidates.map(combo=>({combo,value:score(combo)}))
   .sort((a,b)=>b.value-a.value || compare(a.combo,b.combo)).slice(0,6).map(item=>item.combo);
 // Sample unseen cards, including the four cards set aside. Each candidate
 // faces identical samples, and simulations never access a real rival hand.
 if(shortlist.length<2 || opponents.reduce((a,b)=>a+b,hand.length)>18) return shortlist;
 const unseen=Array.from({length:52},(_,i)=>i).filter(i=>!known.has(i));
 if(unseen.length!==opponents.reduce((a,b)=>a+b,4)) return shortlist;
 const costs=shortlist.map(()=>0);
 let seed=hand.reduce((v,c)=>Math.imul(v,31)+c,seat+1)>>>0;
 for(let sample=0;sample<8;sample++){
   const pool=[...unseen];
   for(let i=pool.length-1;i>0;i--){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0;
     const j=Math.floor(seed/4294967296*(i+1));
     [pool[i],pool[j]]=[pool[j],pool[i]];
   }
   const hands=game.players.map((p,i)=>i===seat?hand:pool.splice(0,p.hand.length));
   for(const [index,first] of shortlist.entries()){
     const remaining=hands.map(h=>[...h]);
     let turn=seat, lead=seat, passes=0, table=null, move=first;
     for(;;){
       if(move){
         remaining[turn]=remaining[turn].filter(c=>!move.cards.includes(c));
         if(!remaining[turn].length) break;
         table=move;lead=turn;passes=0;
       }else passes++;
       turn=(turn+1)%hands.length;
       if(passes===hands.length-1){turn=lead;table=null;passes=0;}
       move=choose(remaining[turn],table);
     }
     costs[index]+=remaining[seat].length;
   }
 }
 return shortlist.map((combo,i)=>({combo,cost:costs[i]})).sort((a,b)=>a.cost-b.cost).map(item=>item.combo);
}
