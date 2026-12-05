const $ = id => document.getElementById(id);
const escapeHTML = s => String(s ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let token = localStorage.getItem('gpu-monitor-token') || '', backend = localStorage.getItem('gpu-monitor-backend') || '', busy = false;
$('backend').value = backend;
const fmt = (v, digits=0) => v == null ? '—' : Number(v).toFixed(digits);
function view(connected) { $('login').hidden=connected; $('dashboard').hidden=!connected; }
function render(data) {
  $('host').textContent=data.hostname;
  $('updated').textContent='更新于 '+new Date(data.timestamp*1000).toLocaleTimeString('zh-CN',{hour12:false});
  const cards=data.gpus;
  $('summary').innerHTML=`<div><small>显卡总数</small><strong>${cards.length}</strong></div><div><small>有计算进程</small><strong>${cards.filter(g=>g.processes.length).length}</strong></div><div><small>当前无计算进程</small><strong>${cards.filter(g=>!g.processes.length).length}</strong></div>`;
  $('cards').innerHTML=cards.map(g=> {
    const p=g.memory_total ? Math.min(100, 100*g.memory_used/g.memory_total) : 0;
    const proc=g.processes.length ? g.processes.map(x=>`<div class="process"><div><b>${escapeHTML(x.owner || '未知用户')}</b><span>PID ${escapeHTML(x.pid)} · ${fmt(x.memory)} MiB</span></div><code>${escapeHTML(x.name)}</code></div>`).join('') : '<div class="empty">未检测到计算进程</div>';
    return `<article class="card"><div class="cardhead"><div><span class="gpu-id">GPU ${g.index}</span><h2>${escapeHTML(g.name)}</h2></div><span class="badge ${g.processes.length?'active':'idle'}">${g.processes.length?'运行中':'无进程'}</span></div><div class="primary"><div><strong>${fmt(g.utilization)}<em>%</em></strong><small>GPU 利用率</small></div><div class="temp"><strong>${fmt(g.temperature)}<em>°C</em></strong><small>温度</small></div></div><div class="memline"><span>显存</span><b>${fmt(g.memory_used)} / ${fmt(g.memory_total)} MiB</b></div><div class="bar"><i style="width:${p}%"></i></div><div class="power">功耗 ${fmt(g.power)} / ${fmt(g.power_limit)} W</div><details ${g.processes.length?'open':''}><summary>计算进程 <span>${g.processes.length}</span></summary>${proc}</details></article>`;
  }).join('');
  $('error').hidden=!data.process_error;
  if(data.process_error) $('error').textContent='进程信息读取失败：'+data.process_error;
}
async function refresh() {
  if (!token || !backend || busy) return;
  busy=true;
  try {
    const r=await fetch(new URL('/api/status', backend),{headers:{Authorization:'Bearer '+token},cache:'no-store'});
    if(r.status===401) { token='';localStorage.removeItem('gpu-monitor-token');view(false);$('connection').textContent='验证失败';$('login-error').textContent='口令错误，请重新输入。';return; }
    if(!r.ok) throw Error((await r.json()).error || '读取失败');
    const data=await r.json();render(data);view(true);$('connection').textContent='实时连接';$('connection').classList.add('online');$('login-error').textContent='';
  } catch(e) { $('connection').textContent='连接中断';$('connection').classList.remove('online'); if(!$('dashboard').hidden){$('error').hidden=false;$('error').textContent='读取失败，显示上次结果：'+e.message;}else $('login-error').textContent='连接失败：'+e.message; }
  finally {busy=false;}
}
$('form').addEventListener('submit',e=>{e.preventDefault();backend=$('backend').value.trim(); if (!backend.startsWith('https://')) { $('login-error').textContent='请填写 HTTPS 后台地址。'; return; } token=$('token').value;localStorage.setItem('gpu-monitor-backend',backend);localStorage.setItem('gpu-monitor-token',token);refresh();});
$('logout').onclick=()=>{token='';localStorage.removeItem('gpu-monitor-token');$('token').value='';$('connection').textContent='未连接';$('connection').classList.remove('online');view(false);};
$('refresh').onclick=refresh;
if(token) refresh();
setInterval(()=>{if(document.visibilityState==='visible') refresh()},5000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh()});
if('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js').catch(()=>{});

