const KEY='labor.v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const WD=['日','月','火','水','木','金','土'];
const yen=n=>'¥'+n.toLocaleString('ja-JP');
const hrs=m=>(m/60).toFixed(1).replace(/\.0$/,'')+'時間';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const money=r=>Math.round(r.m*r.w/60);
const MODES=[['day','日'],['week','週'],['month','月'],['year','年']];
const NOW={day:'今日',week:'今週',month:'今月',year:'今年'};
const DEFAULT_WAGE=1150;

// データ: staff=[{id,name,wage}], rec={日付:{スタッフID:{m:分,w:時給,n:名前}}}
function norm(d){
  if(!d||typeof d!=='object')return null;
  const o={staff:[],rec:{}};
  if(d.rec&&typeof d.rec==='object'&&Array.isArray(d.staff)){
    o.staff=d.staff.filter(s=>s&&typeof s.name==='string').map(s=>({id:String(s.id||uid()),name:s.name,wage:Math.max(0,+s.wage||DEFAULT_WAGE)}));
    for(const k in d.rec){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(k))continue;
      for(const s in d.rec[k]){const r=d.rec[k][s];if(r&&+r.m>0)(o.rec[k]=o.rec[k]||{})[s]={m:+r.m,w:Math.max(0,+r.w||DEFAULT_WAGE),n:String(r.n||'')}}
    }
    return o;
  }
  if(Array.isArray(d.shifts)){ // 旧バージョンの記録を変換
    d.shifts.forEach(x=>{
      const n=x.name||'（名前なし）',m=x.end-x.start-(x.brk||0);
      let s=o.staff.find(t=>t.name===n);if(!s){s={id:uid(),name:n,wage:+x.w||DEFAULT_WAGE};o.staff.push(s)}
      if(!(m>0))return;
      const day=o.rec[x.date]=o.rec[x.date]||{};
      (day[s.id]=day[s.id]||{m:0,w:+x.w||DEFAULT_WAGE,n}).m+=m;
    });
    return o;
  }
  return null;
}
let st={staff:[],rec:{}};
try{const d=norm(JSON.parse(localStorage.getItem(KEY)));if(d)st=d}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));return true}catch(e){alert('保存できませんでした。ブラウザの保存容量を確認してください。');return false}}

let mode='day',anchor=new Date();anchor.setHours(0,0,0,0);
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d};

function range(m,a){
  let s=new Date(a),e=new Date(a);
  if(m==='week'){s.setDate(a.getDate()-(a.getDay()+6)%7);e=new Date(s);e.setDate(s.getDate()+6)}
  else if(m==='month'){s=new Date(a.getFullYear(),a.getMonth(),1);e=new Date(a.getFullYear(),a.getMonth()+1,0)}
  else if(m==='year'){s=new Date(a.getFullYear(),0,1);e=new Date(a.getFullYear(),11,31)}
  return [s,e];
}
function sum(f,t){
  let c=0,m=0,days=0;const by={};
  for(const d in st.rec){
    if(d<f||d>t)continue;days++;
    for(const sid in st.rec[d]){const r=st.rec[d][sid],x=money(r);c+=x;m+=r.m;const b=by[sid]||(by[sid]={n:r.n,m:0,c:0});b.m+=r.m;b.c+=x}
  }
  return{c,m,days,by,people:Object.keys(by).length};
}
const sumR=(m,a)=>{const [s,e]=range(m,a);return sum(iso(s),iso(e))};
const dl=d=>(d.getMonth()+1)+'/'+d.getDate()+'('+WD[d.getDay()]+')';
function label(){
  const [s,e]=range(mode,anchor);
  return mode==='day'?s.getFullYear()+'年'+dl(s):mode==='week'?dl(s)+'〜'+dl(e):mode==='month'?s.getFullYear()+'年'+(s.getMonth()+1)+'月':s.getFullYear()+'年';
}
function move(d){
  if(mode==='day')anchor.setDate(anchor.getDate()+d);
  else if(mode==='week')anchor.setDate(anchor.getDate()+7*d);
  else if(mode==='month')anchor=new Date(anchor.getFullYear(),anchor.getMonth()+d,1);
  else anchor=new Date(anchor.getFullYear()+d,0,1);
}
const rowBtn=(a,v,t,sub,c,dim)=>'<button class="row'+(dim?' dim':'')+'" data-'+a+'="'+v+'"><span class="d"><strong>'+t+'</strong><small>'+sub+'</small></span><b>'+yen(c)+'</b></button>';
const HOUR_OPTS=(()=>{let s='<option value="">未記入</option>';for(let m=30;m<=960;m+=30)s+='<option value="'+m+'">'+hrs(m)+'</option>';return s})();
const nameOf=(sid,fallback)=>{const s=st.staff.find(x=>x.id===sid);return s?s.name:(fallback||'（削除済み）')};

function render(){
  const t=today();
  $('#cards').innerHTML=MODES.map(([m])=>{const r=sumR(m,t);return '<button data-card="'+m+'" class="'+(m===mode?'on':'')+'"><span>'+NOW[m]+'</span><b>'+yen(r.c)+'</b><small>'+hrs(r.m)+'</small></button>'}).join('');
  $('#tabs').innerHTML=MODES.map(([m,l])=>'<button role="tab" aria-selected="'+(m===mode)+'" data-mode="'+m+'" class="'+(m===mode?'on':'')+'">'+l+'</button>').join('');
  $('#label').textContent=label();$('#jump').value=iso(anchor);
  const [s]=range(mode,anchor),r=sumR(mode,anchor);
  $('#total').innerHTML='<b>'+yen(r.c)+'</b><span>'+hrs(r.m)+'・'+r.people+'人'+(mode!=='day'&&r.days?'・出勤日'+r.days+'日（1日平均 '+yen(Math.round(r.c/r.days))+'）':'')+'</span>';
  let h='';
  if(mode==='day'){
    const day=st.rec[iso(anchor)]||{};
    h=st.staff.length?st.staff.map(p=>{
      const rec=day[p.id];
      return '<div class="row ent"><div class="d"><strong>'+esc(p.name)+'</strong><small>時給'+(rec?rec.w:p.wage)+'円</small></div><select data-sid="'+p.id+'" aria-label="'+esc(p.name)+'の勤務時間">'+HOUR_OPTS.replace('value="'+(rec?rec.m:'')+'"','value="'+(rec?rec.m:'')+'" selected')+'</select><b>'+(rec?yen(money(rec)):'')+'</b></div>';
    }).join(''):'<p class="empty">まず下の「スタッフ」で人を追加してください。追加すると、ここに勤務時間を記入できます。</p>';
    for(const sid in day)if(!st.staff.some(p=>p.id===sid)){const x=day[sid];h+='<div class="row ent dim"><div class="d"><strong>'+esc(x.n||'（削除済み）')+'</strong><small>'+hrs(x.m)+'・時給'+x.w+'円</small></div><b>'+yen(money(x))+'</b><button class="del" data-delrec="'+sid+'">削除</button></div>'}
  }else{
    if(mode==='week'){
      for(let i=0;i<7;i++){const d=new Date(s);d.setDate(s.getDate()+i);const q=sumR('day',d);h+=rowBtn('go',iso(d),dl(d),q.people?hrs(q.m)+'・'+q.people+'人':'記録なし',q.c,!q.people)}
    }else if(mode==='month'){
      const ds=Object.keys(st.rec).filter(k=>k>=iso(range('month',anchor)[0])&&k<=iso(range('month',anchor)[1])).sort();
      h=ds.length?ds.map(k=>{const q=sumR('day',parse(k));return rowBtn('go',k,dl(parse(k)),hrs(q.m)+'・'+q.people+'人',q.c)}).join(''):'<p class="empty">この月の記録はまだありません。</p>';
    }else{
      for(let i=0;i<12;i++){const d=new Date(s.getFullYear(),i,1),q=sumR('month',d);h+=rowBtn('month',iso(d),(i+1)+'月',q.people?hrs(q.m)+'・出勤日'+q.days+'日':'記録なし',q.c,!q.people)}
    }
    const by=Object.entries(r.by).sort((a,b)=>b[1].c-a[1].c);
    if(by.length)h+='<h3>スタッフ別</h3>'+by.map(([sid,b])=>'<div class="row"><div class="d"><strong>'+esc(nameOf(sid,b.n))+'</strong><small>'+hrs(b.m)+'</small></div><b>'+yen(b.c)+'</b></div>').join('');
  }
  $('#list').innerHTML=h;
  $('#staff').innerHTML=st.staff.map(p=>'<div class="srow" data-id="'+p.id+'"><input class="sn" value="'+esc(p.name)+'" maxlength="20" aria-label="名前"><input class="sw" type="number" min="0" step="10" inputmode="numeric" value="'+p.wage+'" aria-label="時給"><span>円</span><button class="del" data-delstaff="1">削除</button></div>').join('')||'<p class="empty">まだ人がいません。下から追加してください。</p>';
}

// 操作
$('#cards').onclick=e=>{const b=e.target.closest('button');if(!b)return;mode=b.dataset.card;anchor=today();render()};
$('#tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;mode=b.dataset.mode;render()};
$('#prev').onclick=()=>{move(-1);render()};
$('#next').onclick=()=>{move(1);render()};
$('#today').onclick=()=>{anchor=today();render()};
$('#jump').onchange=e=>{if(e.target.value){anchor=parse(e.target.value);render()}};
$('#list').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.go){mode='day';anchor=parse(b.dataset.go);render()}
  else if(b.dataset.month){mode='month';anchor=parse(b.dataset.month);render()}
  else if(b.dataset.delrec){const k=iso(anchor);delete st.rec[k][b.dataset.delrec];if(!Object.keys(st.rec[k]).length)delete st.rec[k];save();render()}
};
$('#list').onchange=e=>{
  const sid=e.target.dataset.sid;if(!sid)return;
  const p=st.staff.find(x=>x.id===sid),k=iso(anchor),m=+e.target.value;
  const day=st.rec[k]=st.rec[k]||{};
  if(!m){delete day[sid];if(!Object.keys(day).length)delete st.rec[k]}
  else day[sid]={m,w:day[sid]?day[sid].w:p.wage,n:p.name};
  save();render();
};
$('#sform').onsubmit=e=>{
  e.preventDefault();
  const name=$('#s-name').value.trim();if(!name)return;
  st.staff.push({id:uid(),name,wage:Math.max(0,Math.floor(+$('#s-wage').value||0))});
  save();$('#s-name').value='';render();
};
$('#staff').onchange=e=>{
  const row=e.target.closest('.srow');if(!row)return;
  const p=st.staff.find(x=>x.id===row.dataset.id);
  if(e.target.classList.contains('sn')){p.name=e.target.value.trim()||p.name}
  else if(e.target.classList.contains('sw')){p.wage=Math.max(0,Math.floor(+e.target.value||0))}
  save();render();
};
$('#staff').onclick=e=>{
  const b=e.target.closest('[data-delstaff]');if(!b)return;
  const p=st.staff.find(x=>x.id===b.closest('.srow').dataset.id);
  if(!confirm('「'+p.name+'」を削除します。これまでの記録は残ります。よろしいですか？'))return;
  st.staff=st.staff.filter(x=>x!==p);save();render();
};

// バックアップ
$('#export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(st)],{type:'application/json'}));
  a.download='labor-backup-'+iso(new Date())+'.json';a.click();URL.revokeObjectURL(a.href);
};
$('#import').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const d=norm(JSON.parse(await f.text()));if(!d)throw 0;
    if(!confirm('いまのデータを、このバックアップの内容に置き換えます。よろしいですか？'))return;
    st=d;save();render();
  }catch(x){alert('バックアップファイルを読み込めませんでした。')}
  e.target.value='';
};
render();
