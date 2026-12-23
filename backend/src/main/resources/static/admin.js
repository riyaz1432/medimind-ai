'use strict';
const $ = id => document.getElementById(id);
let token = '', userPage = 0, eventPage = 0, timeout;
let loading = false;
const names = {REGISTER:'Registration', LOGIN:'Login', ANALYZE:'Report analysis', SAVE_REPORT:'Save report', DELETE_REPORT:'Delete report'};
function signOut(message='Signed out.') {
  token=''; clearTimeout(timeout); $('dashboard').hidden=true; $('login').hidden=false;
  $('user-rows').replaceChildren(); $('event-rows').replaceChildren(); $('login-status').textContent=message;
  $('admin-password').value=''; userPage=eventPage=0;
  for (const id of ['totalUsers','recentlyActive','analysisSuccess','analysisFailed','savedReports']) $(id).textContent='—';
}
async function request(path, options={}) {
  const r=await fetch('/api/admin'+path,{cache:'no-store',...options,headers:{...(options.headers||{}),...(token?{Authorization:'Bearer '+token}:{})}});
  if (!r.ok) {
    if(token && (r.status===401 || r.status===403)) signOut('Session expired. Please sign in again.');
    let message='Request failed ('+r.status+').';
    try { const data=await r.json(); if(data.message) message=data.message; } catch{}
    throw new Error(message);
  }
  return r.json();
}
const date = v => v ? new Date(v).toLocaleString() : 'Not recorded';
function cell(row,value) { const c=document.createElement('td'); c.textContent=value??'—'; row.append(c); return c; }
function empty(tbody,message) { const row=document.createElement('tr'); const c=cell(row,message); c.colSpan=5;c.className='empty';tbody.append(row); }
function setPages(prefix,data) {
  $(prefix+'-page').textContent=data.pages ? (data.page+1)+' / '+data.pages : '0 / 0';
  $(prefix+'-prev').disabled=data.page<=0;
  $(prefix+'-next').disabled=data.page+1>=data.pages;
}
async function refresh() {
  if(!token||loading) return;
  loading=true; $('refresh').disabled=true; $('dashboard-status').textContent='Loading activity...';
  try {
    const action=encodeURIComponent($('filter').value);
    const [summary,users,events]=await Promise.all([request('/summary'),request('/users?page='+userPage),request('/events?page='+eventPage+'&action='+action)]);
    if(!token) return;
    for(const key of ['totalUsers','recentlyActive','analysisSuccess','analysisFailed','savedReports']) $(key).textContent=String(summary[key]);
    const u=$('user-rows'),e=$('event-rows'); u.replaceChildren();e.replaceChildren();
    for (const user of users.items) { const row=document.createElement('tr'); for(const v of [user.id,user.name,user.email,date(user.lastLogin),date(user.lastActivity)]) cell(row,v);u.append(row); }
    for (const event of events.items) {
      const row=document.createElement('tr');
      for(const v of [date(event.eventTime),event.actorEmail,names[event.action]||event.action,event.category||'—']) cell(row,v);
      const c=cell(row,'');const badge=document.createElement('span');badge.className='outcome'+(event.outcome==='FAILED'?' failed':'');badge.textContent=event.outcome;c.append(badge);e.append(row);
    }
    if(!users.items.length) empty(u,'No accounts on this page.');
    if(!events.items.length) empty(e,'No matching events recorded yet.');
    setPages('users',users);setPages('events',events);
    $('dashboard-status').textContent='Updated '+new Date().toLocaleTimeString();
  } catch(err){ if(token) $('dashboard-status').textContent=err.message; }
  finally{loading=false;$('refresh').disabled=false;}
}
$('login-form').addEventListener('submit',async event=>{
  event.preventDefault();$('sign-in').disabled=true;$('login-status').textContent='Signing in...';
  try {
    const result=await request('/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:$('admin-id').value,password:$('admin-password').value})});
    token=result.token;$('admin-password').value='';$('login-status').textContent='';$('login').hidden=true;$('dashboard').hidden=false;
    timeout=setTimeout(()=>signOut('Session expired. Please sign in again.'),900000); await refresh();
  } catch(err){$('login-status').textContent=err.message;} finally{$('admin-password').value='';$('sign-in').disabled=false;}
});
$('logout').onclick=()=>signOut();
$('refresh').onclick=refresh;
$('filter').onchange=()=>{eventPage=0;refresh();};
$('users-prev').onclick=()=>{if(!loading&&userPage>0){userPage--;refresh();}};
$('users-next').onclick=()=>{if(!loading){userPage++;refresh();}};
$('events-prev').onclick=()=>{if(!loading&&eventPage>0){eventPage--;refresh();}};
$('events-next').onclick=()=>{if(!loading){eventPage++;refresh();}};
