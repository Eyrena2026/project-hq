import { useEffect, useMemo, useState } from 'react';
import { Archive, CalendarDays, CheckCircle2, FolderKanban, Home, Lightbulb, Plus, Search, Wallet, Clock3, Trash2, X } from 'lucide-react';
import { listActive, saveRecord, softDelete } from './lib/repository';
import type { EntityKind, Idea, Project, Task, Transaction, WaitingItem } from './types';

type Page = 'home' | 'projects' | 'tasks' | 'ideas' | 'waiting' | 'finance';
const nav: {id:Page; label:string; icon: typeof Home}[] = [
  {id:'home',label:'Главная',icon:Home},{id:'projects',label:'Проекты',icon:FolderKanban},
  {id:'tasks',label:'Задачи',icon:CheckCircle2},{id:'ideas',label:'Идеи',icon:Lightbulb},
  {id:'waiting',label:'Ожидание',icon:Clock3},{id:'finance',label:'Финансы',icon:Wallet}
];
const kinds: Record<Exclude<Page,'home'>,EntityKind> = {projects:'project',tasks:'task',ideas:'idea',waiting:'waiting',finance:'transaction'};
const labels: Record<string,string> = {projects:'Проект',tasks:'Задача',ideas:'Идея',waiting:'Ожидание',finance:'Запись'};
function App(){
 const [page,setPage]=useState<Page>('home');
 const [items,setItems]=useState<Record<string,any[]>>({});
 const [modal,setModal]=useState(false); const [title,setTitle]=useState(''); const [search,setSearch]=useState('');
 const [toast,setToast]=useState('');
 const refresh=async()=>{const pairs=await Promise.all(Object.entries(kinds).map(async([p,k])=>[p,await listActive<any>(k)] as const));setItems(Object.fromEntries(pairs));};
 useEffect(()=>{void refresh()},[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),2400);return()=>clearTimeout(t)},[toast]);
 const current=page==='home'?[]:(items[page]||[]);
 const total=(key:string)=>(items[key]||[]).length;
 const add=async()=>{if(!title.trim()||page==='home')return;const kind=kinds[page];const base:any={title:title.trim(),description:'',category:'Общее',status:page==='projects'?'idea':page==='tasks'?'todo':page==='ideas'?'new':page==='waiting'?'waiting':'planned',priority:'normal',tags:[],amount:0,currency:'RUB',type:'plannedExpense',date:new Date().toISOString().slice(0,10),content:title.trim(),responsible:'',notes:''};await saveRecord(kind,base);setTitle('');setModal(false);await refresh();setToast('Добавлено в Project HQ');};
 const remove=async(kind:EntityKind,id:string)=>{await softDelete(kind,id);await refresh();setToast('Перемещено в архив');};
 const filtered=useMemo(()=>current.filter(x=>String(x.title||'').toLowerCase().includes(search.toLowerCase())),[current,search]);
 return <div className="app-shell">
  <header className="topbar"><div className="brand-mark">♉</div><div className="brand-copy"><div className="brand-title">Project <span>HQ</span></div><div className="brand-subtitle">Azure Edition · твой центр проектов</div></div><button className="icon-button" aria-label="Поиск"><Search size={20}/></button></header>
  <main className="main-content">
   {page==='home'?<>
    <section className="welcome-card"><div className="welcome-copy"><h1>Привет! Я Azure 🐮</h1><p>Давай спокойно разберём всё по полочкам. Что сегодня в планах?</p></div><img className="mascot" src="/azure-mascot.svg" alt="Azure — маскот Project HQ"/></section>
    <div className="stats-grid">{nav.slice(1).map(n=>{const Icon=n.icon;return <button className="stat-card" key={n.id} onClick={()=>setPage(n.id)}><Icon className="stat-icon"/><div><strong>{total(n.id)}</strong><span>{n.label}</span></div></button>})}</div>
    <div className="section-heading"><h2>Твой рабочий стол</h2><span style={{color:'var(--muted)',fontSize:12}}>Локально · офлайн</span></div>
    <section className="panel"><h3>Небольшой совет от Azure</h3><p style={{color:'var(--muted)',fontSize:13,lineHeight:1.6}}>Добавляй сюда проекты, задачи и идеи. Я помогу держать всё в одном месте — без обязательного облака.</p></section>
   </>:<>
    <div className="section-heading"><h2>{nav.find(n=>n.id===page)?.label}</h2><span style={{color:'var(--muted)',fontSize:12}}>{current.length} записей</span></div>
    <input aria-label="Поиск по списку" placeholder="Найти..." value={search} onChange={e=>setSearch(e.target.value)} style={{width:'100%',padding:13,borderRadius:14,border:'1px solid var(--line)',background:'var(--panel)',color:'var(--milk)',marginBottom:14}}/>
    {filtered.length?<div className="record-list">{filtered.map(item=><article className="record-card" key={item.id}><div style={{flex:1}}><h3>{item.title}</h3><p>{item.description||item.content||item.status||'Без описания'}</p></div><button className="icon-button" aria-label="В архив" onClick={()=>remove(kinds[page],item.id)}><Archive size={18}/></button></article>)}</div>:<section className="empty-state"><img src="/azure-mascot.svg" alt="Azure"/><h2>Пока здесь пусто</h2><p>Добавим первую запись? Я составлю тебе компанию.</p><button className="primary-button" onClick={()=>setModal(true)}><Plus size={17}/> Создать</button></section>}
   </>}
  </main>
  {page!=='home'&&<button className="fab" onClick={()=>setModal(true)} aria-label="Добавить"><Plus/></button>}
  <nav className="bottom-nav">{nav.slice(0,5).map(n=>{const Icon=n.icon;return <button key={n.id} className={'nav-item '+(page===n.id?'active':'')} onClick={()=>{setPage(n.id);setSearch('')}}><Icon size={20}/>{n.label}</button>})}</nav>
  {modal&&<div className="dialog-backdrop" onClick={()=>setModal(false)}><section className="dialog" onClick={e=>e.stopPropagation()}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}><h2 style={{marginTop:0}}>Новая запись</h2><button className="icon-button" onClick={()=>setModal(false)}><X/></button></div><label>{labels[page]}</label><input autoFocus placeholder="Название" value={title} onChange={e=>setTitle(e.target.value)} onKeyDown={e=>e.key==='Enter'&&void add()}/><button className="primary-button" onClick={()=>void add()}>Сохранить</button></section></div>}
  {toast&&<div className="toast">{toast}</div>}
 </div>;
}
export default App;
