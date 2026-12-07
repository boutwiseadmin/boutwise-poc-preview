import {t,locale,currentLanguage,applyLanguage,setLanguage,sideLabel,reasonLabel} from './i18n.js';
import {ENTRIES,replay,validateBackup} from './core.js';
import {openDB,all,put,mergeBackup,latestBackup} from './db.js';
const $=id=>document.getElementById(id);let bouts=[],selected=null,busy=false,ready=false,activeFencer='Fencer A';
const channel='BroadcastChannel'in window?new BroadcastChannel('boutwise'):null;
let saveKey='正在读取本机数据…',savedTime=null;
function status(key){saveKey=key;$('save').textContent=t(key)+(key==='已保存到本机'?' · '+savedTime.toLocaleTimeString(locale()):'')}
function refreshStatus(){status(saveKey)}
let lastError=null;function error(e){lastError=e;$('error').textContent=t(e.message||String(e))}
function lock(v){busy=v;document.querySelectorAll('button,select,input').forEach(el=>el.disabled=v||!ready)}
async function action(fn){if(busy||!ready)return;lock(true);lastError=null;$('error').textContent='';status('正在保存…请等到“已保存”再离开');try{await fn();savedTime=new Date();status('已保存到本机');channel?.postMessage('changed')}catch(e){status('未保存 · 请检查错误后重试');error(e)}finally{lock(false);render()}}
function render(){
 const list=$('boutList');list.replaceChildren();const filtered=bouts.filter(b=>b.entry===$('entry').value&&b.fencer===activeFencer);
 if(!filtered.length)list.textContent=t('此项目 / 选手还没有比赛。');
 for(const b of filtered){const s=replay(b),button=document.createElement('button');button.textContent=`${b.opponent} · ${s.score.join(' : ')} · ${t(s.winner?'已结束':'草稿')} · ${t(b.phase==='pool'?'小组赛':'淘汰赛')}`;button.className=b.id===selected?'selected':'';button.disabled=busy;button.onclick=()=>{selected=b.id;render()};list.append(button)}
 const b=bouts.find(b=>b.id===selected&&filtered.includes(b));$('record').hidden=!b;if(!b)return;const s=replay(b);
 $('boutTitle').textContent=ENTRIES.find(e=>e.id===b.entry).name+' · '+(currentLanguage()==='en'?'Épée':'重剑');$('phaseLabel').textContent=t('上限 {cap} / 种子 {seed}',{cap:b.cap,seed:b.seed??t('未填')});$('leftName').textContent=b.fencer;$('rightName').textContent=b.opponent;$('leftScore').textContent=s.score[0];$('rightScore').textContent=s.score[1];
 $('outcome').textContent=(s.winner?t('已结束 · 胜者：{winner} · 原因：{reason}',{winner:s.winner==='left'?b.fencer:b.opponent,reason:reasonLabel(s.reason)}):t('比赛草稿 · 未确认胜者'))+(s.priority?t(' · 优先权：{side}',{side:sideLabel(s.priority)}):'');
 for(const id of ['left','right','double','penalty','priority','finish'])$(id).disabled=busy||!!s.winner;
 $('undo').disabled=busy||!b.events.some(e=>e.type!=='undo')||b.events.filter(e=>e.type!=='undo').length<=b.events.filter(e=>e.type==='undo').length;
 const log=$('log');log.replaceChildren();for(const e of [...b.events].reverse()){const li=document.createElement('li');li.textContent=`${new Date(e.at).toLocaleTimeString(locale())} · ${eventLabel(e)}`;log.append(li)}
}
function eventLabel(e){return e.type==='touch'?t('得分 {score}',{score:e.delta.join(' / ')}):e.type==='undo'?t('撤销上一步（保留审计日志）'):e.type==='penalty'?`${e.card} / ${sideLabel(e.target)} / ${t('得分 {score}',{score:e.delta.join(' / ')})} / ${t('裁判已确认')}`:e.type==='priority'?`${t('优先权')} ${sideLabel(e.side)} / ${t('裁判已确认')}`:`${t('结束')} ${sideLabel(e.winner)} / ${reasonLabel(e.reason)} / ${t('裁判已确认')}`}
async function append(event){await action(async()=>{const b=bouts.find(b=>b.id===selected);if(!b)throw Error('请先选择比赛');const next=structuredClone(b);next.events.push({...event,id:crypto.randomUUID(),at:new Date().toISOString()});next.rev++;await put(next,b.rev);bouts=bouts.map(x=>x.id===b.id?next:x)})}
function resetSelection(){selected=null;render()}
function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)}
const envelope=bs=>({format:'boutwise-backup',version:1,exportedAt:new Date().toISOString(),bouts:bs});
async function exportData(snapshot=false){try{const bs=snapshot?(await latestBackup())?.bouts:await all();if(!bs)throw Error('还没有恢复前备份');download(envelope(bs),`boutwise-${snapshot?'before-restore-':''}${Date.now()}.json`);$('error').textContent=t('已生成下载，请在“文件”中确认文件存在。');}catch(e){error(e)}}
$('newBout').onsubmit=e=>{e.preventDefault();action(async()=>{const f=$('fencer').value.trim();if(!f)throw Error('请输入选手代号');const b={id:crypto.randomUUID(),tournament:'bfc-2026',entry:$('entry').value,fencer:f,opponent:$('opponent').value.trim(),weapon:'epee',phase:$('phase').value,cap:Number($('cap').value),seed:$('seed').value?Number($('seed').value):null,rev:0,events:[]};await put(b,-1);activeFencer=f;bouts.push(b);selected=b.id})};
$('entry').onchange=resetSelection;$('filter').onclick=()=>{activeFencer=$('fencer').value.trim();resetSelection()};
$('left').onclick=()=>append({type:'touch',delta:[1,0]});$('right').onclick=()=>append({type:'touch',delta:[0,1]});$('double').onclick=()=>append({type:'touch',delta:[1,1]});$('undo').onclick=()=>append({type:'undo'});
$('penalty').onclick=()=>{if(confirm(t('确认以下处罚与加分均已由裁判决定？')))append({type:'penalty',card:$('card').value,target:$('target').value,delta:$('penaltyDelta').value.split(',').map(Number),confirmed:true})};
$('priority').onclick=()=>{if(confirm(t('确认此优先权为裁判指定？')))append({type:'priority',side:$('prioritySide').value,confirmed:true})};
$('finish').onclick=()=>{if(confirm(t('确认所选胜者及结束原因与裁判判定一致？比分不会自动改变。')))append({type:'finish',winner:$('winner').value,reason:$('reason').value,confirmed:true})};
$('export').onclick=()=>exportData();$('snapshot').onclick=()=>exportData(true);
$('import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>10*1024*1024)throw Error('备份文件超过 10 MB');const data=validateBackup(JSON.parse(await file.text()));if(!confirm(t('已校验 {count} 场比赛。恢复前会保留本机快照；冲突内容另存副本。继续导入？',{count:data.bouts.length})))return;await action(async()=>{const result=await mergeBackup(data);bouts=await all();selected=null;$('error').textContent=t('恢复完成：新增 {count} 场，跳过相同记录 {skip} 场。',{count:result.count,skip:result.skip})})}catch(e){error(e)}finally{$('import').value=''}};
$('persist').onclick=async()=>{try{$('storage').textContent=await navigator.storage?.persist?.()?t('浏览器已授予持久存储；仍请定期导出。'):t('此浏览器未授予持久存储，请定期导出。')}catch(e){error(e)}};
function network(){$('network').textContent=t(navigator.onLine?'网络在线':'当前离线')}window.addEventListener('online',network);window.addEventListener('offline',network);network();
window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue=''}});
channel&&(channel.onmessage=async()=>{if(busy)return;try{bouts=await all();render()}catch(e){error(e)}});
let checkOffline=()=>{};async function offline(){try{if(!('serviceWorker'in navigator))throw Error('浏览器不支持 Service Worker');const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});await navigator.serviceWorker.ready;const check=()=>{const worker=navigator.serviceWorker.controller||reg.active;if(!worker)return;const c=new MessageChannel();c.port1.onmessage=e=>{$('offline').textContent=e.data.ready?(navigator.serviceWorker.controller?t('离线已就绪 · 本页已受保护'):t('离线资源已缓存 · 请重开本页确认')):t('离线尚未就绪 · 请保持联网重试')};worker.postMessage('CHECK_CACHE',[c.port2])};checkOffline=check;navigator.serviceWorker.addEventListener('controllerchange',check);check();}catch(e){$('offline').textContent=t('离线未就绪：')+t(e.message)}}
applyLanguage();$('language').onchange=()=>{const persisted=setLanguage($('language').value);refreshStatus();network();render();checkOffline();$('storage').textContent='';$('error').textContent='';if(lastError)error(lastError);if(!persisted)error(Error('无法保存语言偏好；当前语言仅在本次打开期间生效。'))};
lock(true);try{await openDB();bouts=await all();bouts.forEach(replay);ready=true;status('已读取本机数据');lock(false);render();offline()}catch(e){status('本机存储不可用 · 禁止记分');error(e)}
