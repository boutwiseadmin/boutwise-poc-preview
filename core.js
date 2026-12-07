export const VERSION=1;
export const ENTRIES=[{id:'y12we',name:'Y12WE',start:'2026-12-19T08:00:00-05:00'},{id:'y14we',name:'Y14WE',start:'2026-12-20T13:00:00-05:00'}];
export const WEAPONS={epee:{double:true},foil:{double:false},sabre:{double:false}};
const fail=m=>{throw Error(m)};
export function initial(){return {score:[0,0],winner:null,reason:null,priority:null,penalties:[]}}
export function reduce(state,a,cap,weapon='epee'){
 const s=structuredClone(state);
 if(s.winner) fail('比赛已结束，请先撤销结束记录');
 if(a.type==='touch'){
  if(!Array.isArray(a.delta)||a.delta.length!==2||!a.delta.every(n=>n===0||n===1)||!a.delta.some(Boolean)) fail('无效得分');
  if(a.delta.every(Boolean)&&!WEAPONS[weapon].double) fail('此剑种不支持双灯');
  if(a.delta.every(Boolean)&&s.score.every(n=>n===cap-1)) fail('双方距上限一分时不可记双灯，请按裁判判定记录');
  const next=s.score.map((n,i)=>n+a.delta[i]);if(next.some(n=>n>cap))fail('得分不能超过上限');s.score=next;
 }else if(a.type==='penalty'){
  if(a.confirmed!==true||!['P-Red','P-Black','Yellow','Red','Black'].includes(a.card)||!['left','right','both'].includes(a.target))fail('请确认裁判处罚');
  if(!Array.isArray(a.delta)||a.delta.length!==2||!a.delta.every(n=>n===0||n===1))fail('无效处罚得分');
  if(['P-Black','Black','Yellow'].includes(a.card)&&a.delta.some(Boolean))fail('此处罚记录不可附加得分');
  s.score=s.score.map((n,i)=>n+a.delta[i]);if(s.score.some(n=>n>cap))fail('处罚得分超过上限');s.penalties.push({card:a.card,target:a.target});
 }else if(a.type==='priority'){
  if(a.confirmed!==true||!['left','right'].includes(a.side))fail('请确认裁判指定的优先权');s.priority=a.side;
 }else if(a.type==='finish'){
  if(a.confirmed!==true||!['left','right'].includes(a.winner)||!['score','time','priority','p-black','black','withdrawal','other'].includes(a.reason))fail('请选择裁判确认的胜者和结束原因');
  s.winner=a.winner;s.reason=a.reason;
 }else fail('未知操作');return s;
}
export function replay(b){
 if(!b||typeof b.id!=='string'||!b.id||b.id.length>100||b.tournament!=='bfc-2026'||!ENTRIES.some(e=>e.id===b.entry)||!['epee','foil','sabre'].includes(b.weapon)||typeof b.fencer!=='string'||!b.fencer.trim()||b.fencer.length>60||typeof b.opponent!=='string'||b.opponent.length>60||!['pool','de'].includes(b.phase)||![5,10,15].includes(b.cap)||!(b.seed===null||(Number.isInteger(b.seed)&&b.seed>0&&b.seed<=100000))||!Number.isInteger(b.rev)||b.rev<0||!Array.isArray(b.events)||b.events.length>10000)fail('比赛结构无效');
 let s=initial(),history=[];const ids=new Set();
 for(const e of b.events){if(!e||typeof e.id!=='string'||ids.has(e.id)||!Number.isFinite(Date.parse(e.at)))fail('日志格式无效');ids.add(e.id);
  if(e.type==='undo'){if(!history.length)fail('无效撤销');s=history.pop()}else{history.push(structuredClone(s));s=reduce(s,e,b.cap,b.weapon)}
 }return s;
}
export function validateBackup(x){if(!x||x.format!=='boutwise-backup'||x.version!==VERSION||!Array.isArray(x.bouts)||x.bouts.length>1000)fail('不支持的备份格式或版本');const ids=new Set();for(const b of x.bouts){if(ids.has(b.id))fail('重复比赛 ID');ids.add(b.id);replay(b)}return x;}
