import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const todayKey = () => new Date().toISOString().slice(0, 10);
const shiftDate = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const icons = {
  dashboard: "⌂", tasks: "✓", habits: "↻", goals: "◎", journey: "⚑",
  analytics: "▥", notifications: "♢", settings: "⚙"
};
const seed = {
  tasks: [
    { id: "t1", title: "Morning workout", description: "Strength and mobility", category: "Health", importance: "High", difficulty: "Hard", dueDate: todayKey(), recurrence: "Daily", repeatable: true, maxRepetitions: 1, points: 50, completions: 1 },
    { id: "t2", title: "Read 20 pages", description: "Atomic Habits", category: "Learning", importance: "Medium", difficulty: "Medium", dueDate: todayKey(), recurrence: "Daily", repeatable: false, maxRepetitions: 1, points: 25, completions: 0 },
    { id: "t3", title: "Plan tomorrow", description: "Review calendar and priorities", category: "Personal", importance: "Medium", difficulty: "Easy", dueDate: todayKey(), recurrence: "Daily", repeatable: false, maxRepetitions: 1, points: 10, completions: 0 },
    { id: "t4", title: "Deep work session", description: "Complete project brief", category: "Career", importance: "High", difficulty: "Hard", dueDate: todayKey(), recurrence: "Daily", repeatable: true, maxRepetitions: 2, points: 50, completions: 0 }
  ],
  habits: [
    { id: "h1", title: "Exercise", category: "Health", streak: 12, consistency: 86, color: "#e47c61", history: [1,1,1,0,1,1,1,1,0,1,1,1,1,1] },
    { id: "h2", title: "Meditate", category: "Personal", streak: 8, consistency: 79, color: "#7b91c9", history: [1,0,1,1,1,0,1,1,1,1,0,1,1,1] },
    { id: "h3", title: "Read", category: "Learning", streak: 5, consistency: 71, color: "#72a789", history: [1,1,0,1,0,1,1,0,1,0,1,1,0,1] }
  ],
  goals: [
    { id: "g1", title: "Complete React course", category: "Learning", targetDate: shiftDate(24), progress: 68, current: 68, target: 100, unit: "%" },
    { id: "g2", title: "Save emergency fund", category: "Finance", targetDate: shiftDate(82), progress: 42, current: 42000, target: 100000, unit: "₹" },
    { id: "g3", title: "Run a 10K", category: "Health", targetDate: shiftDate(48), progress: 55, current: 5.5, target: 10, unit: "km" }
  ],
  journeys: [
    { id: "j1", title: "Early riser", habitId: "h1", duration: 21, startDate: shiftDate(-12), streak: 12, consistency: 86, rewards: [100], milestones: [21] }
  ],
  notifications: [
    { id: "n1", type: "pending", title: "Today's remaining tasks", body: "3 tasks are still pending. Potential points: 85", date: todayKey(), read: false, dismissed: false },
    { id: "n2", type: "milestone", title: "12-day streak!", body: "You are building momentum. 9 days to your 21-day milestone.", date: shiftDate(-1), read: false, dismissed: false },
    { id: "n3", type: "progress", title: "Weekly progress", body: "You completed 82% of your planned tasks this week.", date: shiftDate(-3), read: true, dismissed: false }
  ],
  ledger: [
    { id: "l1", type: "task", amount: 50, title: "Morning workout", date: todayKey() },
    { id: "l2", type: "milestone", amount: 100, title: "21-day streak milestone", date: shiftDate(-8) },
    { id: "l3", type: "task", amount: 25, title: "Read 20 pages", date: shiftDate(-1) }
  ],
  settings: { timezone: "Asia/Kolkata", graceHours: 48, dailyTime: "20:00", dailyTarget: 50, weeklyTarget: 500, monthlyTarget: 2000 }
};

function loadState() {
  try { return JSON.parse(localStorage.getItem("rhythm-state")) || seed; } catch { return seed; }
}

function Dashboard({ state, allPoints, pointsToday, completedToday, onComplete, navigate, openModal }) {
  const pending = state.tasks.filter(t => t.completions < t.maxRepetitions);
  const target = state.settings.dailyTarget || 50;
  return (
    <div className="content">
      <div className="metric-grid">
        <MetricCard label="All-time points" value={allPoints} detail="+175 this week" accent="sage" />
        <MetricCard label="Points today" value={pointsToday} detail={`${pointsToday}/${target} daily target`} accent="gold" />
        <MetricCard label="Tasks completed" value={`${completedToday}/${state.tasks.length}`} detail="Today" accent="blue" />
        <MetricCard label="Best streak" value="12 days" detail="Early riser journey" accent="coral" />
      </div>

      <div className="dashboard-grid">
        <section className="panel tasks-panel">
          <PanelHeader title="Today's tasks" action="View all" onAction={() => navigate("Tasks")} />
          <div className="task-list">
            {state.tasks.map(task => (
              <div className={task.completions >= task.maxRepetitions ? "task-row done" : "task-row"} key={task.id}>
                <button className="check" onClick={() => onComplete(task.id)} aria-label={`Complete ${task.title}`}>{task.completions >= task.maxRepetitions ? "✓" : ""}</button>
                <div className="task-copy"><strong>{task.title}</strong><span>{task.category} · {task.recurrence}</span></div>
                <span className="points-pill">+{task.points}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel target-panel">
          <PanelHeader title="Daily target" action="Edit" onAction={() => navigate("Settings")} />
          <div className="progress-ring" style={{ "--progress": `${Math.min(100, pointsToday / target * 100)}%` }}>
            <div><strong>{Math.round(pointsToday / target * 100)}%</strong><span>complete</span></div>
          </div>
          <div className="target-details"><span><b>{pointsToday}</b> earned</span><span><b>{Math.max(0, target - pointsToday)}</b> remaining</span></div>
        </section>

        <section className="panel habits-panel">
          <PanelHeader title="Habit rhythm" action="Manage" onAction={() => navigate("Habits")} />
          <div className="mini-habits">
            {state.habits.map(h => (
              <div className="mini-habit" key={h.id}><span className="habit-dot" style={{ background: h.color }}></span><strong>{h.title}</strong><div className="bar"><i style={{ width: `${h.consistency}%`, background: h.color }} /></div><b>{h.consistency}%</b></div>
            ))}
          </div>
        </section>

        <section className="panel chart-panel">
          <PanelHeader title="Points trend" action="This week" onAction={() => navigate("Analytics")} />
          <div className="bar-chart">
            {[42,58,36,72,64,84,55].map((height, i) => <div key={i}><i style={{ height: `${height}%` }} /><span>{["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i]}</span></div>)}
          </div>
        </section>

        <section className="panel goal-panel">
          <PanelHeader title="Goal progress" action="View goals" onAction={() => navigate("Goals")} />
          {state.goals.slice(0, 3).map(goal => (
            <div className="goal-row" key={goal.id}><div><strong>{goal.title}</strong><span>Due {formatDate(goal.targetDate)}</span></div><div className="goal-progress"><i style={{ width: `${goal.progress}%` }} /></div><b>{goal.progress}%</b></div>
          ))}
        </section>
      </div>
    </div>
  );
}

function MetricCard({ label, value, detail, accent }) {
  return <article className={`metric-card ${accent}`}><div className="metric-top"><span>{label}</span><i>•••</i></div><strong>{value}</strong><small>{detail}</small></article>;
}
function PanelHeader({ title, action, onAction }) {
  return <div className="panel-header"><h2>{title}</h2>{action && <button onClick={onAction}>{action} ›</button>}</div>;
}

function TasksPage({ state, setState, onComplete, openModal }) {
  const [filter, setFilter] = useState("All");
  const tasks = filter === "All" ? state.tasks : state.tasks.filter(t => t.category === filter);
  return (
    <div className="content">
      <div className="page-toolbar">
        <div className="filter-tabs">{["All","Health","Career","Learning","Personal","Finance"].map(f => <button className={filter === f ? "active" : ""} onClick={() => setFilter(f)} key={f}>{f}</button>)}</div>
        <button className="secondary-button" onClick={() => openModal("task")}>+ New task</button>
      </div>
      <section className="panel table-panel">
        <div className="task-table-head"><span>Task</span><span>Schedule</span><span>Points</span><span>Status</span></div>
        {tasks.map(task => (
          <div className="task-table-row" key={task.id}>
            <div className="task-cell"><button className="check" onClick={() => onComplete(task.id)}>{task.completions >= task.maxRepetitions ? "✓" : ""}</button><div><strong>{task.title}</strong><span>{task.category} · {task.importance} · {task.difficulty}</span></div></div>
            <span>{task.recurrence} · {formatDate(task.dueDate)}</span><b className="points-pill">+{task.points}</b>
            <div className="status-wrap"><span className={task.completions >= task.maxRepetitions ? "status complete" : "status"}>{task.completions >= task.maxRepetitions ? "Completed" : `${task.completions}/${task.maxRepetitions} done`}</span><button className="delete-button" onClick={() => setState(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== task.id) }))}>···</button></div>
          </div>
        ))}
      </section>
    </div>
  );
}

function HabitsPage({ state, openModal, notify }) {
  return (
    <div className="content">
      <div className="page-toolbar"><h2>Consistency, not perfection</h2><button className="secondary-button" onClick={() => openModal("habit")}>+ New habit</button></div>
      <div className="cards-grid">
        {state.habits.map(habit => (
          <section className="panel habit-card" key={habit.id}>
            <div className="habit-card-head"><span className="habit-icon" style={{ background: habit.color }}>↻</span><button>···</button></div>
            <h2>{habit.title}</h2><p>{habit.category} · Daily</p>
            <div className="habit-stats"><div><strong>{habit.streak}</strong><span>day streak</span></div><div><strong>{habit.consistency}%</strong><span>consistency</span></div></div>
            <div className="heatmap">{habit.history.map((v,i) => <i key={i} className={v ? "on" : ""} style={v ? { background: habit.color } : {}} />)}</div>
            <button className="complete-button" onClick={() => notify(`${habit.title} completed for today`)}>✓ Mark complete</button>
          </section>
        ))}
      </div>
    </div>
  );
}

function GoalsPage({ state, openModal, setState, notify }) {
  const update = (id, amount) => {
    setState(s => ({ ...s, goals: s.goals.map(g => g.id === id ? { ...g, progress: Math.min(100, g.progress + amount), current: typeof g.current === "number" ? g.current + amount : g.current } : g) }));
    notify("Goal progress updated");
  };
  return (
    <div className="content">
      <div className="page-toolbar"><h2>Your goals</h2><button className="secondary-button" onClick={() => openModal("goal")}>+ New goal</button></div>
      <div className="cards-grid">
        {state.goals.map(goal => (
          <section className="panel goal-card" key={goal.id}>
            <div className="goal-card-top"><span className="category-chip">{goal.category}</span><button>···</button></div>
            <h2>{goal.title}</h2>
            <p>Due {formatDate(goal.targetDate)}</p>
            <div className="goal-big"><strong>{goal.progress}%</strong><span>{goal.unit === "%" ? "progress" : `${goal.unit}${goal.current.toLocaleString()} of ${goal.unit}${goal.target.toLocaleString()}`}</span></div>
            <div className="goal-bar"><i style={{ width: `${goal.progress}%` }} /></div>
            <button className="complete-button" onClick={() => update(goal.id, 5)}>+ Update progress</button>
          </section>
        ))}
      </div>
    </div>
  );
}
function pointMatrix(importance, difficulty) {
  return ({ Easy: { Low: 5, Medium: 10, High: 15 }, Medium: { Low: 15, Medium: 25, High: 35 }, Hard: { Low: 25, Medium: 40, High: 50 } })[difficulty]?.[importance] || 10;
}
function formatDate(value) {
  if (!value) return "";
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function App() {
  const [state, setState] = useState(loadState);
  const [section, setSection] = useState("Dashboard");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");

  useEffect(() => localStorage.setItem("rhythm-state", JSON.stringify(state)), [state]);
  useEffect(() => { if (toast) { const id = setTimeout(() => setToast(""), 2600); return () => clearTimeout(id); } }, [toast]);

  const unread = state.notifications.filter(n => !n.read && !n.dismissed).length;
  const completedToday = state.tasks.filter(t => t.completions > 0).length;
  const pointsToday = state.tasks.filter(t => t.completions > 0).reduce((sum, t) => sum + t.points * t.completions, 0);
  const allPoints = state.ledger.reduce((sum, l) => sum + l.amount, 0);

  const notify = (message) => setToast(message);
  const openModal = (kind) => setModal({ kind });
  const closeModal = () => setModal(null);

  const updateTaskCompletion = (id) => {
    setState(s => ({
      ...s,
      tasks: s.tasks.map(t => t.id === id && t.completions < t.maxRepetitions
        ? { ...t, completions: t.completions + 1 }
        : t),
      ledger: (() => {
        const task = s.tasks.find(t => t.id === id);
        if (!task || task.completions >= task.maxRepetitions) return s.ledger;
        return [{ id: `l-${Date.now()}`, type: "task", amount: task.points, title: task.title, date: todayKey() }, ...s.ledger];
      })()
    }));
    notify("Completion recorded");
  };

  const navigate = (name) => { setSection(name); setNoticeOpen(false); };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate("Dashboard")}><span className="brand-mark">R</span><span>Rhythm</span></button>
        <nav>
          {["Dashboard","Tasks","Habits","Goals","Journey","Analytics","Notifications","Settings"].map(name => (
            <button key={name} className={section === name ? "nav-item active" : "nav-item"} onClick={() => navigate(name)}>
              <span className="nav-icon">{icons[name.toLowerCase()]}</span><span>{name === "Journey" ? "Discipline Journey" : name}</span>
              {name === "Notifications" && unread > 0 && <b className="nav-badge">{unread}</b>}
            </button>
          ))}
        </nav>
        <div className="profile">
          <div className="avatar">MC</div><div><strong>Mayank C.</strong><small>Personal workspace</small></div>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <button className="mobile-brand" onClick={() => navigate("Dashboard")}>R</button>
          <div><p className="eyebrow">Sunday, December 13</p><h1>{section}</h1></div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Notifications" onClick={() => setNoticeOpen(!noticeOpen)}>♢{unread > 0 && <span>{unread}</span>}</button>
            <button className="add-button" onClick={() => openModal(section === "Tasks" ? "task" : section === "Habits" ? "habit" : section === "Goals" ? "goal" : section === "Journey" ? "journey" : "task")}>+ <span>Add new</span></button>
          </div>
          {noticeOpen && <NotificationPanel state={state} setState={setState} navigate={navigate} close={() => setNoticeOpen(false)} />}
        </header>

        {section === "Dashboard" && <Dashboard state={state} allPoints={allPoints} pointsToday={pointsToday} completedToday={completedToday} onComplete={updateTaskCompletion} navigate={navigate} openModal={openModal} />}
        {section === "Tasks" && <TasksPage state={state} setState={setState} onComplete={updateTaskCompletion} openModal={openModal} />}
        {section === "Habits" && <HabitsPage state={state} openModal={openModal} notify={notify} />}
        {section === "Goals" && <GoalsPage state={state} openModal={openModal} setState={setState} notify={notify} />}
        {section === "Journey" && <JourneyPage state={state} openModal={openModal} />}
        {section === "Analytics" && <AnalyticsPage state={state} allPoints={allPoints} />}
        {section === "Notifications" && <NotificationsPage state={state} setState={setState} navigate={navigate} />}
        {section === "Settings" && <SettingsPage state={state} setState={setState} notify={notify} />}
      </main>

      {modal && <Modal kind={modal.kind} state={state} setState={setState} close={closeModal} notify={notify} />}
      {toast && <div className="toast">✓ {toast}</div>}
    </div>
  );
}

function JourneyPage({ state, openModal }) {
  const journey = state.journeys[0];
  return (
    <div className="content">
      <div className="page-toolbar"><h2>Discipline journey</h2><button className="secondary-button" onClick={() => openModal("journey")}>+ New journey</button></div>
      {journey ? (
        <section className="panel journey-panel">
          <div className="journey-head"><div><span className="category-chip">Active journey</span><h2>{journey.title}</h2><p>{formatDate(journey.startDate)} · {journey.duration} days</p></div><div className="journey-score"><strong>{journey.streak}</strong><span>day streak</span></div></div>
          <div className="journey-progress"><div><strong>{journey.streak}/{journey.duration}</strong><span>days completed</span></div><div className="goal-bar"><i style={{ width: `${journey.streak / journey.duration * 100}%` }} /></div></div>
          <div className="journey-stats"><MetricCard label="Consistency" value={`${journey.consistency}%`} detail="This cycle" accent="sage" /><MetricCard label="Milestone" value="21 days" detail="100 bonus points" accent="gold" /><MetricCard label="Next reward" value="100 pts" detail="In 9 days" accent="blue" /></div>
          <div className="timeline"><h3>Progress timeline</h3>{[7,8,9,10,11,12,13].map(day => <div className={day <= journey.streak ? "timeline-day done" : "timeline-day"} key={day}><span>{day <= journey.streak ? "✓" : day}</span><small>{day <= journey.streak ? "Complete" : "Upcoming"}</small></div>)}</div>
        </section>
      ) : <EmptyState title="No discipline journey" text="Choose a habit and duration to begin." />}
    </div>
  );
}

function AnalyticsPage({ state, allPoints }) {
  const [range, setRange] = useState("This month");
  return (
    <div className="content">
      <div className="page-toolbar"><div className="filter-tabs">{["Today","This week","This month","Last 3 months","Custom"].map(r => <button key={r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>{r}</button>)}</div></div>
      <div className="metric-grid">
        <MetricCard label="Points earned" value={allPoints} detail="Selected range" accent="sage" />
        <MetricCard label="Completion rate" value="84%" detail="+6% vs previous" accent="blue" />
        <MetricCard label="Missed occurrences" value="5" detail="Within grace period: 2" accent="gold" />
        <MetricCard label="Target achieved" value="3/4" detail="Weekly and monthly" accent="coral" />
      </div>
      <div className="dashboard-grid">
        <section className="panel chart-panel wide"><PanelHeader title="Daily performance" action={range} /><div className="line-chart"><svg viewBox="0 0 700 220" role="img"><path d="M20 170 C100 150,120 90,190 120 S290 180,350 110 S470 50,530 90 S640 60,680 35" fill="none" stroke="#668b78" strokeWidth="5" /><path d="M20 170 C100 150,120 90,190 120 S290 180,350 110 S470 50,530 90 S640 60,680 35 L680 200 L20 200 Z" fill="#668b78" opacity=".08" /></svg></div></section>
        <section className="panel"><PanelHeader title="Points by category" /><div className="category-bars">{["Health","Learning","Career","Personal","Finance"].map((c,i) => <div key={c}><span>{c}</span><div><i style={{ width: `${[92,76,68,54,35][i]}%` }} /></div><b>{[320,260,220,180,120][i]}</b></div>)}</div></section>
      </div>
    </div>
  );
}

function NotificationPanel({ state, setState, navigate, close }) {
  const active = state.notifications.filter(n => !n.dismissed);
  const markRead = id => setState(s => ({ ...s, notifications: s.notifications.map(n => n.id === id ? { ...n, read: true } : n) }));
  const dismiss = id => setState(s => ({ ...s, notifications: s.notifications.map(n => n.id === id ? { ...n, dismissed: true, read: true } : n) }));
  return (
    <div className="notification-popover">
      <div className="notification-head"><h3>Notifications</h3><button onClick={close}>×</button></div>
      {active.length ? active.slice(0,5).map(n => <div className={n.read ? "notice-item" : "notice-item unread"} key={n.id} onClick={() => { markRead(n.id); navigate(n.type === "pending" ? "Tasks" : "Notifications"); }}><div className="notice-icon">{n.type === "pending" ? "✓" : n.type === "milestone" ? "⚑" : "▥"}</div><div><strong>{n.title}</strong><p>{n.body}</p></div><button onClick={e => { e.stopPropagation(); dismiss(n.id); }}>×</button></div>) : <EmptyState title="You're all caught up" text="No active notifications." />}
    </div>
  );
}

function NotificationsPage({ state, setState, navigate }) {
  const active = state.notifications.filter(n => !n.dismissed);
  const markRead = id => setState(s => ({ ...s, notifications: s.notifications.map(n => n.id === id ? { ...n, read: true } : n) }));
  const dismiss = id => setState(s => ({ ...s, notifications: s.notifications.map(n => n.id === id ? { ...n, dismissed: true, read: true } : n) }));
  return (
    <div className="content">
      <section className="panel notifications-page">
        <PanelHeader title="Notification history" action="All active" />
        {active.map(n => <div className={n.read ? "notice-row" : "notice-row unread"} key={n.id} onClick={() => { markRead(n.id); navigate(n.type === "pending" ? "Tasks" : "Notifications"); }}><div className="notice-icon">{n.type === "pending" ? "✓" : "⚑"}</div><div><strong>{n.title}</strong><p>{n.body}</p><small>{formatDate(n.date)}</small></div><button onClick={e => { e.stopPropagation(); dismiss(n.id); }}>Dismiss</button></div>)}
        {!active.length && <EmptyState title="No active notifications" text="New updates will appear here." />}
      </section>
    </div>
  );
}

function SettingsPage({ state, setState, notify }) {
  const [resetStep, setResetStep] = useState(0);
  const [resetText, setResetText] = useState("");
  const settings = state.settings;
  const update = (key, value) => setState(s => ({ ...s, settings: { ...s.settings, [key]: value } }));
  const hardReset = () => {
    if (resetText !== "RESET") return;
    localStorage.removeItem("rhythm-state");
    setState({ ...seed, tasks: [], habits: [], goals: [], journeys: [], notifications: [], ledger: [] });
    setResetStep(0); setResetText(""); notify("Application data reset");
  };
  return (
    <div className="content settings-grid">
      <section className="panel settings-card"><h2>Preferences</h2><label>Timezone<select value={settings.timezone} onChange={e => update("timezone", e.target.value)}><option>Asia/Kolkata</option><option>UTC</option><option>America/New_York</option><option>Europe/London</option></select></label><label>Grace period (hours)<input type="number" min="1" max="168" value={settings.graceHours} onChange={e => update("graceHours", Number(e.target.value))} /></label><label>Daily notification time<input type="time" value={settings.dailyTime} onChange={e => update("dailyTime", e.target.value)} /></label></section>
      <section className="panel settings-card"><h2>Point targets</h2><label>Daily target<input type="number" value={settings.dailyTarget} onChange={e => update("dailyTarget", Number(e.target.value))} /></label><label>Weekly target<input type="number" value={settings.weeklyTarget} onChange={e => update("weeklyTarget", Number(e.target.value))} /></label><label>Monthly target<input type="number" value={settings.monthlyTarget} onChange={e => update("monthlyTarget", Number(e.target.value))} /></label></section>
      <section className="panel settings-card"><h2>Notification types</h2>{["Daily pending tasks","Weekly progress","Monthly progress","Milestone achieved","Streak at risk","Points target reminder"].map(name => <label className="toggle-row" key={name}><span>{name}</span><input type="checkbox" defaultChecked /></label>)}</section>
      <section className="panel settings-card danger-card"><h2>Data management</h2><p>Reset all application data while keeping your login identity.</p>{resetStep === 0 ? <button className="danger-button" onClick={() => setResetStep(1)}>Reset application data</button> : resetStep === 1 ? <div className="reset-confirm"><p>Type <strong>RESET</strong> to continue.</p><input value={resetText} onChange={e => setResetText(e.target.value)} /><button disabled={resetText !== "RESET"} onClick={() => setResetStep(2)}>Continue</button></div> : <div className="reset-confirm"><p>This permanently removes tasks, habits, goals, history and notifications.</p><button className="danger-button" onClick={hardReset}>Final confirmation: reset</button><button onClick={() => setResetStep(0)}>Cancel</button></div>}</section>
    </div>
  );
}

function EmptyState({ title, text }) {
  return <div className="empty-state"><span>○</span><h3>{title}</h3><p>{text}</p></div>;
}

function Modal({ kind, state, setState, close, notify }) {
  const [form, setForm] = useState({ title: "", description: "", category: "Personal", importance: "Medium", difficulty: "Medium", recurrence: "Daily", repeatable: false, maxRepetitions: 1, dueDate: todayKey(), targetDate: shiftDate(30), duration: 21 });
  const set = (key, value) => setForm(s => ({ ...s, [key]: value }));
  const suggested = pointMatrix(form.importance, form.difficulty);
  const submit = e => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const id = `${kind}-${Date.now()}`;
    if (kind === "task") setState(s => ({ ...s, tasks: [...s.tasks, { id, title: form.title, description: form.description, category: form.category, importance: form.importance, difficulty: form.difficulty, dueDate: form.dueDate, recurrence: form.recurrence, repeatable: form.repeatable, maxRepetitions: form.repeatable ? Number(form.maxRepetitions) : 1, points: suggested, completions: 0 }] }));
    if (kind === "habit") setState(s => ({ ...s, habits: [...s.habits, { id, title: form.title, category: form.category, streak: 0, consistency: 0, color: "#72a789", history: [] }] }));
    if (kind === "goal") setState(s => ({ ...s, goals: [...s.goals, { id, title: form.title, category: form.category, targetDate: form.targetDate, progress: 0, current: 0, target: 100, unit: "%" }] }));
    if (kind === "journey") setState(s => ({ ...s, journeys: [{ id, title: form.title, duration: Number(form.duration), startDate: todayKey(), streak: 0, consistency: 0, milestones: [Number(form.duration)] }, ...s.journeys] }));
    notify(`${kind[0].toUpperCase() + kind.slice(1)} created`);
    close();
  };
  const title = kind === "task" ? "Create task" : kind === "habit" ? "Create habit" : kind === "goal" ? "Create goal" : "Start discipline journey";
  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && close()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-header"><h2>{title}</h2><button type="button" onClick={close}>×</button></div>
        <label>Name<input autoFocus required value={form.title} onChange={e => set("title", e.target.value)} placeholder={kind === "task" ? "e.g. Evening walk" : "Name"} /></label>
        {kind !== "journey" && <label>Category<select value={form.category} onChange={e => set("category", e.target.value)}>{["Health","Career","Learning","Finance","Personal"].map(c => <option key={c}>{c}</option>)}</select></label>}
        {kind === "task" && <>
          <div className="form-grid"><label>Importance<select value={form.importance} onChange={e => set("importance", e.target.value)}>{["Low","Medium","High"].map(v => <option key={v}>{v}</option>)}</select></label><label>Difficulty<select value={form.difficulty} onChange={e => set("difficulty", e.target.value)}>{["Easy","Medium","Hard"].map(v => <option key={v}>{v}</option>)}</select></label></div>
          <div className="form-grid"><label>Due date<input type="date" value={form.dueDate} onChange={e => set("dueDate", e.target.value)} /></label><label>Recurrence<select value={form.recurrence} onChange={e => set("recurrence", e.target.value)}>{["One-time","Daily","Weekly","Monthly","Quarterly","Half-yearly","Yearly","Custom"].map(v => <option key={v}>{v}</option>)}</select></label></div>
          <label className="toggle-row"><span>Allow multiple completions</span><input type="checkbox" checked={form.repeatable} onChange={e => set("repeatable", e.target.checked)} /></label>
          {form.repeatable && <label>Maximum repetitions<input type="number" min="1" max="100" value={form.maxRepetitions} onChange={e => set("maxRepetitions", e.target.value)} /></label>}
          <div className="point-preview"><span>Suggested points</span><strong>{suggested} pts</strong></div>
        </>}
        {kind === "goal" && <label>Target date<input type="date" value={form.targetDate} onChange={e => set("targetDate", e.target.value)} /></label>}
        {kind === "journey" && <label>Duration<select value={form.duration} onChange={e => set("duration", e.target.value)}>{[21,60,90].map(v => <option value={v} key={v}>{v} days</option>)}<option value="45">Custom · 45 days</option></select></label>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={close}>Cancel</button><button type="submit" className="primary-button">Create</button></div>
      </form>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);

