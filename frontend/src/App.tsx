  import { useEffect, useMemo, useState } from 'react'
  import type { FormEvent } from 'react'
  import { Activity, Bell, CalendarDays, ChevronDown, FileHeart, FilePlus2, HeartPulse, LayoutDashboard, Menu, Settings, ShieldCheck, Sparkles, Trash2, UploadCloud, X, ArrowUpRight, CheckCircle2, AlertCircle, Languages, BrainCircuit } from 'lucide-react'

  const API = '/api'
  const PDF_API = API + '/reports/extract-pdf'
  const SAMPLE = 'Demo marker A: 12 units (ref: 10-15 units)\nDemo marker B: 6 units (ref: 8-12 units)\nDemo marker C: 25 units (ref: 10-20 units)\nDemo marker D: 9 units'
  const localDate = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-') }
  function authFetch(url: string, options: RequestInit = {}) {
    const token = sessionStorage.getItem('token')
    const headers = new Headers(options.headers)

    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    return fetch(url, {
      ...options,
      headers
    })
  }
  type Report = { id:number; title:string; reportText:string; summary:string; category:string; createdAt:string }
  type LabValue = {name:string; value:number; unit:string; low:number|null; high:number|null; status:string; source:string}
  type Analysis = { values:LabValue[]; excerpt:string; category:string; summary:string; observations:string[]; keywords:string[]; disclaimer:string }
  type Appointment = { id:number; patientName:string; doctorName:string; appointmentDate:string; reason:string }

  export default function App() {
    const [token,setToken] = useState(() => sessionStorage.getItem('token') || '')
    const [email,setEmail] = useState(() => sessionStorage.getItem('email') || '')
    const [displayName,setDisplayName] = useState(() => sessionStorage.getItem('name') || '')
    const initials = (displayName || email || 'Demo user').split(/[ @]+/).slice(0,2).map(w=>w[0]?.toUpperCase()).join('')
    const [password,setPassword] = useState('')
    const [loginBusy,setLoginBusy] = useState(false)
    const [registerMode,setRegisterMode] = useState(false)
    const [fullName,setFullName] = useState('')
    const [confirmPassword,setConfirmPassword] = useState('')
    const [showPassword,setShowPassword] = useState(false)
    function switchAuth(mode:boolean) {
      setRegisterMode(mode); setPassword(''); setConfirmPassword(''); setShowPassword(false); setNotice('')
      if(mode) { setEmail(''); setFullName('') }
    }
    async function register(e:FormEvent<HTMLFormElement>) {
      e.preventDefault(); setNotice('')
      if(!fullName.trim()) { setNotice('Enter your full name.'); return }
      if(password.length < 8) { setNotice('Password must contain at least 8 characters.'); return }
      if(password !== confirmPassword) { setNotice('Passwords do not match.'); return }
      setLoginBusy(true)
      try {
        const res = await fetch(`${API}/auth/register`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:fullName.trim(),email:email.trim(),password})})
        const data = await res.json().catch(()=>({}))
        if(!res.ok) throw new Error(typeof data.message==='string' ? data.message : typeof data.error==='string' ? data.error : res.status===409 ? 'Email already registered.' : 'Registration failed. Check your details or use a different email.')
        setEmail(email.trim()); switchAuth(false); setFullName(''); setNotice('Registration successful. Please sign in.')
      } catch(e:any) { setNotice(e.message || 'Unable to connect to backend.') }
      finally { setLoginBusy(false) }
    }
    const [page,setPage] = useState('Overview')
    const [profileOpen,setProfileOpen] = useState(false)
    const [reports,setReports] = useState<Report[]>([])
    const [appointments,setAppointments] = useState<Appointment[]>([])
    const [title,setTitle] = useState('Synthetic example report')
    const [reportText,setReportText] = useState(SAMPLE)
    const [language,setLanguage] = useState('en')
    const [analysis,setAnalysis] = useState<Analysis|null>(null)
    const [busy,setBusy] = useState(false)
    const [saving,setSaving] = useState(false)
    const [saved,setSaved] = useState(false)
    const [booking,setBooking] = useState(false)
    const [search,setSearch] = useState('')
    const visibleReports = reports.filter(r => (r.title+' '+r.category).toLowerCase().includes(search.toLowerCase()))
    const [pdfBusy,setPdfBusy] = useState(false)
    const [pdfName,setPdfName] = useState('')
    const [pdfStatus,setPdfStatus] = useState('')
    const [dragging,setDragging] = useState(false)

    async function uploadPdf(file: File) {
      if (pdfBusy || busy || saving) return
      if (file.size > 10*1024*1024) { setPdfStatus('Choose a PDF up to 10 MB.'); return }
      if (!file.name.toLowerCase().endsWith('.pdf')) { setPdfStatus('Only PDF files are allowed.'); return }
      const requestToken = sessionStorage.getItem('token')
      setPdfBusy(true); setPdfStatus('Extracting PDF text...'); setPdfName(file.name); setNotice('')
      try {
        const form = new FormData()
        form.append('file', file)
        const res = await authFetch(PDF_API, {method:'POST', body:form})
        const data = await res.json().catch(()=>null)
        if (!res.ok) throw new Error(data?.detail || data?.error || 'PDF extraction failed.')
        const text = typeof data === 'string' ? data : data?.text ?? data?.extracted_text
        if (typeof text !== 'string' || !text.trim()) throw new Error('No readable text found in this PDF.')
        if (sessionStorage.getItem('token') !== requestToken) return
        setReportText(text); setTitle(file.name.replace(/\.pdf$/i,'').slice(0,255)); setAnalysis(null); setSaved(false)
        setPdfStatus(text.length > 12000 ? 'Text extracted. Shorten to 12,000 characters before analysis.' : 'PDF text extracted successfully. Review the text, then analyze.')
      } catch(e: any) {
        if (sessionStorage.getItem('token') === requestToken) setPdfStatus(e.message === 'Failed to fetch' ? 'Cannot reach the API. Check Java and Python servers.' : e.message || 'PDF extraction failed.')
      } finally { setPdfBusy(false) }
    }
    const [notice,setNotice] = useState('')
    const [patientName,setPatientName] = useState('Demo Patient')
    const [doctorName,setDoctorName] = useState('Demo General Physician')
    const [appointmentDate,setAppointmentDate] = useState(localDate)
    const [reason,setReason] = useState('Routine consultation')
    const [mobileOpen,setMobileOpen] = useState(false)
    const [apiOnline,setApiOnline] = useState(false)

    function logout() {
      setProfileOpen(false); setMobileOpen(false)
      sessionStorage.removeItem('token'); sessionStorage.removeItem('email'); sessionStorage.removeItem('name'); setDisplayName('')
      setToken(''); setReports([]); setAppointments([]); setAnalysis(null)
      setReportText(''); setTitle(''); setPatientName(''); setReason('')
      setPdfName(''); setPdfStatus(''); setDragging(false); setPassword(''); setApiOnline(false); setPage('Overview'); setNotice('')
    }
    async function login(e:FormEvent<HTMLFormElement>) {
      e.preventDefault(); setLoginBusy(true); setNotice('')
      try {
        const res = await fetch(`${API}/auth/login`, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})})
        if (!res.ok) throw new Error('Login failed. Check your email and password.')
        const data = await res.json()
        if (typeof data.token !== 'string' || !data.token) throw new Error('Login response has no token.')
        sessionStorage.setItem('token',data.token); sessionStorage.setItem('email',data.email || email); setEmail(data.email || email)
        sessionStorage.setItem('name',data.name || ''); setDisplayName(data.name || ''); setPatientName('Demo Patient'); setReportText(SAMPLE); setTitle('Synthetic example report'); setSaved(false); setToken(data.token); setPassword(''); setShowPassword(false); setPage('Overview')
      } catch(e:any) { setNotice(e.message || 'Unable to connect to backend.') }
      finally { setLoginBusy(false) }
    }
    async function load() {
      const requestToken = sessionStorage.getItem('token')
      if (!requestToken) return
      try {
        const [r,a,h] = await Promise.all([authFetch(`${API}/reports`),authFetch(`${API}/appointments`),authFetch(`${API}/health`)])
        if (sessionStorage.getItem('token') !== requestToken) return
        if (r.status===401 || a.status===401) { logout(); setNotice('Session expired. Please sign in again.'); return }
        if (!r.ok || !a.ok) throw new Error('Unable to load your records.')
        const reportData = await r.json(); const appointmentData = await a.json()
        if (sessionStorage.getItem('token') !== requestToken) return
        setReports(Array.isArray(reportData)?reportData:reportData.value || [])
        setAppointments(Array.isArray(appointmentData)?appointmentData:appointmentData.value || [])
        const health = await h.json().catch(()=>({})); if (sessionStorage.getItem('token') === requestToken) setApiOnline(h.ok && health.aiServiceConnected === true)
      } catch { setApiOnline(false) }
    }
    useEffect(()=>{ load(); const t=setInterval(load,12000); return ()=>clearInterval(t) },[token])
    const nav = [
      {label:'Overview',icon:LayoutDashboard},{label:'Report analysis',icon:FileHeart},
      {label:'My reports',icon:Activity},{label:'Appointments',icon:CalendarDays}
    ]
    const stats = useMemo(()=>[
      {label:'Reports analyzed',value:String(reports.length).padStart(2,'0'),delta:'Your saved library',icon:FileHeart,tone:'violet'},
      {label:'Appointments',value:String(appointments.length).padStart(2,'0'),delta:'Scheduled visits',icon:CalendarDays,tone:'blue'},
      {label:'AI workspace',value:apiOnline?'Ready':'Offline',delta:'Rule-based NLP',icon:BrainCircuit,tone:'mint'}
    ],[reports,appointments,apiOnline])

    async function analyze() {
      if (busy || pdfBusy || reportText.trim().length < 3 || reportText.length > 12000) return
      const requestToken = sessionStorage.getItem('token'); setBusy(true); setNotice(''); setAnalysis(null); setSaved(false)
      try {
        const res=await authFetch(`${API}/reports/analyze`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,reportText,language})})
        const data=await res.json()
        if(!res.ok) throw new Error(data.error || 'Could not analyze report')
        if(sessionStorage.getItem('token') !== requestToken) return; setAnalysis(data); setNotice('Analysis completed successfully.')
      } catch(e:any) { if(sessionStorage.getItem('token') === requestToken) setNotice(e.message || 'Unable to connect. Check that Java and Python services are running.') }
      finally { setBusy(false) }
    }
    async function saveReport() {
      if(!analysis || saved || saving || !title.trim()) return
      const requestToken = sessionStorage.getItem('token'); setSaving(true)
      try {
        const res=await authFetch(`${API}/reports`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title,reportText,summary:analysis.summary,category:analysis.category})})
        if(!res.ok) throw new Error('Could not save report')
        if(sessionStorage.getItem('token') !== requestToken) return; await load(); setSaved(true); setNotice('Report saved to your demo library.')
      } catch(e:any){if(sessionStorage.getItem('token') === requestToken) setNotice(e.message)} finally {setSaving(false)}
    }
    async function deleteReport(id:number) {
      if(!window.confirm('Delete this saved report?')) return
      try { const res = await authFetch(`${API}/reports/${id}`,{method:'DELETE'}); if(!res.ok) throw new Error('Could not delete report'); await load(); setNotice('Report deleted.') } catch(e:any) { setNotice(e.message) }
    }
    async function bookAppointment(e:FormEvent<HTMLFormElement>) {
      e.preventDefault()
      if (booking) return
      const requestToken = sessionStorage.getItem('token')
      setBooking(true)
      try {
        const res=await authFetch(`${API}/appointments`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({patientName,doctorName,appointmentDate,reason})})
        if(!res.ok) { const data=await res.json().catch(()=>({})); throw new Error(data.error || 'Check appointment details.') }
        if (sessionStorage.getItem('token') !== requestToken) return
        await load(); setNotice('Demo appointment created.')
      } catch(e:any){if(sessionStorage.getItem('token') === requestToken) setNotice(e.message)}
      finally {setBooking(false)}
    }
    async function deleteAppointment(id:number) {
      if(!window.confirm('Remove this demo appointment?')) return
      try { const res=await authFetch(`${API}/appointments/${id}`,{method:'DELETE'}); if(!res.ok) throw new Error('Could not remove appointment'); await load(); setNotice('Appointment removed.') } catch(e:any){setNotice(e.message)}
    }
    function useSample() {
      setTitle('Synthetic example report'); setReportText(SAMPLE); setAnalysis(null); setSaved(false); setPdfName(''); setPdfStatus(''); setNotice('')
    }
    function reviewReport(r:Report) {
      setTitle(r.title); setReportText(r.reportText); setAnalysis(null); setSaved(false); setPdfName(''); setPdfStatus(''); setPage('Report analysis')
    }

    if (!token) return <div style={{minHeight:'100vh',display:'grid',placeItems:'center',padding:24,background:'#0d1120',color:'#fff'}}>
      <section className="panel" style={{width:'100%',maxWidth:440,padding:32}}>
        <div className="brand"><div className="brand-mark"><HeartPulse size={22}/></div><div><b>medimind<span>.ai</span></b><small>HEALTH INTELLIGENCE</small></div></div>
        <h1>{registerMode?'Create your account':'Welcome back'}</h1><p>{registerMode?'Create a demo account. Use fictional information.':'Sign in to your educational demo workspace.'}</p>
        {notice && <div className="notice" role="status">{notice}</div>}
        <p style={{fontSize:12,lineHeight:1.5}}>For this educational demo, the owner can review account activity, timestamps, action types and fictional report categories. Never enter real personal or medical information.</p>
        <form className="appointment-form" onSubmit={registerMode?register:login}>
          {registerMode && <><label htmlFor="auth-name">Full name</label><input id="auth-name" value={fullName} onChange={e=>setFullName(e.target.value)} autoComplete="name" required placeholder="Enter your full name"/></>}
          <label htmlFor="auth-email">Email</label><input id="auth-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" required placeholder="Enter your email"/>
          <label htmlFor="auth-password">Password</label><input id="auth-password" type={showPassword?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={registerMode?'new-password':'current-password'} minLength={registerMode?8:undefined} required/>
          {registerMode && <><label htmlFor="auth-confirm">Confirm password</label><input id="auth-confirm" type={showPassword?'text':'password'} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} autoComplete="new-password" required/></>}
          <button type="button" onClick={()=>setShowPassword(v=>!v)} style={{background:'transparent',border:0,color:'#b8a8ff',cursor:'pointer',textAlign:'right'}}>{showPassword?'Hide password':'Show password'}</button>
          <button type="submit" className="primary-btn" disabled={loginBusy}>{loginBusy?(registerMode?'Creating account...':'Signing in...'):(registerMode?'Create account':'Sign in')}</button>
        </form>
        <p style={{textAlign:'center',marginTop:20,fontSize:14}}>{registerMode?'Already have an account?':'New to MediMind?'} <button type="button" disabled={loginBusy} onClick={()=>switchAuth(!registerMode)} style={{background:'transparent',border:0,color:'#b8a8ff',cursor:'pointer',fontWeight:600}}>{registerMode?'Sign in':'Create account'}</button></p>
        <p style={{ textAlign: 'center', marginTop: 20 }}>
  <a href="/admin.html" style={{ color: '#b8a8ff' }}>
    Administrator Sign in
  </a>
</p>
      </section>
    </div>
    return <div className="app-shell">
      <aside className={`sidebar ${mobileOpen?'show':''}`}>
        <div className="brand"><div className="brand-mark"><HeartPulse size={22}/></div><div><b>medimind<span>.ai</span></b><small>HEALTH INTELLIGENCE</small></div><button className="mobile-close" onClick={()=>setMobileOpen(false)}><X/></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <nav>{nav.map(n=><button key={n.label} className={`nav-item ${page===n.label?'active':''}`} onClick={()=>{setPage(n.label);setMobileOpen(false)}}><n.icon size={18}/><span>{n.label}</span>{n.label==='Report analysis'&&<span className="nav-new">AI</span>}</button>)}</nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><ShieldCheck size={18}/></div><b>Your data, respected</b><p>Use fictional reports only. Records are stored by the demo server.</p><button onClick={()=>setNotice('Demo only: never upload real medical records or personal information. The owner can review account activity, timestamps and fictional report categories; raw report contents are not shown in the activity panel.')}>Privacy details <ArrowUpRight size={13}/></button></div>
          <button className="nav-item" onClick={()=>setPage('Settings')}><Settings size={18}/> <span>Settings</span></button>
          <div style={{position:'relative'}}>
            {profileOpen && <div style={{position:'absolute',bottom:'100%',left:0,right:0,zIndex:50,background:'#171e32',border:'1px solid #343c55',borderRadius:12,padding:8,boxShadow:'0 8px 24px #0006'}}>
              <button type="button" className="nav-item" onClick={()=>{setPage('Settings');setProfileOpen(false);setMobileOpen(false)}}><Settings size={16}/> <span>Account settings</span></button>
              <button type="button" className="nav-item" onClick={logout} style={{color:'#fda4af'}}>Logout</button>
            </div>}
            <button type="button" className="profile" aria-expanded={profileOpen} onClick={()=>setProfileOpen(v=>!v)} style={{width:'100%',background:'transparent',color:'inherit',cursor:'pointer',textAlign:'left',borderLeft:0,borderRight:0,borderBottom:0}}><div className="avatar">{initials}</div><div><b>{displayName || email}</b><small>{email}</small></div><ChevronDown size={16} style={{transform:profileOpen?'rotate(180deg)':'none'}}/></button>
          </div>
        </div>
      </aside>
      {mobileOpen&&<div className="scrim" onClick={()=>setMobileOpen(false)} />}
      <main className="main">
        <header className="topbar"><button className="menu-btn" onClick={()=>setMobileOpen(true)}><Menu/></button><div className="crumb">Workspace <span>/</span> <b>{page}</b></div><div className="top-actions"><div className={`connection ${apiOnline?'online':'offline'}`}><i/>{apiOnline?'Services connected':'Connect services'}</div><button className="icon-btn" onClick={()=>setNotice('You are all caught up.')}><Bell size={18}/></button><div className="top-avatar">{initials}</div></div></header>
        <div className="content">
          <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> YOUR PERSONAL HEALTH WORKSPACE</div><h1>{page==='Overview'?'Health, made clearer.':page}</h1><p>{page==='Overview'?'Explore document extraction and explainable NLP using fictional reports.':'A calm, organized space for your health information.'}</p></div><button className="primary-btn" onClick={()=>setPage('Report analysis')}><FilePlus2 size={17}/> New analysis</button></div>
          {notice&&<div className="notice"><CheckCircle2 size={16}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
          {page==='Overview'&&<>
            <div className="hero-card"><div className="hero-copy"><div className="hero-pill"><Sparkles size={13}/> INTELLIGENT DOCUMENT INSIGHTS</div><h2>Your documents,<br/><em>all in one place.</em></h2><p>Extract text from PDFs, compare explicitly supplied ranges and organize fictional reports.</p><button className="hero-btn" onClick={()=>setPage('Report analysis')}>Analyze a report <ArrowUpRight size={16}/></button></div><div className="hero-art"><div className="orb orb-one"/><div className="orb orb-two"/><div className="glass-report"><div className="report-head"><div className="mini-logo"><HeartPulse size={15}/></div><span>HEALTH SUMMARY</span><span className="report-dot"/></div><div className="report-line wide"/><div className="report-line medium"/><div className="report-line short"/><div className="report-metric"><div><small>AI INSIGHT</small><b>Clear overview</b></div><div className="metric-icon"><Activity size={18}/></div></div><div className="report-spark"><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/><span/></div></div><div className="floating-chip"><div className="chip-check"><CheckCircle2 size={15}/></div><div><b>Insights ready</b><small>Simple language</small></div></div></div></div>
            <div className="stats-grid">{stats.map(s=><div className="stat-card" key={s.label}><div className={`stat-icon ${s.tone}`}><s.icon size={19}/></div><div className="stat-label">{s.label}</div><div className="stat-value">{s.value}</div><div className="stat-foot">{s.delta}</div></div>)}</div>
            <div className="section-grid"><section className="panel"><div className="panel-heading"><div><h3>Recent reports</h3><p>Your latest analyzed documents</p></div><button className="text-btn" onClick={()=>setPage('My reports')}>View all <ArrowUpRight size={14}/></button></div>{reports.length===0?<div className="empty"><div className="empty-icon"><FileHeart/></div><b>Your report library is waiting</b><p>Analyze a sample report to see your first insight here.</p><button className="outline-btn" onClick={()=>setPage('Report analysis')}>Analyze a report</button></div>:reports.slice(0,4).map(r=><div className="report-row" key={r.id}><div className="file-icon"><FileHeart size={18}/></div><div className="row-main"><b>{r.title}</b><small>{r.category} · {new Date(r.createdAt).toLocaleDateString()}</small></div><span className="status-tag">Saved</span></div>)}</section>
            <section className="panel side-panel"><div className="panel-heading"><div><h3>Quick actions</h3><p>What would you like to do?</p></div></div><button className="quick-action" onClick={()=>setPage('Report analysis')}><div className="quick-icon purple"><UploadCloud/></div><div><b>Analyze a report</b><small>Understand a document</small></div><ArrowUpRight size={16}/></button><button className="quick-action" onClick={()=>setPage('Appointments')}><div className="quick-icon cyan"><CalendarDays/></div><div><b>Book an appointment</b><small>Plan a consultation</small></div><ArrowUpRight size={16}/></button><div className="tip"><Sparkles size={16}/><p><b>Good to know</b><br/>AI-generated explanations are informational. Always discuss results with a qualified healthcare professional.</p></div></section></div>
          </>}
          {page==='Report analysis'&&<div className="analysis-layout"><section className="panel form-panel"><div className="panel-heading"><div><h3>Analyze a health report</h3><p>Use fictional reports only. Paste text or upload a text-based PDF.</p></div><div className="ai-badge"><Sparkles size={14}/> RULE-BASED NLP</div></div><div onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);const file=e.dataTransfer.files[0];if(file) void uploadPdf(file)}} style={{border:`1px dashed ${dragging?'#c4b5fd':'#7864b8'}`,borderRadius:14,padding:20,marginBottom:18,textAlign:'center',background:'linear-gradient(135deg,#24213d,#18263e)'}}>
              <UploadCloud size={30} style={{color:'#b8a8ff',margin:'0 auto 8px'}}/>
              <h4 style={{margin:'4px 0'}}>Upload demo PDF</h4>
              <p>Drag &amp; drop a PDF or choose a file. Up to 10 MB and 50 pages. Text-based PDF only.</p>
              <label className="outline-btn" style={{display:'inline-flex',cursor:pdfBusy||busy?'not-allowed':'pointer',alignItems:'center',gap:8}}><FilePlus2 size={16}/>{pdfBusy?'Extracting...':'Browse PDF'}<input type="file" accept=".pdf,application/pdf" aria-label="Choose PDF" disabled={pdfBusy||busy||saving} style={{position:'absolute',width:1,height:1,opacity:0}} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file) void uploadPdf(file)}}/></label>
              {pdfName&&<p style={{overflowWrap:'anywhere'}}>{pdfName}</p>}
              {pdfStatus&&<p role="status" style={{color:'#c4b5fd'}}>{pdfStatus}</p>}
            </div><div className="sample-actions"><button className="outline-btn" disabled={busy||pdfBusy||saving} onClick={useSample}>Load synthetic sample</button><a className="outline-btn" href="/sample-report.pdf" download>Sample PDF</a></div><p className="fine-print">Supported format: Test: value unit (ref: low-high unit). Use identical units.</p><label>Report title</label><input maxLength={255} disabled={busy||pdfBusy||saving} value={title} onChange={e=>{setTitle(e.target.value);setSaved(false)}} placeholder="e.g. Annual health checkup"/><div className="label-row"><label>Report text</label><span>{reportText.length}/12000 characters</span></div><textarea disabled={busy||pdfBusy||saving} value={reportText} onChange={e=>{setReportText(e.target.value);setAnalysis(null);setSaved(false)}} rows={9} placeholder="Paste report text here..."/><div className="form-bottom"><label className="language-select"><Languages size={15}/><select disabled={busy||pdfBusy||saving} value={language} onChange={e=>{setLanguage(e.target.value);setAnalysis(null);setSaved(false)}}><option value="en">English summary</option><option value="ta">Tamil summary</option></select></label><button className="primary-btn" disabled={busy||pdfBusy||saving||reportText.trim().length<3||reportText.length>12000} onClick={analyze}>{busy?'Analyzing...':<><Sparkles size={16}/> Analyze with AI</>}</button></div><div className="disclaimer"><ShieldCheck size={15}/> Demo analysis only. Not a diagnosis or treatment recommendation.</div></section>
            <section className="panel result-panel"><div className="panel-heading"><div><h3>AI insights</h3><p>Your generated explanation appears here.</p></div><div className="result-spark"><Sparkles size={18}/></div></div>{analysis?<><div className="category-card"><span>DETECTED CATEGORY</span><b>{analysis.category}</b></div><div className="result-block"><h4>Plain-language summary</h4><p>{analysis.summary}</p></div><ValueInsights values={analysis.values || []}/><div className="result-block"><h4>Things to review</h4>{analysis.observations.map((o,i)=><div className="observation" key={i}><AlertCircle size={16}/><span>{o}</span></div>)}</div><div className="keyword-row">{analysis.keywords.map(k=><span key={k}>{k}</span>)}</div><div className="result-actions"><button className="primary-btn" disabled={saving||saved||!title.trim()} onClick={saveReport}>{saved?"Saved":saving?"Saving...":"Save report"} <ArrowUpRight size={16}/></button><button className="outline-btn" onClick={()=>window.print()}>Print / Save PDF</button></div><small className="fine-print">{analysis.disclaimer}</small></>:<div className="empty result-empty"><div className="ai-empty"><BrainCircuit size={26}/></div><b>Clarity is one step away</b><p>Submit your report text and the AI service will classify it and prepare a simple overview.</p><div className="mini-steps"><span><i>1</i> Add report text</span><span><i>2</i> Run analysis</span><span><i>3</i> Review insights</span></div></div>}</section></div>}
          {page==='My reports'&&<section className="panel"><div className="panel-heading"><div><h3>Your report library</h3><p>Saved report analyses in your account.</p></div><button className="primary-btn" onClick={()=>setPage('Report analysis')}><FilePlus2 size={16}/> New report</button></div><input className="search-input" aria-label="Search reports" placeholder="Search reports by title or category" value={search} onChange={e=>setSearch(e.target.value)}/>{visibleReports.length===0?<div className="empty"><div className="empty-icon"><FileHeart/></div><b>{reports.length?"No matching reports":"No saved reports yet"}</b><p>Your analyzed reports will appear here.</p></div>:visibleReports.map(r=><div className="report-row" key={r.id}><div className="file-icon"><FileHeart/></div><div className="row-main"><b>{r.title}</b><small>{r.category} · {new Date(r.createdAt).toLocaleString()}</small><p>{r.summary}</p></div><button className="outline-btn" disabled={busy||pdfBusy||saving} onClick={()=>reviewReport(r)}>Review</button><button className="delete-btn" onClick={()=>deleteReport(r.id)} title="Delete report"><Trash2 size={16}/></button></div>)}</section>}
          {page==='Appointments'&&<div className="appointment-layout"><section className="panel"><div className="panel-heading"><div><h3>Schedule a consultation</h3><p>Create a fictional appointment record. No real booking is made.</p></div><div className="quick-icon cyan"><CalendarDays/></div></div><form className="appointment-form" onSubmit={bookAppointment}><label>Patient name</label><input maxLength={255} value={patientName} onChange={e=>setPatientName(e.target.value)} required/><label>Doctor</label><select value={doctorName} onChange={e=>setDoctorName(e.target.value)}><option>Demo General Physician</option><option>Demo Specialist</option><option>Demo Follow-up Desk</option></select><label>Date</label><input type="date" min={localDate()} value={appointmentDate} onChange={e=>setAppointmentDate(e.target.value)} required/><label>Reason</label><input maxLength={255} value={reason} onChange={e=>setReason(e.target.value)} required/><button className="primary-btn" disabled={booking}><CalendarDays size={16}/> {booking?"Saving...":"Create demo appointment"}</button></form></section><section className="panel"><div className="panel-heading"><div><h3>Demo appointments</h3><p>Your scheduled demo visits</p></div></div>{appointments.length===0?<div className="empty"><div className="empty-icon"><CalendarDays/></div><b>No appointments yet</b><p>Your bookings will show here.</p></div>:appointments.map(a=><div className="appointment-row" key={a.id}><div className="date-tile"><b>{new Date(a.appointmentDate+'T12:00:00').getDate()}</b><small>{new Date(a.appointmentDate+'T12:00:00').toLocaleString('en',{month:'short'})}</small></div><div className="row-main"><b>{a.doctorName}</b><small>{a.patientName} · {a.reason}</small></div><span className="status-tag">Demo</span><button className="delete-btn" title="Delete appointment" onClick={()=>deleteAppointment(a.id)}><Trash2 size={16}/></button></div>)}</section></div>}
          {page==='Settings'&&<section className="panel"><h3>Account settings</h3><p>Signed in as {email}</p><button className="primary-btn" onClick={logout}>Logout</button></section>}
          <footer className="footer"><span>MediMind AI · Developed by Riyaz Mohammed S</span><span><ShieldCheck size={13}/> Built for clarity, designed with care</span><span>Educational prototype · Not medical advice</span></footer>
        </div>
      </main>
      {analysis && page==='Report analysis' && <article className="print-report">
        <h1>MediMind AI — Educational analysis</h1><h2>{title || "Untitled report"}</h2>
        <p>{analysis.category} · {new Date().toLocaleDateString()}</p>
        <h3>Summary</h3><p>{analysis.summary}</p>
        <ValueInsights values={analysis.values || []}/>
        <h3>Review notes</h3><ul>{analysis.observations.map((note,i)=><li key={i}>{note}</li>)}</ul>
        <h3>Original input excerpt</h3><p>{analysis.excerpt}</p>
        <p>{analysis.disclaimer}</p><p>Developed by Riyaz Mohammed S</p>
      </article>}
    </div>
  }


function ValueInsights({values}:{values:LabValue[]}) {
  if (!values.length) return null
  const statuses = ['Within supplied range','Below supplied range','Above supplied range','No comparable range']
  const labels = ['Within','Below','Above','No range']
  const colors = ['#5ed9c4','#f3c77b','#f49a9a','#9baac8']
  return <div className="result-block value-insights">
    <h4>Extracted values · source ranges only</h4>
    <div className="value-counts">{statuses.map((status,i)=><div key={status} style={{borderColor:colors[i]+'55'}}><strong style={{color:colors[i]}}>{values.filter(v=>v.status===status).length}</strong><small>{labels[i]}</small></div>)}</div>
    <div className="comparison-chart" aria-label="Counts by supplied reference range">{statuses.map((status,i)=><span key={status} title={status} style={{background:colors[i],flex:values.filter(v=>v.status===status).length}}/>)}</div>
    <div className="value-table-wrap"><table className="value-table"><thead><tr><th>Entry</th><th>Value</th><th>Source range</th><th>Comparison</th></tr></thead><tbody>{values.map((v,i)=><tr key={i}><td><details><summary>{v.name}</summary><small>{v.source}</small></details></td><td>{v.value} {v.unit}</td><td>{v.low===null?'—':`${v.low}–${v.high} ${v.unit}`}</td><td>{labels[statuses.indexOf(v.status)] || v.status}</td></tr>)}</tbody></table></div>
    <small className="fine-print">Comparisons are arithmetic, not clinical interpretation. Open an entry to check its source text.</small>
  </div>
}
