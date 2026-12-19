import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Check, Clock3, Dumbbell, Edit3, Flame, LayoutDashboard, Minus, Plus, Save, Trash2, Trophy, X } from 'lucide-react';
import NotFound from '@/pages/not-found';

type Exercise = { id: string; nombre: string; series: number; repeticiones: number; peso: number };
type Routine = { id: string; nombre: string; dias: string[]; ejercicios: Exercise[] };
type SessionExercise = { ejercicioId: string; series: number; repeticiones: number; peso: number };
type Session = { id: string; rutinaId: string; fecha: string; duracion: number; notas: string; ejercicios: SessionExercise[] };
type Store = { rutinas: Routine[]; sesiones: Session[]; activa: string; metaSemanal?: number };
type ActiveSession = { rutinaId: string; startedAt: number; registros: SessionExercise[]; notas: string };

const STORAGE_KEY = 'fit-routine-v1';
const ACTIVE_KEY = 'fit-routine-active-v1';
const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const sample: Routine[] = [
  { id: 'rt-a', nombre: 'Fuerza · tren superior', dias: ['Lun', 'Jue'], ejercicios: [
    { id: 'ex-a1', nombre: 'Press de banca', series: 4, repeticiones: 8, peso: 52.5 },
    { id: 'ex-a2', nombre: 'Remo con barra', series: 4, repeticiones: 10, peso: 40 },
    { id: 'ex-a3', nombre: 'Press militar', series: 3, repeticiones: 10, peso: 25 },
    { id: 'ex-a4', nombre: 'Jalón al pecho', series: 3, repeticiones: 12, peso: 42.5 },
  ] },
  { id: 'rt-b', nombre: 'Pierna · fuerza y control', dias: ['Mar', 'Vie'], ejercicios: [
    { id: 'ex-b1', nombre: 'Sentadilla con barra', series: 4, repeticiones: 8, peso: 60 },
    { id: 'ex-b2', nombre: 'Peso muerto rumano', series: 3, repeticiones: 10, peso: 45 },
    { id: 'ex-b3', nombre: 'Prensa', series: 3, repeticiones: 12, peso: 100 },
    { id: 'ex-b4', nombre: 'Elevación de gemelos', series: 3, repeticiones: 15, peso: 35 },
  ] },
  { id: 'rt-c', nombre: 'Full body · ligero', dias: ['Sáb'], ejercicios: [
    { id: 'ex-c1', nombre: 'Peso muerto', series: 3, repeticiones: 8, peso: 55 },
    { id: 'ex-c2', nombre: 'Press inclinado', series: 3, repeticiones: 10, peso: 35 },
    { id: 'ex-c3', nombre: 'Remo en polea', series: 3, repeticiones: 12, peso: 32.5 },
  ] },
];

const readStore = (): Store => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Store;
  } catch { /* Restore a usable first-run state if storage is unreadable. */ }
  const initial = { rutinas: sample, sesiones: [], activa: sample[0].id };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
};
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const dayIndex = (date = new Date()) => (date.getDay() + 6) % 7;
const dateLabel = (iso: string) => new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
const fmtWeight = (n: number) => Number.isInteger(n) ? `${n}` : `${n}`.replace('.', ',');

function App() {
  const [store, setStore] = useState<Store>(readStore);
  const [active, setActive] = useState<ActiveSession | null>(() => {
    try { const raw = localStorage.getItem(ACTIVE_KEY); return raw ? JSON.parse(raw) as ActiveSession : null; } catch { return null; }
  });
  const [modal, setModal] = useState<'routine' | 'session' | 'edit-session' | null>(null);
  const [editRoutine, setEditRoutine] = useState<Routine | null>(null);
  const [editSession, setEditSession] = useState<Session | null>(null);
  const [toast, setToast] = useState('');
  const [location] = useLocation();

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); }, [store]);
  useEffect(() => { if (active) localStorage.setItem(ACTIVE_KEY, JSON.stringify(active)); else localStorage.removeItem(ACTIVE_KEY); }, [active]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 2600); return () => window.clearTimeout(timer); }, [toast]);
  const routine = store.rutinas.find(r => r.id === store.activa) ?? store.rutinas[0];
  const weeklyGoal = store.metaSemanal ?? 4;
  const sessionsSorted = useMemo(() => [...store.sesiones].sort((a, b) => +new Date(b.fecha) - +new Date(a.fecha)), [store.sesiones]);
  const startRoutine = (r: Routine) => {
    if (active && !window.confirm('Tienes una sesión en curso. ¿Quieres descartarla y empezar esta rutina?')) return;
    setStore(s => ({ ...s, activa: r.id }));
    setActive({ rutinaId: r.id, startedAt: Date.now(), registros: r.ejercicios.map(e => ({ ejercicioId: e.id, series: e.series, repeticiones: e.repeticiones, peso: e.peso })), notas: '' });
    setModal('session');
  };
  const endSession = () => {
    if (!active) return;
    const elapsed = Math.max(1, Math.round((Date.now() - active.startedAt) / 60000));
    const next: Session = { id: uid(), rutinaId: active.rutinaId, fecha: new Date().toISOString(), duracion: elapsed, notas: active.notas, ejercicios: active.registros };
    setStore(s => ({ ...s, sesiones: [next, ...s.sesiones] }));
    setActive(null); setModal(null); setToast('Sesión guardada. Buen trabajo.');
  };
  const saveRoutine = (data: Routine) => {
    setStore(s => {
      const exists = s.rutinas.some(r => r.id === data.id);
      return { ...s, rutinas: exists ? s.rutinas.map(r => r.id === data.id ? data : r) : [...s.rutinas, data], activa: exists ? s.activa : data.id };
    });
    setModal(null); setEditRoutine(null); setToast('Rutina guardada.');
  };
  const deleteRoutine = (id: string) => {
    if (!window.confirm('¿Eliminar esta rutina? No se pueden deshacer los cambios.')) return;
    setStore(s => { const rutinas = s.rutinas.filter(r => r.id !== id); return { ...s, rutinas, activa: s.activa === id ? rutinas[0]?.id ?? '' : s.activa }; });
    setToast('Rutina eliminada.');
  };
  const saveEditedSession = (data: Session) => {
    setStore(s => ({ ...s, sesiones: s.sesiones.map(x => x.id === data.id ? data : x) }));
    setModal(null); setEditSession(null); setToast('Registro actualizado.');
  };
  const deleteSession = (id: string) => {
    if (!window.confirm('¿Eliminar esta sesión del historial?')) return;
    setStore(s => ({ ...s, sesiones: s.sesiones.filter(x => x.id !== id) }));
    setToast('Sesión eliminada.');
  };
  const nav = [
    { href: '/', label: 'Resumen', icon: LayoutDashboard },
    { href: '/rutinas', label: 'Mis rutinas', icon: Dumbbell },
    { href: '/progreso', label: 'Mi progreso', icon: BarChart3 },
  ];
  return <div className="app-shell">
    <aside className="side-nav">
      <div className="brand"><span className="brand-mark"><Activity size={19} strokeWidth={2.8} /></span>fit routine</div>
      <div className="nav-label">Tu espacio</div>
      {nav.map(item => <Link key={item.href} href={item.href} className={`nav-link ${location === item.href ? 'active' : ''}`} data-testid={`link-${item.label.toLowerCase().replaceAll(' ', '-')}`}><item.icon size={17} />{item.label}</Link>)}
      <div className="nav-foot">Un día a la vez.<br /><span style={{ color: '#c5e943' }}>Tu progreso cuenta.</span></div>
    </aside>
    <div className="main-area">
      <header className="topbar">
        <div className="top-date">{new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</div>
        <div className="user-chip"><span className="user-avatar">TÚ</span><span>Mi entrenamiento</span></div>
      </header>
      <Switch>
        <Route path="/"><Dashboard store={store} routine={routine} active={active} sessions={sessionsSorted} weeklyGoal={weeklyGoal} onWeeklyGoalChange={goal => setStore(s => ({ ...s, metaSemanal: goal }))} onStart={startRoutine} onOpenSession={() => setModal('session')} /></Route>
        <Route path="/rutinas"><RoutinesPage routines={store.rutinas} activeId={store.activa} onNew={() => { setEditRoutine(null); setModal('routine'); }} onEdit={r => { setEditRoutine(r); setModal('routine'); }} onDelete={deleteRoutine} onActivate={id => { setStore(s => ({ ...s, activa: id })); setToast('Rutina activa actualizada.'); }} onStart={startRoutine} /></Route>
        <Route path="/progreso"><ProgressPage sessions={sessionsSorted} routines={store.rutinas} onEdit={s => { setEditSession(s); setModal('edit-session'); }} onDelete={deleteSession} /></Route>
        <Route component={NotFound} />
      </Switch>
    </div>
    <nav className="mobile-nav">{nav.map(item => <Link key={item.href} href={item.href} className={`nav-link ${location === item.href ? 'active' : ''}`}><item.icon size={18} />{item.label}</Link>)}</nav>
    {modal === 'routine' && <RoutineModal routine={editRoutine} onClose={() => { setModal(null); setEditRoutine(null); }} onSave={saveRoutine} />}
    {modal === 'session' && active && <SessionModal active={active} routine={store.rutinas.find(r => r.id === active.rutinaId)} onChange={setActive} onClose={() => setModal(null)} onFinish={endSession} />}
    {modal === 'edit-session' && editSession && <EditSessionModal session={editSession} routine={store.rutinas.find(r => r.id === editSession.rutinaId)} onClose={() => { setModal(null); setEditSession(null); }} onSave={saveEditedSession} />}
    {toast && <div className="toast-note" role="status">{toast}</div>}
  </div>;
}

function Dashboard({ store, routine, active, sessions, weeklyGoal, onWeeklyGoalChange, onStart, onOpenSession }: { store: Store; routine?: Routine; active: ActiveSession | null; sessions: Session[]; weeklyGoal: number; onWeeklyGoalChange: (goal: number) => void; onStart: (r: Routine) => void; onOpenSession: () => void }) {
  const thisWeek = sessions.filter(s => { const d = new Date(s.fecha); const monday = new Date(); monday.setHours(0,0,0,0); monday.setDate(monday.getDate()-dayIndex(monday)); const nextMonday = new Date(monday); nextMonday.setDate(monday.getDate()+7); return d >= monday && d < nextMonday; });
  const duration = sessions.slice(0, 10).reduce((sum, s) => sum + s.duracion, 0);
  const titleDate = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(new Date());
  return <main className="page-wrap">
    <div className="welcome-row">
      <div><div className="eyebrow">Tu semana, a tu ritmo</div><h1 className="page-title">Vamos con todo.</h1><p className="page-subtitle">Cada sesión suma. Este es tu espacio para avanzar.</p></div>
      <div className="tag"><CalendarDays size={13} /> {titleDate}</div>
    </div>
    {active && <div className="panel" style={{ marginBottom: 18, display:'flex', justifyContent:'space-between', alignItems:'center', gap:14, borderColor:'#c5e943', background:'#f5f8e6' }}><div><div className="eyebrow">Sesión en curso</div><strong>{store.rutinas.find(r=>r.id===active.rutinaId)?.nombre ?? 'Rutina'}</strong></div><button className="button button-primary button-small" onClick={onOpenSession}><ArrowRight size={15}/> Volver a entrenar</button></div>}
    <section className="routine-hero">
      <div className="hero-kicker">{routine ? 'Tu rutina activa' : 'Empieza por aquí'}</div>
      <h2 className="hero-title">{routine?.nombre ?? 'Crea tu primera rutina'}</h2>
      <p className="hero-caption">{routine ? `${routine.ejercicios.length} ejercicios · ${routine.dias.join(' y ') || 'Días a tu elección'}` : 'Diseña un plan que se adapte a tu semana.'}</p>
      <div className="hero-actions">{routine && <button className="button button-primary" onClick={() => onStart(routine)}><Dumbbell size={16}/>{active ? 'Empezar otra sesión' : 'Empezar sesión'}</button>}<Link className="button button-ghost" href="/rutinas">Ver rutinas <ArrowRight size={15}/></Link></div>
    </section>
    <section className="stats-row">
      <div className="stat-card goal-card">
        <div className="stat-label">Meta semanal</div>
        <div className="goal-summary">
          <div className="stat-value">{thisWeek.length}<span style={{fontSize:13,color:'#a0a7a0'}}> / {weeklyGoal}</span></div>
          <div className="goal-controls" aria-label="Ajustar meta semanal">
            <button className="goal-adjust" type="button" aria-label="Reducir meta semanal" title="Reducir meta" disabled={weeklyGoal <= 1} onClick={() => onWeeklyGoalChange(Math.max(1, weeklyGoal - 1))}><Minus size={13}/></button>
            <span>{weeklyGoal} {weeklyGoal === 1 ? 'sesión' : 'sesiones'}</span>
            <button className="goal-adjust" type="button" aria-label="Aumentar meta semanal" title="Aumentar meta" disabled={weeklyGoal >= 14} onClick={() => onWeeklyGoalChange(Math.min(14, weeklyGoal + 1))}><Plus size={13}/></button>
          </div>
        </div>
        <div className="goal-track" role="progressbar" aria-label="Avance de la meta semanal" aria-valuemin={0} aria-valuemax={weeklyGoal} aria-valuenow={Math.min(thisWeek.length, weeklyGoal)}><span style={{width:`${Math.min(100, thisWeek.length / weeklyGoal * 100)}%`}}/></div>
        <div className="stat-note">{thisWeek.length >= weeklyGoal ? 'Meta cumplida. ¡Buen trabajo!' : `Te ${weeklyGoal - thisWeek.length === 1 ? 'falta' : 'faltan'} ${weeklyGoal - thisWeek.length} ${weeklyGoal - thisWeek.length === 1 ? 'sesión' : 'sesiones'} para cumplirla`}</div>
      </div>
      <div className="stat-card"><div className="stat-label">Tiempo entrenado</div><div className="stat-value">{duration}<span style={{fontSize:13}}> min</span></div><div className="stat-note">En tus últimas 10 sesiones</div></div>
      <div className="stat-card"><div className="stat-label">Rutinas preparadas</div><div className="stat-value">{store.rutinas.length}</div><div className="stat-note">Listas para tu próxima sesión</div></div>
    </section>
    <div className="grid-main">
      <section className="panel">
        <div className="panel-head"><h2 className="panel-title">Tu plan de la semana</h2><span className="eyebrow">Semana actual</span></div>
        <div className="week-list">{DAYS.map((d,i) => {
          const today = dayIndex() === i;
          const done = sessions.some(s => dayIndex(new Date(s.fecha)) === i && new Date(s.fecha).toDateString() === new Date().toDateString());
          const scheduled = store.rutinas.some(r => r.dias.includes(d));
          return <div className="day-dot" key={d}><div className="day-label">{d}</div><div className={`day-circle ${done?'done':today?'today':''}`}>{done ? <Check size={15}/> : scheduled ? <span style={{width:5,height:5,borderRadius:'50%',background:'#9aaf43'}}/> : i+1}</div></div>;
        })}</div>
        <div style={{ marginTop:24 }}>
          <div className="panel-head" style={{ marginBottom:7 }}><h3 className="panel-title" style={{fontSize:15}}>Ejercicios de hoy</h3>{routine && <span className="tag">{routine.dias.includes(DAYS[dayIndex()]) ? 'Hoy toca' : 'Siguiente sesión'}</span>}</div>
          {routine?.ejercicios.length ? routine.ejercicios.slice(0,4).map((e,i)=><ExerciseLine key={e.id} exercise={e} index={i}/>) : <EmptyState title="Rutina sin ejercicios" copy="Añade algunos movimientos para preparar tu siguiente sesión."/>}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head"><h2 className="panel-title">Últimas sesiones</h2><Link href="/progreso" className="text-link">Ver historial</Link></div>
        {sessions.length ? sessions.slice(0,3).map(s => <SessionSummary key={s.id} session={s} routine={store.rutinas.find(r=>r.id===s.rutinaId)}/>) : <EmptyState title="Tu historial empieza aquí" copy="Cuando termines tu primera sesión, la encontrarás aquí."/>}
      </section>
    </div>
  </main>;
}

function ExerciseLine({ exercise, index }: { exercise: Exercise; index: number }) {
  return <div className="exercise-row"><span className="exercise-number">{String(index+1).padStart(2,'0')}</span><div className="exercise-name">{exercise.nombre}<div className="exercise-meta">{exercise.series} series · {exercise.repeticiones} repeticiones</div></div><div className="exercise-weight">{fmtWeight(exercise.peso)} kg</div></div>;
}
function SessionSummary({ session, routine }: { session: Session; routine?: Routine }) {
  return <div className="session-card"><div className="session-date">{dateLabel(session.fecha)}</div><div className="session-name">{routine?.nombre ?? 'Rutina eliminada'}</div><div className="session-meta"><span><Clock3 size={12} style={{verticalAlign:'-2px'}}/> {session.duracion} min</span><span><Dumbbell size={12} style={{verticalAlign:'-2px'}}/> {session.ejercicios.length} ejercicios</span></div></div>;
}
function EmptyState({ title, copy, action }: { title: string; copy: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon"><Dumbbell size={20}/></div><h3 className="empty-title">{title}</h3><p className="empty-copy">{copy}</p>{action}</div>;
}

function RoutinesPage({ routines, activeId, onNew, onEdit, onDelete, onActivate, onStart }: { routines: Routine[]; activeId: string; onNew: () => void; onEdit: (r: Routine) => void; onDelete: (id: string) => void; onActivate: (id: string) => void; onStart: (r: Routine) => void }) {
  return <main className="page-wrap">
    <div className="welcome-row"><div><div className="eyebrow">Organiza tu entrenamiento</div><h1 className="page-title">Mis rutinas</h1><p className="page-subtitle">Planes flexibles para acompañarte cada semana.</p></div><button className="button button-primary" onClick={onNew}><Plus size={17}/> Nueva rutina</button></div>
    {routines.length ? <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))',gap:16}}>
      {routines.map(r => <article className="routine-card" key={r.id}>
        <div className="routine-card-top"><span className="tag">{r.id===activeId ? 'Activa' : `${r.dias.length || 'Sin'} días`}</span><div className="routine-actions"><button className="icon-button" aria-label="Editar rutina" title="Editar" onClick={()=>onEdit(r)}><Edit3 size={15}/></button><button className="icon-button danger" aria-label="Eliminar rutina" title="Eliminar" onClick={()=>onDelete(r.id)}><Trash2 size={15}/></button></div></div>
        <h3>{r.nombre}</h3><div className="routine-desc">{r.dias.length ? r.dias.join(' · ') : 'Sin días asignados'} · {r.ejercicios.length} ejercicios</div>
        <div style={{marginTop:15}}>{r.ejercicios.slice(0,3).map((e,i)=><div key={e.id} style={{display:'flex',justifyContent:'space-between',padding:'7px 0',fontSize:12,color:'#687570',borderTop:'1px solid #eee9df'}}><span>{e.nombre}</span><span>{e.series} × {e.repeticiones}</span></div>)}{r.ejercicios.length>3&&<div style={{fontSize:11,color:'#9aa19b',paddingTop:6}}>+ {r.ejercicios.length-3} ejercicios más</div>}</div>
        <div className="routine-card-bottom">{r.id===activeId ? <span className="routine-count">Lista para entrenar</span> : <button className="text-link" style={{border:0,background:'none',cursor:'pointer'}} onClick={()=>onActivate(r.id)}>Hacer activa</button>}<button className="button button-primary button-small" onClick={()=>onStart(r)}><Dumbbell size={14}/> Entrenar</button></div>
      </article>)}
    </div> : <EmptyState title="Todavía no hay rutinas" copy="Crea un plan con tus ejercicios favoritos y organiza tus días de entrenamiento." action={<button className="button button-primary button-small" onClick={onNew}><Plus size={15}/> Crear rutina</button>}/>}
  </main>;
}

function RoutineModal({ routine, onClose, onSave }: { routine: Routine | null; onClose: () => void; onSave: (r: Routine) => void }) {
  const [name, setName] = useState(routine?.nombre ?? '');
  const [days, setDays] = useState<string[]>(routine?.dias ?? []);
  const [exercises, setExercises] = useState<Exercise[]>(routine?.ejercicios ?? []);
  const [draft, setDraft] = useState({ nombre:'', series:'3', repeticiones:'10', peso:'0' });
  const addExercise = () => {
    if (!draft.nombre.trim()) return;
    setExercises(items=>[...items,{id:uid(),nombre:draft.nombre.trim(),series:Math.max(1,Number(draft.series)||1),repeticiones:Math.max(1,Number(draft.repeticiones)||1),peso:Math.max(0,Number(draft.peso)||0)}]);
    setDraft({nombre:'',series:'3',repeticiones:'10',peso:'0'});
  };
  const save = () => {
    if (!name.trim()) return;
    onSave({id:routine?.id ?? uid(),nombre:name.trim(),dias:days,ejercicios:exercises});
  };
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="routine-modal-title">
    <div className="modal-head"><div><div className="eyebrow">{routine?'Ajusta tu plan':'Diseña tu semana'}</div><h2 id="routine-modal-title" className="modal-title">{routine?'Editar rutina':'Nueva rutina'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={18}/></button></div>
    <div className="field-wrap" style={{marginBottom:17}}><label className="field-label">Nombre de la rutina</label><input className="field" value={name} onChange={e=>setName(e.target.value)} placeholder="Ej. Tren superior · volumen" autoFocus/></div>
    <div className="field-wrap" style={{marginBottom:20}}><label className="field-label">Días de entrenamiento</label><div className="day-pills">{DAYS.map(d=><button type="button" key={d} className={`day-pill ${days.includes(d)?'selected':''}`} onClick={()=>setDays(x=>x.includes(d)?x.filter(y=>y!==d):[...x,d])}>{d}</button>)}</div></div>
    <div className="panel-head"><h3 className="panel-title" style={{fontSize:15}}>Ejercicios <span style={{color:'#9ba29a',fontWeight:500}}>({exercises.length})</span></h3></div>
    {exercises.map((e,i)=><div className="panel" key={e.id} style={{padding:'11px',marginBottom:8}}>
      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:9}}><span className="exercise-number">{i+1}</span><input aria-label="Nombre del ejercicio" className="field" style={{padding:'8px 9px'}} value={e.nombre} onChange={event=>setExercises(items=>items.map(item=>item.id===e.id?{...item,nombre:event.target.value}:item))}/><button className="icon-button danger" aria-label={`Eliminar ${e.nombre}`} onClick={()=>setExercises(items=>items.filter(item=>item.id!==e.id))}><Trash2 size={15}/></button></div>
      <div className="form-grid"><div className="field-wrap"><label className="field-label">Series</label><input className="field" type="number" min="1" value={e.series} onChange={event=>setExercises(items=>items.map(item=>item.id===e.id?{...item,series:Number(event.target.value)}:item))}/></div><div className="field-wrap"><label className="field-label">Repeticiones</label><input className="field" type="number" min="1" value={e.repeticiones} onChange={event=>setExercises(items=>items.map(item=>item.id===e.id?{...item,repeticiones:Number(event.target.value)}:item))}/></div><div className="field-wrap"><label className="field-label">Peso (kg)</label><input className="field" type="number" min="0" step=".5" value={e.peso} onChange={event=>setExercises(items=>items.map(item=>item.id===e.id?{...item,peso:Number(event.target.value)}:item))}/></div></div>
    </div>)}
    <div className="exercise-form-row">
      <div className="field-wrap"><label className="field-label">Ejercicio</label><input className="field" value={draft.nombre} onChange={e=>setDraft({...draft,nombre:e.target.value})} placeholder="Press de banca"/></div>
      <div className="field-wrap"><label className="field-label">Series</label><input className="field" type="number" min="1" value={draft.series} onChange={e=>setDraft({...draft,series:e.target.value})}/></div>
      <div className="field-wrap"><label className="field-label">Reps</label><input className="field" type="number" min="1" value={draft.repeticiones} onChange={e=>setDraft({...draft,repeticiones:e.target.value})}/></div>
      <div className="field-wrap"><label className="field-label">Kg</label><input className="field" type="number" min="0" step=".5" value={draft.peso} onChange={e=>setDraft({...draft,peso:e.target.value})}/></div>
      <button className="button button-outline button-small" onClick={addExercise} aria-label="Añadir ejercicio"><Plus size={16}/></button>
    </div>
    <div className="modal-foot"><button className="button button-outline" onClick={onClose}>Cancelar</button><button className="button button-primary" onClick={save} disabled={!name.trim()}><Save size={15}/> Guardar rutina</button></div>
  </section></div>;
}

function SessionModal({ active, routine, onChange, onClose, onFinish }: { active: ActiveSession; routine?: Routine; onChange: (a: ActiveSession)=>void; onClose: ()=>void; onFinish: ()=>void }) {
  const elapsed = Math.max(0,Math.floor((Date.now()-active.startedAt)/60000));
  return <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="session-modal-title">
    <div className="modal-head"><div><div className="eyebrow">Tu entrenamiento está en marcha</div><h2 id="session-modal-title" className="modal-title">{routine?.nombre ?? 'Sesión de entrenamiento'}</h2><div style={{color:'#89928c',fontSize:12,marginTop:5}}><Clock3 size={13} style={{verticalAlign:'-2px'}}/> {elapsed} min · {active.registros.length} ejercicios</div></div><button className="icon-button" onClick={onClose} aria-label="Minimizar sesión"><X size={18}/></button></div>
    <p style={{fontSize:12,color:'#87908a',margin:'0 0 14px'}}>Registra el peso y las repeticiones que completaste. Puedes salir y volver: tu sesión queda guardada.</p>
    <div style={{maxHeight:'42vh',overflow:'auto',paddingRight:3}}>
    {active.registros.map((rec,i)=>{const exercise=routine?.ejercicios.find(e=>e.id===rec.ejercicioId);return <div key={rec.ejercicioId} className="panel" style={{padding:'14px',marginBottom:10}}>
      <div style={{display:'flex',gap:10,alignItems:'center',marginBottom:12}}><span className="exercise-number">{i+1}</span><strong style={{fontSize:13}}>{exercise?.nombre??'Ejercicio guardado'}</strong></div>
      <div className="form-grid"><div className="field-wrap"><label className="field-label">Series</label><input className="field" type="number" min="1" value={rec.series} onChange={e=>onChange({...active,registros:active.registros.map(x=>x.ejercicioId===rec.ejercicioId?{...x,series:Number(e.target.value)}:x)})}/></div><div className="field-wrap"><label className="field-label">Repeticiones</label><input className="field" type="number" min="1" value={rec.repeticiones} onChange={e=>onChange({...active,registros:active.registros.map(x=>x.ejercicioId===rec.ejercicioId?{...x,repeticiones:Number(e.target.value)}:x)})}/></div><div className="field-wrap"><label className="field-label">Peso (kg)</label><input className="field" type="number" min="0" step=".5" value={rec.peso} onChange={e=>onChange({...active,registros:active.registros.map(x=>x.ejercicioId===rec.ejercicioId?{...x,peso:Number(e.target.value)}:x)})}/></div></div>
    </div>;})}
    </div>
    <div className="field-wrap" style={{marginTop:14}}><label className="field-label">Notas de esta sesión</label><textarea className="textarea-field" value={active.notas} onChange={e=>onChange({...active,notas:e.target.value})} placeholder="¿Cómo te sentiste? ¿Qué quieres recordar?"/></div>
    <div className="modal-foot"><button className="button button-outline" onClick={onClose}>Minimizar</button><button className="button button-primary" onClick={onFinish}><Check size={16}/> Terminar sesión</button></div>
  </section></div>;
}

function ProgressPage({ sessions, routines, onEdit, onDelete }: { sessions: Session[]; routines: Routine[]; onEdit: (s:Session)=>void; onDelete: (id:string)=>void }) {
  const [exerciseId,setExerciseId]=useState('');
  const exerciseOptions = useMemo(() => {
    const ids = [...new Set(sessions.flatMap(s=>s.ejercicios.map(e=>e.ejercicioId)))];
    return ids.map(id=>({id,name:routines.flatMap(r=>r.ejercicios).find(e=>e.id===id)?.nombre??'Ejercicio guardado'}));
  },[sessions,routines]);
  useEffect(()=>{if(!exerciseOptions.some(x=>x.id===exerciseId))setExerciseId(exerciseOptions[0]?.id??'');},[exerciseOptions,exerciseId]);
  const chartSessions = [...sessions].reverse().filter(s=>s.ejercicios.some(e=>e.ejercicioId===exerciseId));
  const values = chartSessions.map(s=>s.ejercicios.find(e=>e.ejercicioId===exerciseId)?.peso??0);
  const max = Math.max(...values,10), min = Math.min(...values,0), range=Math.max(1,max-min);
  const points=values.map((v,i)=>({x:34+(values.length<2?50:i*232/(values.length-1)),y:193-(v-min+range*.15)/(range*1.3)*158}));
  const path=points.map(p=>`${p.x},${p.y}`).join(' ');
  const first=values[0]??0,last=values[values.length-1]??0,change=values.length>1?last-first:0;
  const totalMinutes=sessions.reduce((a,s)=>a+s.duracion,0);
  return <main className="page-wrap">
    <div className="welcome-row"><div><div className="eyebrow">El esfuerzo se nota</div><h1 className="page-title">Tu progreso</h1><p className="page-subtitle">Mira lo que has hecho. Y todo lo que todavía puedes hacer.</p></div><span className="tag"><Trophy size={13}/> {sessions.length} sesiones registradas</span></div>
    <div className="stats-row">
      <div className="stat-card"><div className="stat-label">Sesiones totales</div><div className="stat-value">{sessions.length}</div><div className="stat-note">Cada una cuenta</div></div>
      <div className="stat-card"><div className="stat-label">Tiempo en movimiento</div><div className="stat-value">{Math.floor(totalMinutes/60)}<span style={{fontSize:13}}> h </span>{totalMinutes%60}<span style={{fontSize:13}}> min</span></div><div className="stat-note">Horas que invertiste en ti</div></div>
      <div className="stat-card"><div className="stat-label">Peso en {exerciseOptions.find(x=>x.id===exerciseId)?.name??'tu ejercicio'}</div><div className="stat-value">{values.length?fmtWeight(last):'—'}<span style={{fontSize:13}}> kg</span></div><div className="stat-note">{values.length>1?(change>=0?'+':'')+fmtWeight(change)+' kg desde el inicio':'Registra más sesiones para ver evolución'}</div></div>
    </div>
    <div className="grid-main">
      <section className="panel">
        <div className="panel-head"><div><div className="eyebrow">Carga registrada</div><h2 className="panel-title" style={{marginTop:5}}>Tu evolución</h2></div>
          {exerciseOptions.length>0&&<select className="select-field" style={{width:'auto',maxWidth:190,padding:'8px 30px 8px 10px'}} value={exerciseId} onChange={e=>setExerciseId(e.target.value)} aria-label="Seleccionar ejercicio">{exerciseOptions.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select>}
        </div>
        {chartSessions.length ? <><div className="chart-wrap"><svg viewBox="0 0 280 220" preserveAspectRatio="none" className="chart-svg" role="img" aria-label="Gráfico de evolución de peso">
          <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#c5e943" stopOpacity=".3"/><stop offset="1" stopColor="#c5e943" stopOpacity="0"/></linearGradient></defs>
          {[35,85,135,185].map(y=><line key={y} x1="30" x2="270" y1={y} y2={y} className="chart-grid"/>)}<polygon points={`34,193 ${path} ${points[points.length-1]?.x??34},193`} className="chart-area"/>{points.length>1&&<polyline points={path} className="chart-line"/>}{points.map((p,i)=><g key={i}><circle cx={p.x} cy={p.y} r="4" className="chart-point"/><text x={p.x} y="211" textAnchor="middle" className="chart-label">{dateLabel(chartSessions[i].fecha).split(' ').slice(0,2).join(' ')}</text></g>)}
          <text x="4" y="39" className="chart-label">{fmtWeight(max)}kg</text><text x="4" y="188" className="chart-label">{fmtWeight(min)}kg</text>
        </svg></div><div style={{display:'flex',justifyContent:'space-between',fontSize:11,color:'#8b958e',borderTop:'1px solid #eee9df',paddingTop:14}}><span>{chartSessions.length} registros</span><span style={{display:'inline-flex',gap:5,alignItems:'center'}}>{change >= 0 ? <ArrowUpRight size={14} color="#829a35" /> : <ArrowDownRight size={14} color="#cd7161" />}{' '}Tendencia {change >= 0 ? 'al alza' : 'a la baja'}</span></div></> : <EmptyState title="La gráfica espera tus datos" copy="Registra sesiones con este ejercicio para ver cómo evoluciona tu carga."/>}
      </section>
      <section className="panel">
        <div className="panel-head"><h2 className="panel-title">Un dato para ti</h2><Flame size={17} color="#d78a60"/></div>
        <div style={{background:'#eef2dc',borderRadius:14,padding:18}}>
          <div className="eyebrow">Pequeños pasos, grandes cambios</div>
          <div style={{font:'600 20px/1.3 Outfit',margin:'10px 0 8px',letterSpacing:'-.4px'}}>{sessions.length?`Ya llevas ${sessions.length} ${sessions.length===1?'sesión':'sesiones'} en tu registro.`:'Tu primera sesión está esperando.'}</div>
          <div style={{fontSize:12,color:'#758078',lineHeight:1.6}}>La constancia no se mide en días perfectos, sino en volver a intentarlo.</div>
        </div>
        <div style={{marginTop:18,display:'flex',justifyContent:'space-between',fontSize:12,color:'#828b85'}}><span>Rutinas creadas</span><strong style={{color:'#283943'}}>{routines.length}</strong></div>
      </section>
    </div>
    <section className="panel" style={{marginTop:20}}>
      <div className="panel-head"><div><div className="eyebrow">Tu camino</div><h2 className="panel-title" style={{marginTop:5}}>Historial de sesiones</h2></div></div>
      {sessions.length ? sessions.map(s=>{
        const name=routines.find(r=>r.id===s.rutinaId)?.nombre??'Rutina eliminada';
        return <div className="history-row" key={s.id}>
          <div><div className="history-name">{name}</div><div className="history-date">{dateLabel(s.fecha)}{s.notas?` · ${s.notas}`:''}</div></div>
          <div><div className="history-value">{s.ejercicios.length} ejercicios</div><div className="history-label">registrados</div></div>
          <div><div className="history-value">{s.duracion} min</div><div className="history-label">duración</div></div>
          <div><div className="history-value">{s.ejercicios.reduce((a,e)=>a+e.series,0)} series</div><div className="history-label">completadas</div></div>
          <div style={{display:'flex',justifyContent:'flex-end',gap:2}}><button className="icon-button" aria-label="Editar sesión" title="Editar registro" onClick={()=>onEdit(s)}><Edit3 size={15}/></button><button className="icon-button danger" aria-label="Eliminar sesión" title="Eliminar registro" onClick={()=>onDelete(s.id)}><Trash2 size={15}/></button></div>
        </div>;
      }) : <EmptyState title="Aquí aparecerá tu recorrido" copy="Termina una sesión y podrás volver a ella cuando quieras."/>}
    </section>
  </main>;
}

function EditSessionModal({ session, routine, onClose, onSave }: { session:Session; routine?:Routine; onClose:()=>void; onSave:(s:Session)=>void }) {
  const [data,setData]=useState<Session>({...session,ejercicios:session.ejercicios.map(e=>({...e}))});
  const update=(id:string,key:keyof Omit<SessionExercise,'ejercicioId'>,value:number)=>setData(x=>({...x,ejercicios:x.ejercicios.map(e=>e.ejercicioId===id?{...e,[key]:value}:e)}));
  return <div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-session-title">
    <div className="modal-head"><div><div className="eyebrow">Tu historial</div><h2 className="modal-title" id="edit-session-title">Editar registro</h2><div style={{fontSize:12,color:'#8a938d',marginTop:5}}>{routine?.nombre??'Rutina guardada'} · {dateLabel(data.fecha)}</div></div><button className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={18}/></button></div>
    <div className="form-grid" style={{marginBottom:15}}><div className="field-wrap"><label className="field-label">Duración (min)</label><input className="field" type="number" min="1" value={data.duracion} onChange={e=>setData({...data,duracion:Number(e.target.value)})}/></div><div className="field-wrap"><label className="field-label">Fecha</label><input className="field" type="date" value={new Date(data.fecha).toISOString().slice(0,10)} onChange={e=>setData({...data,fecha:new Date(`${e.target.value}T12:00:00`).toISOString()})}/></div></div>
    <div style={{maxHeight:'35vh',overflow:'auto'}}>{data.ejercicios.map(ex=><div className="panel" key={ex.ejercicioId} style={{padding:13,marginBottom:9}}><strong style={{fontSize:13}}>{routine?.ejercicios.find(e=>e.id===ex.ejercicioId)?.nombre??'Ejercicio'}</strong><div className="form-grid" style={{marginTop:10}}>{(['series','repeticiones','peso'] as const).map(key=><div className="field-wrap" key={key}><label className="field-label">{key==='peso'?'Peso kg':key==='series'?'Series':'Repeticiones'}</label><input className="field" type="number" min="0" value={ex[key]} onChange={e=>update(ex.ejercicioId,key,Number(e.target.value))}/></div>)}</div></div>)}</div>
    <div className="field-wrap" style={{marginTop:13}}><label className="field-label">Notas</label><textarea className="textarea-field" value={data.notas} onChange={e=>setData({...data,notas:e.target.value})} placeholder="Añade un recuerdo de esta sesión"/></div>
    <div className="modal-foot"><button className="button button-outline" onClick={onClose}>Cancelar</button><button className="button button-primary" onClick={()=>onSave(data)}><Save size={15}/> Guardar cambios</button></div>
  </section></div>;
}

export default function RootApp() {
  return <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><App/></WouterRouter>;
}
