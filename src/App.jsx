import { useState, useEffect, useMemo, useRef } from 'react';
import { Plus, Check, TrendingDown, TrendingUp, Flame, X, Sparkles, ChevronRight, AlertTriangle, ListChecks, Download, Upload } from 'lucide-react';
import { storage } from './lib/storage';

const FREQ = {
  daily: { label: 'Todos los días', perWeek: 7 },
  '3x': { label: '3 veces por semana', perWeek: 3 },
  weekly: { label: '1 vez por semana', perWeek: 1 },
};

const STORAGE_KEY = 'despejar:data';

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoStr(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function getWeekKey(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  date.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
  const week1 = new Date(date.getFullYear(), 0, 4);
  const weekNo = 1 + Math.round(((date - week1) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
  return `${date.getFullYear()}-W${weekNo}`;
}

function emptyData() {
  return { habits: [], checkins: {} };
}

// --- Fog dial: signature visual element ---
function FogDial({ fogLevel, size = 64 }) {
  const clarity = Math.max(0, Math.min(1, 1 - fogLevel));
  const r = size / 2 - 5;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;
  const dash = circumference * clarity;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle cx={c} cy={c} r={r} fill="none" stroke="#2E3648" strokeWidth="5" />
      <circle
        cx={c} cy={c} r={r} fill="none"
        stroke={clarity > 0.6 ? '#7C9885' : clarity > 0.3 ? '#E2892C' : '#D9694F'}
        strokeWidth="5" strokeLinecap="round"
        strokeDasharray={`${dash} ${circumference}`}
        transform={`rotate(-90 ${c} ${c})`}
        style={{ transition: 'stroke-dasharray 0.6s ease' }}
      />
      {fogLevel > 0.15 && (
        <>
          <ellipse cx={c} cy={c - 4} rx={r * 0.7} ry={r * 0.32} fill="#F3ECDD" opacity={fogLevel * 0.35} />
          <ellipse cx={c + 3} cy={c + 6} rx={r * 0.6} ry={r * 0.28} fill="#F3ECDD" opacity={fogLevel * 0.28} />
        </>
      )}
      <text x={c} y={c + 4} textAnchor="middle" fontSize="11" fill="#F3ECDD" fontFamily="Georgia, serif">
        {Math.round(clarity * 100)}%
      </text>
    </svg>
  );
}

function computeStats(habit, checkinList) {
  const freq = FREQ[habit.frequency];
  const dates = new Set((checkinList || []).map((c) => c.date));

  // Fog level: ratio of expected vs actual over last 14 days
  const expected14 = Math.round((freq.perWeek / 7) * 14);
  let actual14 = 0;
  for (let i = 0; i < 14; i++) {
    if (dates.has(daysAgoStr(i))) actual14++;
  }
  const ratio = expected14 > 0 ? Math.min(1, actual14 / expected14) : 1;
  const fogLevel = 1 - ratio;

  // Streak
  let streak = 0;
  if (habit.frequency === 'daily') {
    let offset = dates.has(todayStr()) ? 0 : 1;
    while (dates.has(daysAgoStr(offset))) {
      streak++;
      offset++;
    }
  } else {
    const byWeek = {};
    (checkinList || []).forEach((c) => {
      const wk = getWeekKey(c.date);
      byWeek[wk] = (byWeek[wk] || 0) + 1;
    });
    const currentWeek = getWeekKey(todayStr());
    let weekOffset = 1; // start from last completed week
    while (true) {
      const d = new Date();
      d.setDate(d.getDate() - weekOffset * 7);
      const wk = getWeekKey(d.toISOString().slice(0, 10));
      if (wk === currentWeek) break;
      if ((byWeek[wk] || 0) >= freq.perWeek) {
        streak++;
        weekOffset++;
      } else break;
    }
  }

  // This period progress
  let periodLabel, periodDone, periodTarget;
  if (habit.frequency === 'daily') {
    periodLabel = 'hoy';
    periodDone = dates.has(todayStr()) ? 1 : 0;
    periodTarget = 1;
  } else {
    const wk = getWeekKey(todayStr());
    periodDone = (checkinList || []).filter((c) => getWeekKey(c.date) === wk).length;
    periodTarget = freq.perWeek;
    periodLabel = 'esta semana';
  }

  // Trend: compare last 7 vs previous 7 days
  let last7 = 0, prev7 = 0;
  for (let i = 0; i < 7; i++) if (dates.has(daysAgoStr(i))) last7++;
  for (let i = 7; i < 14; i++) if (dates.has(daysAgoStr(i))) prev7++;
  const trend = last7 > prev7 ? 'up' : last7 < prev7 ? 'down' : 'flat';

  const atRisk = fogLevel > 0.5 || trend === 'down';
  const doneToday = dates.has(todayStr());

  return { fogLevel, streak, periodLabel, periodDone, periodTarget, trend, atRisk, doneToday };
}

export default function Despejar() {
  const [data, setData] = useState(emptyData());
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState('home'); // home | review
  const [showAdd, setShowAdd] = useState(false);
  const [checkinHabit, setCheckinHabit] = useState(null);
  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  useEffect(() => {
    (async () => {
      try {
        const res = await storage.get(STORAGE_KEY);
        if (res && res.value) {
          setData(JSON.parse(res.value));
        }
      } catch (e) {
        // no data yet
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  async function persist(next) {
    setData(next);
    try {
      await storage.set(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.error('No se pudo guardar', e);
    }
  }

  function handleExport() {
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `despejar-backup-${todayStr()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Backup descargado');
    } catch (e) {
      showToast('No se pudo exportar');
    }
  }

  function handleImportClick() {
    fileInputRef.current?.click();
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.habits)) {
          showToast('El archivo no tiene el formato esperado');
          return;
        }
        const safe = { habits: parsed.habits, checkins: parsed.checkins || {} };
        persist(safe);
        showToast('Backup importado');
      } catch (err) {
        showToast('No se pudo leer el archivo');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function addHabit(habit) {
    const next = { ...data, habits: [...data.habits, habit] };
    persist(next);
  }

  function checkIn(habitId, whyAnswer) {
    const list = data.checkins[habitId] ? [...data.checkins[habitId]] : [];
    const filtered = list.filter((c) => c.date !== todayStr());
    filtered.push({ date: todayStr(), why: whyAnswer });
    const next = { ...data, checkins: { ...data.checkins, [habitId]: filtered } };
    persist(next);
  }

  function toggleMicrogoal(habitId, goalId) {
    const next = {
      ...data,
      habits: data.habits.map((h) =>
        h.id === habitId
          ? { ...h, microgoals: h.microgoals.map((g) => (g.id === goalId ? { ...g, done: !g.done } : g)) }
          : h
      ),
    };
    persist(next);
  }

  function deleteHabit(habitId) {
    const { [habitId]: _, ...restCheckins } = data.checkins;
    const next = { ...data, habits: data.habits.filter((h) => h.id !== habitId), checkins: restCheckins };
    persist(next);
  }

  const habitsWithStats = useMemo(
    () => data.habits.map((h) => ({ habit: h, stats: computeStats(h, data.checkins[h.id]) })),
    [data]
  );

  const atRiskCount = habitsWithStats.filter((h) => h.stats.atRisk).length;

  if (!loaded) {
    return (
      <div style={{ background: '#1A1F2B', minHeight: 400 }} className="flex items-center justify-center text-[#F3ECDD]">
        Cargando...
      </div>
    );
  }

  return (
    <div style={{ background: '#1A1F2B', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }} className="min-h-[500px] rounded-lg p-6 text-[#F3ECDD]">
      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .despejar-card { animation: fadeIn 0.3s ease; }
        .despejar-serif { font-family: Georgia, 'Times New Roman', serif; }
      `}</style>

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="despejar-serif text-3xl tracking-wide" style={{ letterSpacing: '0.02em' }}>Despejar</h1>
          <p className="text-sm mt-1" style={{ color: '#8A93A6' }}>
            {data.habits.length === 0
              ? 'Todavía no hay niebla que despejar'
              : atRiskCount > 0
              ? `${atRiskCount} hábito${atRiskCount > 1 ? 's' : ''} en riesgo de niebla`
              : 'Todo despejado por ahora'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setView(view === 'home' ? 'review' : 'home')}
            className="p-2 rounded-full border transition-colors"
            style={{ borderColor: '#2E3648', color: view === 'review' ? '#E2892C' : '#F3ECDD' }}
            title="Revisión semanal"
          >
            <ListChecks size={18} />
          </button>
          <button
            onClick={handleExport}
            className="p-2 rounded-full border transition-colors"
            style={{ borderColor: '#2E3648', color: '#F3ECDD' }}
            title="Exportar backup"
          >
            <Download size={18} />
          </button>
          <button
            onClick={handleImportClick}
            className="p-2 rounded-full border transition-colors"
            style={{ borderColor: '#2E3648', color: '#F3ECDD' }}
            title="Importar backup"
          >
            <Upload size={18} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            style={{ display: 'none' }}
          />
          <button
            onClick={() => setShowAdd(true)}
            className="p-2 rounded-full transition-transform hover:scale-105"
            style={{ background: '#E2892C', color: '#1A1F2B' }}
            title="Agregar hábito"
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      {toast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg text-sm z-50"
          style={{ background: '#2E3648', color: '#F3ECDD', border: '1px solid #3A4457' }}
        >
          {toast}
        </div>
      )}

      {view === 'home' ? (
        <HomeView
          habitsWithStats={habitsWithStats}
          onCheckIn={(h) => setCheckinHabit(h)}
          onDelete={deleteHabit}
          onToggleMicrogoal={toggleMicrogoal}
        />
      ) : (
        <ReviewView habitsWithStats={habitsWithStats} />
      )}

      {showAdd && (
        <AddHabitModal onClose={() => setShowAdd(false)} onSave={(h) => { addHabit(h); setShowAdd(false); }} />
      )}

      {checkinHabit && (
        <CheckInModal
          habit={checkinHabit}
          onClose={() => setCheckinHabit(null)}
          onConfirm={(why) => { checkIn(checkinHabit.id, why); setCheckinHabit(null); }}
        />
      )}
    </div>
  );
}

function HomeView({ habitsWithStats, onCheckIn, onDelete, onToggleMicrogoal }) {
  if (habitsWithStats.length === 0) {
    return (
      <div className="text-center py-16" style={{ color: '#8A93A6' }}>
        <Sparkles size={28} className="mx-auto mb-3" style={{ color: '#E2892C' }} />
        <p>Agregá tu primer hábito con el botón +</p>
      </div>
    );
  }
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
      {habitsWithStats.map(({ habit, stats }) => (
        <div
          key={habit.id}
          className="despejar-card rounded-xl p-4 relative group"
          style={{ background: '#2E3648', border: stats.atRisk ? '1px solid #D9694F55' : '1px solid transparent' }}
        >
          <button
            onClick={() => onDelete(habit.id)}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-60 hover:opacity-100 transition-opacity"
            style={{ color: '#8A93A6' }}
          >
            <X size={14} />
          </button>

          <div className="flex items-start gap-3">
            <FogDial fogLevel={stats.fogLevel} />
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold truncate">{habit.name}</h3>
              <p className="text-xs mt-0.5" style={{ color: '#8A93A6' }}>{FREQ[habit.frequency].label}</p>
              <div className="flex items-center gap-3 mt-2 text-xs">
                <span className="flex items-center gap-1" style={{ color: '#E2892C' }}>
                  <Flame size={12} /> {stats.streak}
                </span>
                <span style={{ color: '#8A93A6' }}>
                  {stats.periodDone}/{stats.periodTarget} {stats.periodLabel}
                </span>
                {stats.trend === 'down' && <TrendingDown size={12} style={{ color: '#D9694F' }} />}
                {stats.trend === 'up' && <TrendingUp size={12} style={{ color: '#7C9885' }} />}
              </div>
            </div>
          </div>

          {habit.microgoals && habit.microgoals.length > 0 && (
            <div className="mt-3 pt-3 space-y-1" style={{ borderTop: '1px solid #3A4457' }}>
              {habit.microgoals.map((g) => (
                <label key={g.id} className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: g.done ? '#7C9885' : '#C7CDD9' }}>
                  <input
                    type="checkbox"
                    checked={g.done}
                    onChange={() => onToggleMicrogoal(habit.id, g.id)}
                    className="accent-[#7C9885]"
                  />
                  <span className={g.done ? 'line-through' : ''}>{g.text}</span>
                </label>
              ))}
            </div>
          )}

          <button
            onClick={() => onCheckIn(habit)}
            disabled={stats.doneToday}
            className="mt-3 w-full py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors"
            style={{
              background: stats.doneToday ? '#1A1F2B' : '#7C9885',
              color: stats.doneToday ? '#7C9885' : '#1A1F2B',
              cursor: stats.doneToday ? 'default' : 'pointer',
            }}
          >
            <Check size={14} /> {stats.doneToday ? 'Hecho hoy' : 'Marcar hecho'}
          </button>
        </div>
      ))}
    </div>
  );
}

function ReviewView({ habitsWithStats }) {
  const sorted = [...habitsWithStats].sort((a, b) => b.stats.fogLevel - a.stats.fogLevel);
  if (sorted.length === 0) {
    return <p className="text-center py-16" style={{ color: '#8A93A6' }}>Nada para revisar todavía.</p>;
  }
  return (
    <div className="space-y-2">
      <p className="text-sm mb-4" style={{ color: '#8A93A6' }}>
        Ordenado de más a menos neblina. Revisá esto una vez por semana, antes de que la niebla se instale.
      </p>
      {sorted.map(({ habit, stats }) => (
        <div key={habit.id} className="flex items-center gap-4 p-3 rounded-lg" style={{ background: '#2E3648' }}>
          <FogDial fogLevel={stats.fogLevel} size={48} />
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="font-medium">{habit.name}</span>
              {stats.atRisk && (
                <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: '#D9694F22', color: '#D9694F' }}>
                  <AlertTriangle size={10} /> en riesgo
                </span>
              )}
            </div>
            <p className="text-xs mt-1" style={{ color: '#8A93A6' }}>
              Racha: {stats.streak} · {stats.periodDone}/{stats.periodTarget} {stats.periodLabel}
              {stats.trend === 'down' && ' · bajando vs. semana pasada'}
              {stats.trend === 'up' && ' · subiendo vs. semana pasada'}
            </p>
            <p className="text-xs mt-1 italic" style={{ color: '#6B7385' }}>"{habit.why}"</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function AddHabitModal({ onClose, onSave }) {
  const [name, setName] = useState('');
  const [why, setWhy] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [isAbstract, setIsAbstract] = useState(false);
  const [microgoals, setMicrogoals] = useState(['']);

  function handleSave() {
    if (!name.trim() || !why.trim()) return;
    onSave({
      id: uid(),
      name: name.trim(),
      why: why.trim(),
      frequency,
      microgoals: isAbstract
        ? microgoals.filter((m) => m.trim()).map((text) => ({ id: uid(), text: text.trim(), done: false }))
        : [],
      createdAt: todayStr(),
    });
  }

  return (
    <Modal onClose={onClose}>
      <h2 className="despejar-serif text-xl mb-4">Nuevo hábito</h2>

      <label className="text-xs block mb-1" style={{ color: '#8A93A6' }}>¿Qué querés sostener?</label>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Ej: Leer, Hacer ejercicio, Avanzar el curso de X"
        className="w-full p-2 rounded-lg mb-3 outline-none"
        style={{ background: '#1A1F2B', border: '1px solid #3A4457', color: '#F3ECDD' }}
      />

      <label className="text-xs block mb-1" style={{ color: '#8A93A6' }}>
        ¿Por qué te importa, concretamente, en tu presente? (no algo lejano tipo "en el futuro me va a servir")
      </label>
      <textarea
        value={why}
        onChange={(e) => setWhy(e.target.value)}
        placeholder="Ej: Porque cuando leo 20 min me relajo más que scrolleando, y lo noto esa misma noche"
        rows={2}
        className="w-full p-2 rounded-lg mb-3 outline-none resize-none"
        style={{ background: '#1A1F2B', border: '1px solid #3A4457', color: '#F3ECDD' }}
      />

      <label className="text-xs block mb-1" style={{ color: '#8A93A6' }}>Frecuencia</label>
      <div className="flex gap-2 mb-3">
        {Object.entries(FREQ).map(([key, f]) => (
          <button
            key={key}
            onClick={() => setFrequency(key)}
            className="flex-1 py-2 rounded-lg text-xs transition-colors"
            style={{
              background: frequency === key ? '#E2892C' : '#1A1F2B',
              color: frequency === key ? '#1A1F2B' : '#C7CDD9',
              border: '1px solid #3A4457',
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-2 text-xs mb-2 cursor-pointer" style={{ color: '#C7CDD9' }}>
        <input type="checkbox" checked={isAbstract} onChange={(e) => setIsAbstract(e.target.checked)} className="accent-[#E2892C]" />
        Es una meta grande o abstracta (partirla en pasos chicos)
      </label>

      {isAbstract && (
        <div className="mb-3 space-y-2">
          {microgoals.map((m, i) => (
            <div key={i} className="flex gap-2">
              <input
                value={m}
                onChange={(e) => {
                  const next = [...microgoals];
                  next[i] = e.target.value;
                  setMicrogoals(next);
                }}
                placeholder={`Paso chico ${i + 1}`}
                className="flex-1 p-2 rounded-lg text-sm outline-none"
                style={{ background: '#1A1F2B', border: '1px solid #3A4457', color: '#F3ECDD' }}
              />
            </div>
          ))}
          <button
            onClick={() => setMicrogoals([...microgoals, ''])}
            className="text-xs flex items-center gap-1"
            style={{ color: '#E2892C' }}
          >
            <Plus size={12} /> Agregar paso
          </button>
        </div>
      )}

      <div className="flex gap-2 mt-4">
        <button onClick={onClose} className="flex-1 py-2 rounded-lg text-sm" style={{ background: '#1A1F2B', color: '#C7CDD9', border: '1px solid #3A4457' }}>
          Cancelar
        </button>
        <button
          onClick={handleSave}
          disabled={!name.trim() || !why.trim()}
          className="flex-1 py-2 rounded-lg text-sm font-medium"
          style={{ background: '#7C9885', color: '#1A1F2B', opacity: !name.trim() || !why.trim() ? 0.5 : 1 }}
        >
          Guardar
        </button>
      </div>
    </Modal>
  );
}

function CheckInModal({ habit, onClose, onConfirm }) {
  const [why, setWhy] = useState(habit.why);
  return (
    <Modal onClose={onClose}>
      <h2 className="despejar-serif text-xl mb-1">{habit.name}</h2>
      <p className="text-xs mb-4" style={{ color: '#8A93A6' }}>Antes de marcarlo, reconectá con el sentido — un segundo, no más.</p>

      <label className="text-xs block mb-1" style={{ color: '#8A93A6' }}>¿Por qué vale la pena hoy, puntualmente?</label>
      <textarea
        value={why}
        onChange={(e) => setWhy(e.target.value)}
        rows={3}
        className="w-full p-2 rounded-lg mb-4 outline-none resize-none"
        style={{ background: '#1A1F2B', border: '1px solid #3A4457', color: '#F3ECDD' }}
      />

      <div className="flex gap-2">
        <button onClick={onClose} className="flex-1 py-2 rounded-lg text-sm" style={{ background: '#1A1F2B', color: '#C7CDD9', border: '1px solid #3A4457' }}>
          Todavía no
        </button>
        <button
          onClick={() => onConfirm(why)}
          className="flex-1 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2"
          style={{ background: '#7C9885', color: '#1A1F2B' }}
        >
          <Check size={14} /> Hecho
        </button>
      </div>
    </Modal>
  );
}

function Modal({ children, onClose }) {
  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 z-50"
      style={{ background: '#00000088' }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl p-5"
        style={{ background: '#2E3648', color: '#F3ECDD', maxHeight: '85vh', overflowY: 'auto' }}
      >
        {children}
      </div>
    </div>
  );
}
