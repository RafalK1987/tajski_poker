import {messages} from './translations.mjs?v=3.5.0';

const languages = ['pl','en','es','pt','fr','de','zh-Hans','th'];
function supported(tag) {
  const base = String(tag).toLowerCase().split('-')[0];
  return base === 'zh' ? 'zh-Hans' : languages.includes(base) ? base : null;
}
const url = new URL(location.href);
const explicit = supported(url.searchParams.get('lang'));
let saved;
try { saved = supported(localStorage.getItem('royal-language')); } catch {}
const language = explicit || saved || [...navigator.languages].map(supported).find(Boolean) || 'en';
const column = languages.indexOf(language)-1;
const lookup = key => messages[key]?.[column] ?? key;
document.documentElement.lang = language;
const picker = document.getElementById('language');
function remember(value) {
  try { localStorage.setItem('royal-language',value); } catch {}
}
if (explicit) remember(explicit);
if (picker) {
  picker.value = language;
  picker.addEventListener('change', () => {
    remember(picker.value);
    url.searchParams.set('lang',picker.value);
    location.replace(url.href);
  });
}
const hands = ['Pojedyncza karta','Para','Trójka','Strit','Kolor','Full','Kareta + karta','Poker'];
function handName(value) {
  const key = hands.find(item => item.toLowerCase() === value.toLowerCase());
  return key === 'Poker' ? lookup('@straightflush') : key ? lookup(key) : value;
}
const templates = Object.keys(messages).filter(key => key.includes('{0}')).map(key => {
  const parts = key.split(/\{\d+\}/).map(piece => piece.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  return [new RegExp('^'+parts.join('(.+?)')+'$','u'),key];
});
const skip = 'script,style,#language,.card,#gallery-name,#opponents strong,#room-title,#room-members,#scores .score-row>span:first-child,.winner-portrait strong,#match-scores th';
function translate(value) {
  if (Object.hasOwn(messages,value)) return lookup(value);
  const move = /^(.+): (.+) — (.+)\.$/.exec(value);
  if (move) return move[1]+': '+handName(move[2])+' — '+move[3]+'.';
  for (const [pattern,key] of templates) {
    const match = pattern.exec(value);
    if (match) return lookup(key).replace(/\{(\d+)\}/g,(_,n) => {
      const arg = match[Number(n)+1];
      if (key.includes('boty {1}') && n==='1') return lookup(arg[0].toUpperCase()+arg.slice(1));
      return key.startsWith('DO PRZEBICIA') ? handName(arg) : arg;
    });
  }
  return value;
}
if (column >= 0) {
  window.royalLocale = {gallery:(card,motif)=>card+' · '+lookup(motif)};
  window.royalLocale.text = lookup;
  const rules = [...document.querySelectorAll('.rules-grid p:not(.ranks)')];
  ['@goal','@minimum','@suits','@plays','@beat','@start'].forEach((key,i)=>{if(rules[i]) rules[i].textContent=lookup(key);});
  for (const [selector,key] of [['#login-hint','@loghint'],['#password-hint','@passhint'],['#auth-form>p:last-child','@newaccount'],['#privacy-copy','@privacy'],['#deletion-copy','@delete']]) {
    const target=document.querySelector(selector); if(target) target.textContent=lookup(key);
  }
  function localize(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.parentElement || node.parentElement.closest(skip)) return;
      const trimmed=node.data.trim();
      if (!trimmed) return;
      const translated=translate(trimmed);
      if (translated!==trimmed) node.data=node.data.replace(trimmed,()=>translated);
    } else if (node.nodeType === Node.ELEMENT_NODE && !node.closest(skip)) {
      for (const attribute of ['placeholder','aria-label']) {
        if (node.hasAttribute(attribute)) node.setAttribute(attribute,translate(node.getAttribute(attribute)));
      }
      for (const child of node.childNodes) localize(child);
    }
  }
  localize(document.body);
  document.title=lookup(document.title);
  new MutationObserver(records=>{
    for (const record of records) for (const node of record.addedNodes) localize(node);
  }).observe(document.body,{subtree:true,childList:true});
}
