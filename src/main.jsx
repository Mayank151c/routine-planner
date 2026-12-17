import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { createDefaultForm, createNewUserState, DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from "./data/defaults";
import { formatCalendarDate, recurrenceLabel, recurrencePeriod, shiftCalendarDate, shiftDate, todayKey, utcTimestamp } from "./data/dates";
import { createDemoSeedState } from "./data/seed";
import { firebaseConfigured } from "./firebase/client";
import { createAccountWithEmail, loadCloudState, loginWithEmail, saveCloudState, signOutUser, subscribeToUser, waitForCloudWrites } from "./firebase/repository";
import { registerPwa } from "./pwa";
import "./styles.css";

const createId = (prefix) => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
const priorityRank = { High: 0, Medium: 1, Low: 2 };
const sortGoalsByPriority = goals => [...goals].sort((a, b) =>
  (priorityRank[a.importance] ?? priorityRank.Medium) - (priorityRank[b.importance] ?? priorityRank.Medium)
);
const icons = {
  dashboard: "⌂", tasks: "✓", habits: "flame", goals: "target", journey: "⚑",
  analytics: "chart", settings: "⚙"
};
function loadState() {
  try {
    const savedState = JSON.parse(localStorage.getItem("rhythm-state"));
    if (!savedState) return createDemoSeedState();
    const goals = (savedState.goals || []).map(goal => goal.targetHours ? goal : ({
      ...goal,
      description: goal.description || "Complete linked tasks to make progress.",
      importance: goal.importance || "Medium",
      startDate: goal.startDate || todayKey(savedState.settings?.timezone || DEFAULT_SETTINGS.timezone),
      targetHours: 30,
      target: 30,
      current: Math.min(30, Number(((goal.progress || 0) * 0.3).toFixed(1))),
      unit: "hours"
    })).map(goal => ({
      ...goal,
      endDate: goal.endDate || goal.targetDate || null
    })).map(goal => goal.current >= goal.target && !goal.completedAt ? {
      ...goal,
      completedAt: utcTimestamp(),
      completedDate: todayKey(savedState.settings?.timezone || DEFAULT_SETTINGS.timezone),
      progress: 100
    } : goal);
    const tasks = (savedState.tasks || []).map(task => ({
      ...task,
      startDate: task.startDate || task.dueDate || todayKey(savedState.settings?.timezone || DEFAULT_SETTINGS.timezone),
      endDate: task.endDate || (task.recurrence === "One-time" ? task.dueDate : null),
      goalContributionHours: task.goalId && !task.goalContributionHours ? 1 : task.goalContributionHours
    }));
    const habits = (savedState.habits || []).map(habit => ({
      ...habit,
      milestoneBonuses: habit.milestoneBonuses || { 21: 5, 50: 10, 90: 20 },
      startDate: habit.startDate || habit.history?.[0]?.date || shiftDate(-(habit.history?.length || 1) + 1, savedState.settings?.timezone || DEFAULT_SETTINGS.timezone),
      endDate: habit.endDate || null,
      history: (habit.history || []).map((entry, index, history) => typeof entry === "number"
        ? { date: shiftDate(index - history.length + 1, savedState.settings?.timezone || DEFAULT_SETTINGS.timezone), completed: entry }
        : entry)
    }));
    return {
      ...createNewUserState(),
      ...savedState,
      tasks,
      goals,
      habits,
      settings: { ...DEFAULT_SETTINGS, ...savedState.settings }
    };
  } catch {
    return createDemoSeedState();
  }
}

function Dashboard({ state, allPoints, pointsToday, onComplete, onUndo, navigate, openModal }) {
  const target = state.settings.dailyTarget || 50;
  const currentDate = effectiveToday(state.settings);
  const currentDay = new Date(`${currentDate}T12:00:00Z`).getUTCDay();
  const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;
  const weekPoints = Array.from({ length: 7 }, (_, index) => {
    const date = shiftCalendarDate(currentDate, mondayOffset + index);
    const amount = state.ledger
      .filter(entry => (entry.occurrenceDate || entry.date) === date)
      .reduce((sum, entry) => sum + entry.amount, 0);
    return {
      date,
      amount,
      achieved: amount >= target,
      label: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index]
    };
  });
  const maxWeekPoints = Math.max(target, 1, ...weekPoints.map(day => day.amount));
  const taskEntries = state.tasks.filter(task => isTaskScheduled(task, currentDate)).flatMap(task => {
    const occurrence = getTaskOccurrence(state, task.id, currentDate);
    return Array.from({ length: Math.min(occurrence.count + 1, task.maxRepetitions) }, (_, repetition) => ({ task, repetition, occurrence }));
  });
  return (
    <div className="content">
      <div className="dashboard-grid">
        <section className="panel tasks-panel">
          <PanelHeader title={state.settings.showTestDate ? `Tasks for ${formatDate(currentDate)}` : "Today's tasks"} action="View all" onAction={() => navigate("Tasks")} />
          <div className="task-list">
            {taskEntries.map(({ task, repetition, occurrence }) => {
              const completed = repetition < occurrence.count;
              const linkedGoal = state.goals.find(goal => goal.id === task.goalId);
              const linkedHabit = state.habits.find(habit => habit.id === task.habitId);
              return <div className={completed ? "task-row done" : "task-row"} key={`${task.id}-${repetition}`}>
                <button className="check" onClick={() => completed ? onUndo(task.id, repetition) : onComplete(task.id)} aria-label={`${completed ? "Undo" : "Complete"} ${task.title}${task.maxRepetitions > 1 ? `, repetition ${repetition + 1}` : ""}`}>{completed ? "✓" : ""}</button>
                <div className="task-copy"><strong>{task.title}</strong><span>{task.category} · {task.recurrence}{task.maxRepetitions > 1 ? ` · ${repetition + 1} of ${task.maxRepetitions}` : ""}{linkedGoal ? ` · Goal: ${linkedGoal.title}` : ""}{linkedHabit ? ` · Habit: ${linkedHabit.title}` : ""}</span></div>
                <span className="points-pill">+{getTaskAwardPoints(task, state)}</span>
              </div>;
            })}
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
          {state.habits.filter(h => isActiveOnDate(h, effectiveToday(state.settings))).map(h => {
            const metrics = getHabitMetrics(h, effectiveToday(state.settings));
            return <div className="mini-habit" key={h.id}><span className="habit-dot" style={{ background: h.color }}></span><strong>{h.title}</strong><div className="bar"><i style={{ width: `${metrics.consistency}%`, background: h.color }} /></div><b>{metrics.consistency}%</b></div>;
          })}
          </div>
        </section>

        <section className="panel chart-panel">
          <PanelHeader title="Points trend" action="This week" onAction={() => navigate("Analytics")} />
          <div className="bar-chart">
            {weekPoints.map(day => <div key={day.date} title={`${formatDate(day.date)}: ${day.amount} points · ${day.achieved ? "Target achieved" : `${Math.max(0, target - day.amount)} remaining`}`}><i className={day.achieved ? "target-met" : "target-missed"} style={{ height: `${Math.max(3, day.amount / maxWeekPoints * 100)}%` }} /><span>{day.label}</span></div>)}
          </div>
        </section>

        <section className="panel goal-panel">
          <PanelHeader title="Goal progress" action="View goals" onAction={() => navigate("Goals")} />
          {sortGoalsByPriority(state.goals.filter(goal => !goal.completedAt && isActiveOnDate(goal, effectiveToday(state.settings)))).slice(0, 3).map(goal => (
            <div className="goal-row" key={goal.id}><div><strong>{goal.title}</strong><span>{goal.endDate ? `Active until ${formatDate(goal.endDate)}` : "Ongoing"}</span></div><div className="goal-progress"><i style={{ width: `${goal.progress}%` }} /></div><b>{formatGoalProgress(goal.progress)}</b></div>
          ))}
        </section>
      </div>
    </div>
  );
}

function CoinIcon() {
  return <svg className="coin-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M14.8 8.7c-.7-.6-1.6-.9-2.8-.9-1.5 0-2.6.7-2.6 1.8 0 2.8 5.2 1 5.2 3.8 0 1.1-1.1 1.9-2.7 1.9-1.2 0-2.3-.4-3.1-1.1M12 5.9v2M12 15.3v2" /></svg>;
}

function BellIcon() {
  return <svg className="bell-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 9a5.5 5.5 0 0 1 11 0c0 6 2.5 6 2.5 7H4c0-1 2.5-1 2.5-7ZM10 19h4" /></svg>;
}

function TrashIcon() {
  return <svg className="trash-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></svg>;
}

function EditIcon() {
  return <svg className="edit-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5 5 5M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" /></svg>;
}

function NavigationIcon({ name }) {
  if (name === "habits") return <svg className="nav-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 3.5c.8 3.2-1.5 4.3-3 6.2-1.3 1.7-.8 3.4.4 4.2-.2-1.7.9-2.8 2.2-3.8.3 2.5 3.5 3 3.5 5.7 0 2.8-2.3 4.7-5 4.7-3.4 0-6.1-2.5-6.1-6 0-4.8 4.6-7.4 8-11Z" /></svg>;
  if (name === "goals") return <svg className="nav-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="13" r="7" /><circle cx="11" cy="13" r="3" /><path d="m14 10 6-6M16 4h4v4" /></svg>;
  if (name === "analytics") return <svg className="nav-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V9M11 19V5M17 19v-7M3 21h18" /></svg>;
  return <span>{icons[name]}</span>;
}

function MetricCard({ label, value, detail, accent }) {
  return <article className={`metric-card ${accent}`}><div className="metric-top"><span>{label}</span><i>•••</i></div><strong>{value}</strong><small>{detail}</small></article>;
}
function PanelHeader({ title, action, onAction }) {
  return <div className="panel-header"><h2>{title}</h2>{action && <button onClick={onAction}>{action} ›</button>}</div>;
}

function TasksPage({ state, setState, onComplete, onUndo, openModal, notify }) {
  const [filter, setFilter] = useState("All");
  const [taskToDelete, setTaskToDelete] = useState(null);
  const occurrenceDate = effectiveToday(state.settings);
  const tasks = state.tasks
    .filter(task => isTaskScheduled(task, occurrenceDate))
    .filter(task => filter === "All" || task.category === filter);
  const taskEntries = tasks.flatMap(task => {
    const occurrence = getTaskOccurrence(state, task.id, occurrenceDate);
    return Array.from({ length: Math.min(occurrence.count + 1, task.maxRepetitions) }, (_, repetition) => ({ task, repetition, occurrence }));
  });
  const activeAwards = task => {
    return getTaskOccurrence(state, task.id, occurrenceDate).entries;
  };
  const deletePoints = taskToDelete ? activeAwards(taskToDelete).reduce((sum, entry) => sum + entry.amount, 0) : 0;
  const confirmDelete = () => {
    if (!taskToDelete) return;
    const deletedTask = taskToDelete;
    setState(s => {
      const awards = getTaskOccurrence(s, deletedTask.id, occurrenceDate).entries;
      const activeCompletionIds = new Set(awards.map(entry => entry.completionId));
      const corrections = awards.map(entry => ({
        id: createId("correction"),
        taskId: deletedTask.id,
        completionId: entry.completionId,
        type: "task_adjustment",
        reason: "task_deleted",
        reversesTransactionId: entry.id,
        amount: -entry.amount,
        title: `Task deleted: ${entry.title}`,
        date: effectiveToday(s.settings),
        occurrenceDate: effectiveToday(s.settings),
        createdAt: utcTimestamp(),
        timeZone: s.settings.timezone
      }));
      const contributionIds = new Set(activeCompletionIds);
      const activeGoalProgress = (s.goalProgress || []).filter(entry =>
        entry.amount > 0 &&
        contributionIds.has(entry.completionId) &&
        entry.taskId === deletedTask.id &&
        !(s.goalProgress || []).some(adjustment => adjustment.reversesTransactionId === entry.id)
      );
      const goalCorrections = activeGoalProgress.map(entry => ({
        id: createId("goal-correction"),
        goalId: entry.goalId,
        taskId: entry.taskId,
        completionId: entry.completionId,
        amount: -entry.amount,
        reason: "task_deleted",
        reversesTransactionId: entry.id,
        occurrenceDate: entry.occurrenceDate,
        createdAt: utcTimestamp(),
        timeZone: s.settings.timezone
      }));
      const habitProgress = (s.habitOccurrences || []).filter(entry =>
        !entry.reversesOccurrenceId &&
        activeCompletionIds.has(entry.completionId) &&
        entry.taskId === deletedTask.id &&
        !(s.habitOccurrences || []).some(adjustment => adjustment.reversesOccurrenceId === entry.id)
      );
      const habitReplacements = new Map();
      habitProgress.forEach(entry => {
        const replacementTask = s.tasks.find(task =>
          task.id !== deletedTask.id &&
          task.habitId === entry.habitId &&
          getTaskOccurrence(s, task.id, entry.date).count > 0
        );
        const replacement = replacementTask
          ? getTaskOccurrence(s, replacementTask.id, entry.date).entries[0]
          : null;
        if (replacement) habitReplacements.set(entry.id, replacement);
      });
      const reversibleHabitProgress = habitProgress.filter(entry => !habitReplacements.has(entry.id));
      const habitCorrections = reversibleHabitProgress.map(entry => ({
        id: createId("habit-correction"),
        habitId: entry.habitId,
        taskId: entry.taskId,
        completionId: entry.completionId,
        type: "habit_adjustment",
        reason: "task_deleted",
        previousHistoryValue: entry.previousHistoryValue,
        previousHistoryExists: entry.previousHistoryExists,
        previousStreak: entry.previousStreak,
        previousConsistency: entry.previousConsistency,
        reversesOccurrenceId: entry.id,
        date: entry.date,
        createdAt: utcTimestamp(),
        timeZone: s.settings.timezone
      }));
      return {
        ...s,
        tasks: s.tasks.filter(task => task.id !== deletedTask.id),
        ledger: [...corrections, ...s.ledger],
        habitOccurrences: [
          ...habitCorrections,
          ...(s.habitOccurrences || []).map(entry => habitReplacements.has(entry.id) ? {
            ...entry,
            taskId: habitReplacements.get(entry.id).taskId,
            completionId: habitReplacements.get(entry.id).completionId
          } : entry)
        ],
        habits: s.habits.map(habit => {
          if (!reversibleHabitProgress.some(entry => entry.habitId === habit.id)) return habit;
          const progress = reversibleHabitProgress.find(entry => entry.habitId === habit.id);
          const history = progress.previousHistoryExists
            ? updateHabitHistory(habit.history, progress.date, progress.previousHistoryValue ?? 0)
            : habit.history.filter(entry => entry.date !== progress.date);
          return {
            ...habit,
            streak: progress.previousStreak ?? Math.max(0, habit.streak - 1),
            history,
            consistency: progress.previousConsistency ?? Math.round((history.filter(Boolean).length / Math.max(1, history.length)) * 100)
          };
        }),
        goalProgress: [...goalCorrections, ...(s.goalProgress || [])],
        goals: s.goals.map(goal => activeGoalProgress.some(entry => entry.goalId === goal.id)
          ? (() => {
            const hoursRemoved = activeGoalProgress.filter(entry => entry.goalId === goal.id).reduce((sum, entry) => sum + entry.amount, 0);
            const current = Number(Math.max(0, goal.current - hoursRemoved).toFixed(2));
            return {
            ...goal,
            current,
            progress: Math.max(0, (current / goal.target) * 100),
            completedAt: current >= goal.target ? goal.completedAt : null,
            completedDate: current >= goal.target ? goal.completedDate : null
            };
          })()
          : goal)
      };
    });
    setTaskToDelete(null);
    notify(`${deletedTask.title} deleted`);
  };
  return (
    <div className="content">
      <div className="page-toolbar">
        <div className="filter-tabs">{["All","Health","Career","Learning","Personal","Finance"].map(f => <button className={filter === f ? "active" : ""} onClick={() => setFilter(f)} key={f}>{f}</button>)}</div>
        <button className="secondary-button" onClick={() => openModal("task")}>+ New task</button>
      </div>
      <section className="panel table-panel">
        <div className="task-table-head"><span>Task</span><span>Schedule</span><span>Points</span><span>Status</span></div>
        {taskEntries.map(({ task, repetition, occurrence }) => {
          const completed = repetition < occurrence.count;
          const linkedGoal = state.goals.find(goal => goal.id === task.goalId);
          const linkedHabit = state.habits.find(habit => habit.id === task.habitId);
          return <div className="task-table-row" key={`${task.id}-${repetition}`}>
            <div className="task-cell"><button className={`check${completed ? " checked" : ""}`} onClick={() => completed ? onUndo(task.id, repetition) : onComplete(task.id)} aria-label={`${completed ? "Undo" : "Complete"} ${task.title}${task.maxRepetitions > 1 ? `, repetition ${repetition + 1}` : ""}`}>{completed ? "✓" : ""}</button><div><strong>{task.title}</strong><span>{task.category} · {task.importance} · {task.difficulty}{task.maxRepetitions > 1 ? ` · ${repetition + 1}/${task.maxRepetitions}` : ""}{linkedGoal ? ` · Goal: ${linkedGoal.title}` : ""}{linkedHabit ? ` · Habit: ${linkedHabit.title}` : ""}</span></div></div>
            <span>{task.recurrence} · {task.recurrence === "One-time" ? formatDate(task.startDate) : recurrenceLabel(task.recurrence, occurrenceDate).replace(/^\d{4}-\d{2}-\d{2}$/, formatDate(occurrenceDate))}</span><b className="points-pill">+{getTaskAwardPoints(task, state)}</b>
            <div className="status-wrap"><span className={completed ? "status complete" : "status"}>{completed ? "Completed" : "Pending"}</span><button className="edit-button" aria-label={`Edit ${task.title}`} onClick={() => openModal("task", task)}><EditIcon /></button><button className="delete-button" aria-label={`Delete ${task.title}`} onClick={() => setTaskToDelete(task)}><TrashIcon /></button></div>
          </div>;
        })}
      </section>
      {taskToDelete && (
        <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && setTaskToDelete(null)}>
          <section className="confirmation-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-task-title" aria-describedby="delete-task-description">
            <div className="confirmation-icon"><TrashIcon /></div>
            <h2 id="delete-task-title">Delete “{taskToDelete.title}”?</h2>
            <p id="delete-task-description">This removes the task and reverses {deletePoints} active {deletePoints === 1 ? "point" : "points"}. The original completion history remains in the ledger.</p>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setTaskToDelete(null)}>Cancel</button>
              <button className="danger-button" onClick={confirmDelete}>Delete task</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function HabitsPage({ state, openModal }) {
  const currentDate = effectiveToday(state.settings);
  const currentMonth = currentDate.slice(0, 7);
  const daysInMonth = new Date(Number(currentMonth.slice(0, 4)), Number(currentMonth.slice(5, 7)), 0).getDate();
  const visibleHabits = state.habits.filter(habit => isActiveOnDate(habit, currentDate));
  return (
    <div className="content">
      <div className="page-toolbar"><h2>Consistency, not perfection</h2><button className="secondary-button" onClick={() => openModal("habit")}>+ New habit</button></div>
      <div className="cards-grid">
        {visibleHabits.map(habit => {
          const metrics = getHabitMetrics(habit, currentDate);
          const activeBonus = getHabitBonus(habit, metrics.streak);
          return (
          <section className="panel habit-card" key={habit.id}>
            <div className="habit-card-head"><span className="habit-icon" style={{ background: habit.color }}><NavigationIcon name="habits" /></span><button className="edit-button" aria-label={`Edit ${habit.title}`} onClick={() => openModal("habit", habit)}><EditIcon /></button></div>
            <h2>{habit.title}</h2><p>{habit.category} · Daily</p>
            <div className="habit-stats"><div><strong>{metrics.streak}</strong><span>day streak</span></div><div><strong>{metrics.consistency}%</strong><span>all-time consistency</span></div></div>
            <small className="habit-since">Tracking since {formatDate(habit.startDate)}</small>
            <div className="habit-milestones"><span>Milestones</span><b>21d +{habit.milestoneBonuses[21]}</b><b>50d +{habit.milestoneBonuses[50]}</b><b>90d +{habit.milestoneBonuses[90]}</b><small>{activeBonus ? `Active task bonus: +${activeBonus} pts` : "No streak bonus active"}</small></div>
            <div className="heatmap month-heatmap">{Array.from({ length: daysInMonth }, (_, index) => {
              const date = `${currentMonth}-${String(index + 1).padStart(2, "0")}`;
              const completed = habitHistoryForDate(habit, date);
              const available = date >= habit.startDate && date <= currentDate;
              return <i key={date} className={completed ? "on" : available ? "missed" : "future"} title={`${formatDate(date)}: ${completed ? "Complete" : available ? "Not completed" : "Not available"}`} style={completed ? { background: habit.color } : {}} />;
            })}</div>
          </section>
        );})}
      </div>
    </div>
  );
}

function GoalsPage({ state, openModal }) {
  const [completedRange, setCompletedRange] = useState("7");
  const goals = sortGoalsByPriority(state.goals);
  const activeGoals = goals.filter(goal => !goal.completedAt && isActiveOnDate(goal, effectiveToday(state.settings)));
  const completedGoals = goals.filter(goal => goal.completedAt && isActiveOnDate(goal, effectiveToday(state.settings))).filter(goal => {
    if (completedRange === "all") return true;
    const cutoff = shiftDate(-Number(completedRange), state.settings.timezone, new Date(`${effectiveToday(state.settings)}T12:00:00Z`));
    return goal.completedDate >= cutoff;
  });
  const renderGoal = goal => (
    <section className={`panel goal-card${goal.completedAt ? " completed-goal" : ""}`} key={goal.id}>
      <div className="goal-card-top"><div className="goal-chips"><span className="category-chip">{goal.category}</span><span className={`priority-chip ${goal.importance.toLowerCase()}`}>{goal.importance} priority</span></div><button className="goal-menu-button" aria-label={`Edit ${goal.title}`} onClick={() => openModal("goal", goal)}>•••</button></div>
      <h2>{goal.title}</h2>
      <p>{goal.description || "Complete linked tasks to make progress."}</p>
      <p>Target: {goal.targetHours || goal.target} hours · {goal.endDate ? `Until ${formatDate(goal.endDate)}` : "No end date"}</p>
      <div className="goal-big"><strong>{formatGoalProgress(goal.progress)}</strong><span>{Math.min(goal.current, goal.target)} of {goal.target} hours</span></div>
      <div className="goal-bar"><i style={{ width: `${goal.progress}%` }} /></div>
      <small className="goal-help">{goal.completedAt ? `Completed ${formatDate(goal.completedDate)}` : "Progress updates by the task's estimated hours on every completion."}</small>
    </section>
  );
  return (
    <div className="content">
      <div className="page-toolbar"><h2>Your goals</h2><button className="secondary-button" onClick={() => openModal("goal")}>+ New goal</button></div>
      <div className="cards-grid">{activeGoals.map(renderGoal)}</div>
      {!activeGoals.length && <section className="panel completed-empty"><p>No active goals.</p></section>}
      <section className="completed-goals-section">
        <div className="completed-goals-head">
          <div><h2>Completed goals</h2><span>{completedGoals.length} shown</span></div>
          <div className="completed-goal-controls">
            <label>Completed<select value={completedRange} onChange={event => setCompletedRange(event.target.value)}><option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label>
          </div>
        </div>
        <div className="cards-grid">{completedGoals.map(renderGoal)}</div>
        {!completedGoals.length && <section className="panel completed-empty"><p>No completed goals in this date range.</p></section>}
      </section>
    </div>
  );
}
function pointMatrix(importance, difficulty) {
  return ({ Easy: { Low: 2, Medium: 3, High: 4 }, Medium: { Low: 4, Medium: 6, High: 8 }, Hard: { Low: 6, Medium: 8, High: 10 } })[difficulty]?.[importance] || 6;
}
function formatDate(value) {
  if (!value) return "";
  return formatCalendarDate(value);
}

function formatGoalProgress(value) {
  return `${Number(value.toFixed(1))}%`;
}

function habitHistoryForDate(habit, date) {
  return habit.history?.find(entry => entry.date === date)?.completed ? 1 : 0;
}

function updateHabitHistory(history, date, completed) {
  const next = history?.some(entry => entry.date === date)
    ? history.map(entry => entry.date === date ? { ...entry, completed } : entry)
    : [...(history || []), { date, completed }];
  return next.sort((a, b) => a.date.localeCompare(b.date));
}

function getHabitMetrics(habit, currentDate) {
  const historyByDate = new Map((habit.history || []).map(entry => [entry.date, entry.completed]));
  const elapsedDays = Math.max(1, Math.round((new Date(`${currentDate}T12:00:00Z`) - new Date(`${habit.startDate}T12:00:00Z`)) / 86400000) + 1);
  const completedDays = (habit.history || []).filter(entry => entry.date >= habit.startDate && entry.date <= currentDate && entry.completed).length;
  let streak = 0;
  for (let offset = 0; offset < elapsedDays; offset += 1) {
    if (!historyByDate.get(shiftCalendarDate(currentDate, -offset))) break;
    streak += 1;
  }
  return {
    streak,
    consistency: Math.round(completedDays / elapsedDays * 100)
  };
}

function getHabitBonus(habit, streak) {
  if (!habit) return 0;
  const bonuses = habit.milestoneBonuses || {};
  if (streak >= 90) return Number(bonuses[90] || 0);
  if (streak >= 50) return Number(bonuses[50] || 0);
  if (streak >= 21) return Number(bonuses[21] || 0);
  return 0;
}

function getTaskAwardPoints(task, state, date = effectiveToday(state.settings)) {
  if (!task.habitId) return task.points;
  const habit = state.habits.find(item => item.id === task.habitId);
  if (!habit || !isActiveOnDate(habit, date)) return task.points;
  const history = habitHistoryForDate(habit, date)
    ? habit.history
    : updateHabitHistory(habit.history, date, 1);
  return Number(task.points) + getHabitBonus(habit, getHabitMetrics({ ...habit, history }, date).streak);
}

function effectiveToday(settings) {
  return settings.showTestDate && settings.testDate
    ? settings.testDate
    : todayKey(settings.timezone);
}

function getTaskOccurrence(state, taskId, date = effectiveToday(state.settings)) {
  const task = state.tasks.find(item => item.id === taskId);
  if (task && task.recurrence === "One-time" && task.startDate !== date) {
    return { entries: [], count: 0, completionIds: [], period: recurrencePeriod(task.recurrence, task.startDate) };
  }
  const recurrence = task?.recurrence || "Daily";
  const periodDate = recurrence === "One-time" ? task?.startDate || date : date;
  const period = recurrencePeriod(recurrence, periodDate);
  const entries = state.ledger
    .filter(entry =>
      entry.type === "task" &&
      entry.amount > 0 &&
      entry.taskId === taskId &&
      (entry.periodKey || recurrencePeriod(recurrence, entry.occurrenceDate || entry.date)) === period &&
      !state.ledger.some(adjustment => adjustment.reversesTransactionId === entry.id)
    )
    .sort((a, b) => (a.completionIndex || 0) - (b.completionIndex || 0));
  return {
    entries,
    count: entries.length,
    completionIds: entries.map(entry => entry.completionId).filter(Boolean),
    period
  };
}

function isActiveOnDate(item, date) {
  const startDate = item.startDate;
  const endDate = item.endDate;
  return (!startDate || date >= startDate) && (!endDate || date <= endDate);
}

function isTaskScheduled(task, date) {
  const startDate = task.startDate || task.dueDate;
  const endDate = task.endDate;
  if (task.recurrence === "One-time") return date === startDate;
  return isActiveOnDate(task, date);
}

function App({ initialState, onPersist, account, syncState, onSignOut, localDemo = false }) {
  const [state, setState] = useState(() => initialState || loadState());
  const [section, setSection] = useState("Dashboard");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!localDemo) localStorage.setItem("rhythm-state", JSON.stringify(state));
    if (onPersist) {
      const timeout = setTimeout(() => onPersist(state), 600);
      return () => clearTimeout(timeout);
    }
  }, [state, onPersist, localDemo]);
  useEffect(() => { if (toast) { const id = setTimeout(() => setToast(""), 2600); return () => clearTimeout(id); } }, [toast]);

  const unread = state.notifications.filter(n => !n.read && !n.dismissed).length;
  const currentDate = effectiveToday(state.settings);
  const pointsToday = state.ledger.filter(l => (l.occurrenceDate || l.date) === currentDate).reduce((sum, l) => sum + l.amount, 0);
  const allPoints = state.ledger.reduce((sum, l) => sum + l.amount, 0);

  const notify = (message) => setToast(message);
  const openModal = (kind, record = null) => setModal({ kind, record });
  const closeModal = () => setModal(null);

  const updateTaskCompletion = (id) => {
    const task = state.tasks.find(t => t.id === id);
    if (task && !isTaskScheduled(task, currentDate)) {
      notify(`This task is active from ${formatDate(task.startDate)}${task.endDate ? ` to ${formatDate(task.endDate)}` : ""}`);
      return;
    }
    const occurrence = task && getTaskOccurrence(state, task.id, currentDate);
    if (!task || occurrence.count >= task.maxRepetitions) return;
    setState(s => {
      const currentTask = s.tasks.find(t => t.id === id);
      if (!currentTask) return s;
      const occurrenceDate = effectiveToday(s.settings);
      const currentOccurrence = getTaskOccurrence(s, currentTask.id, occurrenceDate);
      if (currentOccurrence.count >= currentTask.maxRepetitions) return s;
      const transactionId = createId("task");
      const completionId = createId("completion");
      const completionIds = currentOccurrence.completionIds;
      const linkedGoal = s.goals.find(goal => goal.id === currentTask.goalId && isActiveOnDate(goal, occurrenceDate));
      const contributionHours = Number(currentTask.goalContributionHours || 0);
      const goalContribution = linkedGoal && contributionHours > 0 ? {
        id: createId("goal-progress"),
        goalId: linkedGoal.id,
        taskId: currentTask.id,
        completionId,
        amount: contributionHours,
        occurrenceDate,
        createdAt: utcTimestamp(),
        timeZone: s.settings.timezone
      } : null;
      const linkedHabit = s.habits.find(habit => habit.id === currentTask.habitId && isActiveOnDate(habit, occurrenceDate));
      const existingHabitOccurrence = (s.habitOccurrences || []).find(entry =>
        !entry.reversesOccurrenceId &&
        entry.habitId === currentTask.habitId &&
        entry.date === occurrenceDate &&
        !(s.habitOccurrences || []).some(adjustment => adjustment.reversesOccurrenceId === entry.id)
      );
      const habitOccurrence = linkedHabit && !existingHabitOccurrence ? {
        id: createId("habit-occurrence"),
        habitId: linkedHabit.id,
        taskId: currentTask.id,
        completionId,
        previousHistoryValue: habitHistoryForDate(linkedHabit, occurrenceDate),
        previousHistoryExists: linkedHabit.history?.some(entry => entry.date === occurrenceDate) || false,
        previousStreak: linkedHabit.streak,
        previousConsistency: linkedHabit.consistency,
        date: occurrenceDate,
        createdAt: utcTimestamp(),
        timeZone: s.settings.timezone
      } : null;
      const nextHabitHistory = linkedHabit && habitOccurrence
        ? updateHabitHistory(linkedHabit.history, occurrenceDate, 1)
        : linkedHabit?.history;
      const projectedHabitStreak = linkedHabit ? getHabitMetrics({ ...linkedHabit, history: nextHabitHistory }, occurrenceDate).streak : 0;
      const awardedPoints = currentTask.points + (linkedHabit ? getHabitBonus(linkedHabit, projectedHabitStreak) : 0);
      return {
        ...s,
        tasks: s.tasks.map(t => t.id === id ? {
          ...t,
          completionDate: occurrenceDate,
          completions: currentOccurrence.count + 1,
          completionIds: [...completionIds, completionId]
        } : t),
        ledger: [{ id: transactionId, taskId: currentTask.id, category: currentTask.category, completionId, completionIndex: currentOccurrence.count, periodKey: currentOccurrence.period, type: "task", amount: awardedPoints, basePoints: currentTask.points, habitBonus: awardedPoints - currentTask.points, title: currentTask.title, date: occurrenceDate, occurrenceDate, createdAt: utcTimestamp(), timeZone: s.settings.timezone }, ...s.ledger],
        goalProgress: goalContribution ? [goalContribution, ...(s.goalProgress || [])] : (s.goalProgress || []),
        habitOccurrences: habitOccurrence ? [habitOccurrence, ...(s.habitOccurrences || [])] : (s.habitOccurrences || []),
        habits: habitOccurrence ? s.habits.map(habit => habit.id === linkedHabit.id ? {
          ...habit,
          history: nextHabitHistory,
        } : habit) : s.habits,
        goals: goalContribution ? s.goals.map(goal => {
          if (goal.id !== linkedGoal.id) return goal;
          const current = Number((goal.current + contributionHours).toFixed(2));
          const completed = current >= goal.target;
          return {
            ...goal,
            current,
            progress: Math.min(100, (current / goal.target) * 100),
            completedAt: completed ? goal.completedAt || utcTimestamp() : goal.completedAt,
            completedDate: completed ? goal.completedDate || occurrenceDate : goal.completedDate
          };
        }) : s.goals
      };
    });
    notify("Completion recorded");
  };

  const undoTaskCompletion = (id, repetition) => {
    const task = state.tasks.find(t => t.id === id);
    const occurrence = task && getTaskOccurrence(state, task.id, currentDate);
    const completionId = occurrence?.entries[repetition]?.completionId;
    const award = task && state.ledger.find(entry =>
      entry.amount > 0 &&
      entry.type === "task" &&
      (entry.periodKey || recurrencePeriod(task?.recurrence || "Daily", entry.occurrenceDate || entry.date)) === occurrence.period &&
      (entry.taskId ? entry.taskId === task.id : entry.title === task.title) &&
      (completionId ? entry.completionId === completionId : entry.completionIndex === undefined || entry.completionIndex === repetition) &&
      !state.ledger.some(adjustment => adjustment.reversesTransactionId === entry.id)
    );
    if (!task || !award || occurrence.count <= 0) {
      notify("This completion cannot be corrected because its point record is unavailable");
      return;
    }

    setState(s => {
      const currentTask = s.tasks.find(t => t.id === id);
      const currentOccurrence = currentTask && getTaskOccurrence(s, currentTask.id, currentDate);
      const currentCompletionId = currentOccurrence?.entries[repetition]?.completionId;
      const transaction = s.ledger.find(entry =>
        entry.amount > 0 &&
        entry.type === "task" &&
        (entry.periodKey || recurrencePeriod(currentTask?.recurrence || "Daily", entry.occurrenceDate || entry.date)) === currentOccurrence?.period &&
        (entry.taskId ? entry.taskId === currentTask?.id : entry.title === currentTask?.title) &&
        (currentCompletionId ? entry.completionId === currentCompletionId : entry.completionIndex === undefined || entry.completionIndex === repetition) &&
        !s.ledger.some(adjustment => adjustment.reversesTransactionId === entry.id)
      );
      if (!currentTask || currentOccurrence.count <= 0 || !transaction) return s;
      const contribution = (s.goalProgress || []).find(entry =>
        entry.amount > 0 &&
        entry.completionId === currentCompletionId &&
        !(s.goalProgress || []).some(adjustment => adjustment.reversesTransactionId === entry.id)
      );
      const habitOccurrence = (s.habitOccurrences || []).find(entry =>
        !entry.reversesOccurrenceId &&
        entry.completionId === currentCompletionId &&
        entry.taskId === currentTask.id &&
        !(s.habitOccurrences || []).some(adjustment => adjustment.reversesOccurrenceId === entry.id)
      );
      const replacementHabitAward = habitOccurrence && s.ledger.find(entry => {
        const linkedTask = s.tasks.find(task => task.id === entry.taskId);
        return entry.type === "task" &&
          entry.amount > 0 &&
          entry.completionId !== currentCompletionId &&
          linkedTask?.habitId === habitOccurrence.habitId &&
          (entry.occurrenceDate || entry.date) === habitOccurrence.date &&
          !s.ledger.some(adjustment => adjustment.reversesTransactionId === entry.id);
      });

      return {
        ...s,
        tasks: s.tasks.map(t => t.id === id ? {
          ...t,
          completionDate: currentDate,
          completions: Math.max(0, currentOccurrence.count - 1),
          completionIds: currentOccurrence.completionIds.filter(entryId => entryId !== currentCompletionId)
        } : t),
        ledger: [{
          id: createId("correction"),
          taskId: currentTask.id,
          category: transaction.category,
          completionId: currentCompletionId,
          type: "task_adjustment",
          reversesTransactionId: transaction.id,
          amount: -transaction.amount,
          title: `Completion correction: ${transaction.title}`,
          date: effectiveToday(s.settings),
          occurrenceDate: effectiveToday(s.settings),
          createdAt: utcTimestamp(),
          timeZone: s.settings.timezone
        }, ...s.ledger],
        goalProgress: contribution ? [{
          id: createId("goal-correction"),
          goalId: contribution.goalId,
          taskId: contribution.taskId,
          completionId: contribution.completionId,
          amount: -contribution.amount,
          reason: "completion_undone",
          reversesTransactionId: contribution.id,
          occurrenceDate: contribution.occurrenceDate,
          createdAt: utcTimestamp(),
          timeZone: s.settings.timezone
        }, ...(s.goalProgress || [])] : (s.goalProgress || []),
        habitOccurrences: habitOccurrence
          ? replacementHabitAward
            ? (s.habitOccurrences || []).map(entry => entry.id === habitOccurrence.id ? {
              ...entry,
              taskId: replacementHabitAward.taskId,
              completionId: replacementHabitAward.completionId
            } : entry)
            : [{
              id: createId("habit-correction"),
              habitId: habitOccurrence.habitId,
              taskId: habitOccurrence.taskId,
              completionId: habitOccurrence.completionId,
              type: "habit_adjustment",
              reason: "completion_undone",
              previousHistoryValue: habitOccurrence.previousHistoryValue,
              previousHistoryExists: habitOccurrence.previousHistoryExists,
              previousStreak: habitOccurrence.previousStreak,
              previousConsistency: habitOccurrence.previousConsistency,
              reversesOccurrenceId: habitOccurrence.id,
              date: habitOccurrence.date,
              createdAt: utcTimestamp(),
              timeZone: s.settings.timezone
            }, ...(s.habitOccurrences || [])]
          : (s.habitOccurrences || []),
        habits: habitOccurrence && !replacementHabitAward ? s.habits.map(habit => {
          if (habit.id !== habitOccurrence.habitId) return habit;
          const history = habitOccurrence.previousHistoryExists
            ? updateHabitHistory(habit.history, habitOccurrence.date, habitOccurrence.previousHistoryValue ?? 0)
            : habit.history.filter(entry => entry.date !== habitOccurrence.date);
          return {
            ...habit,
            streak: habitOccurrence.previousStreak ?? Math.max(0, habit.streak - 1),
            history,
            consistency: habitOccurrence.previousConsistency ?? Math.round((history.filter(Boolean).length / Math.max(1, history.length)) * 100)
          };
        }) : s.habits,
        goals: contribution ? s.goals.map(goal => {
          if (goal.id !== contribution.goalId) return goal;
          const current = Number(Math.max(0, goal.current - contribution.amount).toFixed(2));
          return {
            ...goal,
            current,
            progress: Math.max(0, (current / goal.target) * 100),
            completedAt: current >= goal.target ? goal.completedAt : null,
            completedDate: current >= goal.target ? goal.completedDate : null
          };
        }) : s.goals
      };
    });
    notify("Completion undone and points corrected");
  };

  const navigate = (name) => { setSection(name); setNoticeOpen(false); };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate("Dashboard")}><span className="brand-mark">R</span><span>Rhythm</span></button>
        <nav>
          {["Dashboard","Tasks","Habits","Goals","Analytics","Settings"].map(name => (
            <button key={name} aria-label={name} className={section === name ? "nav-item active" : "nav-item"} onClick={() => navigate(name)}>
              <span className="nav-icon"><NavigationIcon name={name.toLowerCase()} /></span><span>{name}</span>
            </button>
          ))}
        </nav>
        <div className="profile">
          <div className="avatar">{account?.email?.slice(0, 2).toUpperCase() || "MC"}</div><div><strong>{account?.displayName || account?.email || "Mayank C."}</strong><small>{syncState || "Personal workspace"}</small>{account && <button className="sign-out-button" onClick={onSignOut}>Sign out</button>}</div>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <button className="mobile-brand" onClick={() => navigate("Dashboard")}>R</button>
          <div><p className="eyebrow">{formatCalendarDate(currentDate, { weekday: "long", month: "long", day: "numeric" })}</p><h1>{section}</h1></div>
          <div className="top-actions">
            {state.settings.showTestDate && <label className="test-date-control">Test date<input type="date" value={state.settings.testDate || currentDate} onChange={event => setState(current => ({ ...current, settings: { ...current.settings, testDate: event.target.value } }))} /></label>}
            <div className="header-points" aria-label={`All-time points: ${allPoints}`}><CoinIcon /><span><small>All-time points</small><strong>{allPoints}</strong></span></div>
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNoticeOpen(!noticeOpen)}><BellIcon />{unread > 0 && <span>{unread}</span>}</button>
          </div>
          {noticeOpen && <NotificationPanel state={state} setState={setState} navigate={navigate} close={() => setNoticeOpen(false)} />}
        </header>

        {section === "Dashboard" && <Dashboard state={state} pointsToday={pointsToday} onComplete={updateTaskCompletion} onUndo={undoTaskCompletion} navigate={navigate} openModal={openModal} />}
        {section === "Tasks" && <TasksPage state={state} setState={setState} onComplete={updateTaskCompletion} onUndo={undoTaskCompletion} openModal={openModal} notify={notify} />}
        {section === "Habits" && <HabitsPage state={state} openModal={openModal} />}
        {section === "Goals" && <GoalsPage state={state} openModal={openModal} />}
        {section === "Analytics" && <AnalyticsPage state={state} />}
        {section === "Notifications" && <NotificationsPage state={state} setState={setState} navigate={navigate} />}
        {section === "Settings" && <SettingsPage state={state} setState={setState} notify={notify} />}
      </main>

      {modal && <Modal kind={modal.kind} record={modal.record} state={state} setState={setState} close={closeModal} notify={notify} />}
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

function AnalyticsPage({ state }) {
  const [range, setRange] = useState("This month");
  const [customStart, setCustomStart] = useState(shiftDate(-29, state.settings.timezone));
  const [customEnd, setCustomEnd] = useState(effectiveToday(state.settings));
  const today = effectiveToday(state.settings);
  const rangeDates = {
    Today: [today, today],
    "This week": [shiftDate(-(new Date(`${today}T12:00:00Z`).getUTCDay() || 7) + 1, state.settings.timezone), today],
    "This month": [`${today.slice(0, 8)}01`, today],
    "Last 3 months": [shiftDate(-89, state.settings.timezone), today],
    "Last 6 months": [shiftDate(-179, state.settings.timezone), today],
    "Last 12 months": [shiftDate(-364, state.settings.timezone), today],
    Custom: [customStart, customEnd]
  };
  const [startDate, endDate] = rangeDates[range];
  const validRange = startDate && endDate && startDate <= endDate;
  const inRange = entry => {
    const date = entry.occurrenceDate || entry.date;
    return validRange && date >= startDate && date <= endDate;
  };
  const transactions = state.ledger.filter(inRange);
  const pointsEarned = transactions.reduce((sum, entry) => sum + entry.amount, 0);
  const activeAwards = transactions.filter(entry =>
    entry.type === "task" &&
    entry.amount > 0 &&
    !state.ledger.some(adjustment => adjustment.reversesTransactionId === entry.id)
  );
  const taskIds = state.tasks.reduce((ids, task) => ({ ...ids, [task.id]: task }), {});
  const completedCount = activeAwards.length;
  const dailyExpected = state.tasks.reduce((sum, task) => sum + task.maxRepetitions, 0);
  const elapsedDays = validRange
    ? Math.max(1, Math.round((new Date(`${endDate}T12:00:00Z`) - new Date(`${startDate}T12:00:00Z`)) / 86400000) + 1)
    : 1;
  const completionRate = dailyExpected > 0 ? Math.min(100, (completedCount / (dailyExpected * elapsedDays)) * 100) : 0;
  const dailyTotals = [];
  const chartDays = Math.min(elapsedDays, 31);
  const chartStep = Math.max(1, Math.ceil(elapsedDays / chartDays));
  for (let offset = 0; offset < elapsedDays; offset += chartStep) {
    const date = shiftCalendarDate(startDate, offset);
    const bucketEnd = shiftCalendarDate(date, Math.min(chartStep - 1, elapsedDays - 1 - offset));
    const amount = transactions.filter(entry => {
      const entryDate = entry.occurrenceDate || entry.date;
      return entryDate >= date && entryDate <= bucketEnd;
    }).reduce((sum, entry) => sum + entry.amount, 0);
    dailyTotals.push({ date, endDate: bucketEnd, amount });
  }
  const maxDaily = Math.max(1, ...dailyTotals.map(day => day.amount));
  const transactionById = state.ledger.reduce((entries, entry) => ({ ...entries, [entry.id]: entry }), {});
  const categories = ["Health", "Learning", "Career", "Personal", "Finance"].map(category => ({
    category,
    amount: transactions.filter(entry =>
      (entry.category || transactionById[entry.reversesTransactionId]?.category || taskIds[entry.taskId]?.category) === category
    ).reduce((sum, entry) => sum + entry.amount, 0)
  }));
  const maxCategory = Math.max(1, ...categories.map(item => item.amount));
  const milestonePoints = transactions.filter(entry => entry.type === "milestone" && entry.amount > 0).reduce((sum, entry) => sum + entry.amount, 0);
  const target = range === "Today"
    ? state.settings.dailyTarget
    : range === "This week"
      ? state.settings.weeklyTarget
      : state.settings.monthlyTarget * (range === "This month" ? 1 : Math.max(elapsedDays / 30, 1 / 30));
  return (
    <div className="content">
      <div className="page-toolbar analytics-toolbar"><div className="filter-tabs">{["Today","This week","This month","Last 3 months","Last 6 months","Last 12 months","Custom"].map(r => <button key={r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>{r}</button>)}</div>{range === "Custom" && <div className="custom-date-range"><label>From<input type="date" value={customStart} max={customEnd} onChange={event => setCustomStart(event.target.value)} /></label><label>To<input type="date" value={customEnd} min={customStart} max={today} onChange={event => setCustomEnd(event.target.value)} /></label></div>}</div>
      <div className="metric-grid">
        <MetricCard label="Points earned" value={pointsEarned} detail={`${formatDate(startDate)} – ${formatDate(endDate)}`} accent="sage" />
        <MetricCard label="Completion rate" value={formatGoalProgress(completionRate)} detail={`${completedCount} completed occurrences`} accent="blue" />
        <MetricCard label="Task points" value={pointsEarned - milestonePoints} detail="Net task points" accent="gold" />
        <MetricCard label="Target achieved" value={`${Math.round(target ? Math.min(100, pointsEarned / target * 100) : 0)}%`} detail={`${Math.round(target)} point target`} accent="coral" />
      </div>
      <div className="dashboard-grid">
        <section className="panel chart-panel wide"><PanelHeader title="Points performance" action={range} /><div className="analytics-bar-chart">{dailyTotals.map(day => <div key={day.date} title={`${formatDate(day.date)}${day.endDate !== day.date ? ` – ${formatDate(day.endDate)}` : ""}: ${day.amount} points`}><i style={{ height: `${Math.max(2, day.amount / maxDaily * 100)}%` }} /><span>{dailyTotals.length <= 10 ? formatDate(day.date) : ""}</span></div>)}</div></section>
        <section className="panel"><PanelHeader title="Points by category" /><div className="category-bars">{categories.map(item => <div key={item.category}><span>{item.category}</span><div><i style={{ width: `${item.amount / maxCategory * 100}%` }} /></div><b>{item.amount}</b></div>)}</div></section>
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
    setState(createNewUserState());
    setResetStep(0); setResetText(""); notify("Application data reset");
  };
  const restoreDemo = () => {
    setState(createDemoSeedState(state.settings.timezone));
    notify("Demo data restored");
  };
  return (
    <div className="content settings-grid">
      <section className="panel settings-card"><h2>Preferences</h2><label>Timezone<select value={settings.timezone} onChange={e => update("timezone", e.target.value)}><option>Asia/Kolkata</option><option>UTC</option><option>America/New_York</option><option>Europe/London</option></select></label><label>Grace period (hours)<input type="number" min="1" max="168" value={settings.graceHours} onChange={e => update("graceHours", Number(e.target.value))} /></label><label>Daily notification time<input type="time" value={settings.dailyTime} onChange={e => update("dailyTime", e.target.value)} /></label><label className="toggle-row"><span>Show test date override</span><input type="checkbox" checked={settings.showTestDate} onChange={e => setState(current => ({ ...current, settings: { ...current.settings, showTestDate: e.target.checked, testDate: e.target.checked ? current.settings.testDate || todayKey(current.settings.timezone) : null } }))} /></label>{settings.showTestDate && <p className="form-hint">Testing only. New task completions and analytics use this date until disabled.</p>}</section>
      <section className="panel settings-card"><h2>Point targets</h2><label>Daily target<input type="number" value={settings.dailyTarget} onChange={e => update("dailyTarget", Number(e.target.value))} /></label><label>Weekly target<input type="number" value={settings.weeklyTarget} onChange={e => update("weeklyTarget", Number(e.target.value))} /></label><label>Monthly target<input type="number" value={settings.monthlyTarget} onChange={e => update("monthlyTarget", Number(e.target.value))} /></label></section>
      <section className="panel settings-card"><h2>Notification types</h2>{["Daily pending tasks","Weekly progress","Monthly progress","Milestone achieved","Streak at risk","Points target reminder"].map(name => <label className="toggle-row" key={name}><span>{name}</span><input type="checkbox" defaultChecked /></label>)}</section>
      <section className="panel settings-card danger-card"><h2>Data management</h2><p>Restore the sample workspace or reset all application data while keeping your login identity.</p><button className="secondary-button data-action" onClick={restoreDemo}>Restore demo data</button>{resetStep === 0 ? <button className="danger-button" onClick={() => setResetStep(1)}>Reset application data</button> : resetStep === 1 ? <div className="reset-confirm"><p>Type <strong>RESET</strong> to continue.</p><input value={resetText} onChange={e => setResetText(e.target.value)} /><button disabled={resetText !== "RESET"} onClick={() => setResetStep(2)}>Continue</button></div> : <div className="reset-confirm"><p>This permanently removes tasks, habits, goals, history and notifications.</p><button className="danger-button" onClick={hardReset}>Final confirmation: reset</button><button onClick={() => setResetStep(0)}>Cancel</button></div>}</section>
    </div>
  );
}

function EmptyState({ title, text }) {
  return <div className="empty-state"><span>○</span><h3>{title}</h3><p>{text}</p></div>;
}

function Modal({ kind, record, state, setState, close, notify }) {
  const [form, setForm] = useState(() => ({
    ...createDefaultForm(state.settings.timezone),
    dueDate: effectiveToday(state.settings),
    ...(kind === "task" && record ? {
      title: record.title,
      description: record.description || "",
      category: record.category,
      importance: record.importance,
      difficulty: record.difficulty,
      startDate: record.startDate || record.dueDate,
      endDate: record.recurrence === "One-time" ? record.startDate || record.dueDate : record.endDate || "",
      recurrence: record.recurrence,
      repeatable: record.repeatable,
      maxRepetitions: record.maxRepetitions,
      points: record.points,
      habitId: record.habitId || "",
      goalId: record.goalId || "",
      goalContributionHours: record.goalContributionHours || 1
    } : {}),
    ...(kind === "goal" && record ? {
      title: record.title,
      description: record.description || "",
      category: record.category,
      importance: record.importance || "Medium",
      goalHours: record.targetHours || record.target,
      startDate: record.startDate || effectiveToday(state.settings),
      endDate: record.endDate || record.targetDate || ""
    } : {}),
    ...(kind === "habit" && record ? {
      title: record.title,
      category: record.category,
      startDate: record.startDate,
      endDate: record.endDate || "",
      habitBonus21: record.milestoneBonuses?.[21] ?? 0,
      habitBonus50: record.milestoneBonuses?.[50] ?? 0,
      habitBonus90: record.milestoneBonuses?.[90] ?? 0
    } : {})
  }));
  const set = (key, value) => setForm(s => ({ ...s, [key]: value }));
  const suggested = pointMatrix(form.importance, form.difficulty);
  const taskPoints = form.points === null ? suggested : Number(form.points);
  const submit = e => {
    e.preventDefault();
    if (!form.title.trim()) return;
    if (kind === "task" && (!Number.isInteger(taskPoints) || taskPoints < 1)) return;
    const currentOccurrenceCount = kind === "task" && record
      ? getTaskOccurrence(state, record.id, effectiveToday(state.settings)).count
      : 0;
    if (kind === "task" && record && (form.repeatable ? Number(form.maxRepetitions) : 1) < currentOccurrenceCount) {
      notify(`This task already has ${currentOccurrenceCount} active completions on the selected date. Undo one before lowering the limit.`);
      return;
    }
    if (kind === "task" && form.endDate && form.startDate > form.endDate) {
      notify("End date cannot be before start date.");
      return;
    }
    if (kind === "goal" && (!Number.isFinite(Number(form.goalHours)) || Number(form.goalHours) <= 0)) return;
    if (kind === "task" && form.goalId && (!Number.isFinite(Number(form.goalContributionHours)) || Number(form.goalContributionHours) <= 0)) return;
    if (kind === "habit" && [form.habitBonus21, form.habitBonus50, form.habitBonus90].some(value => !Number.isFinite(Number(value)) || Number(value) < 0)) return;
    if ((kind === "habit" || kind === "goal") && form.endDate && form.startDate > form.endDate) {
      notify("End date cannot be before start date.");
      return;
    }
    const id = `${kind}-${Date.now()}`;
    if (kind === "task") setState(s => {
      const nextTask = {
        id: record?.id || id,
        title: form.title,
        description: form.description,
        category: form.category,
        importance: form.importance,
        difficulty: form.difficulty,
        dueDate: form.startDate,
        startDate: form.startDate,
        endDate: form.recurrence === "One-time" ? form.startDate : form.endDate || null,
        recurrence: form.recurrence,
        repeatable: form.repeatable,
        maxRepetitions: form.repeatable ? Number(form.maxRepetitions) : 1,
        points: taskPoints,
        habitId: form.habitId || null,
        goalId: form.goalId || null,
        goalContributionHours: form.goalId ? Number(form.goalContributionHours) : 0,
        completions: record?.completions || 0,
        completionIds: record?.completionIds || [],
        createdAt: record?.createdAt || utcTimestamp(),
        updatedAt: utcTimestamp(),
        timeZone: record?.timeZone || s.settings.timezone
      };
      return {
        ...s,
        tasks: record
          ? s.tasks.map(task => task.id === record.id ? nextTask : task)
          : [...s.tasks, nextTask]
      };
    });
    if (kind === "habit") setState(s => {
      const nextHabit = {
        ...(record || {}),
        id: record?.id || id,
        title: form.title,
        category: form.category,
        startDate: form.startDate,
        endDate: form.endDate || null,
        streak: record?.streak || 0,
        consistency: record?.consistency || 0,
        color: record?.color || "#72a789",
        history: record?.history || [],
        milestoneBonuses: { 21: Number(form.habitBonus21), 50: Number(form.habitBonus50), 90: Number(form.habitBonus90) },
        updatedAt: utcTimestamp()
      };
      return {
        ...s,
        habits: record ? s.habits.map(habit => habit.id === record.id ? nextHabit : habit) : [...s.habits, nextHabit]
      };
    });
    if (kind === "goal") setState(s => {
      const targetHours = Number(form.goalHours);
      const nextGoal = {
        id: record?.id || id,
        title: form.title,
        description: form.description,
        category: form.category,
        importance: form.importance,
        startDate: form.startDate,
        endDate: form.endDate || null,
        progress: record ? Math.min(100, (record.current / targetHours) * 100) : 0,
        current: record?.current || 0,
        target: targetHours,
        targetHours,
        unit: "hours",
        createdAt: record?.createdAt || utcTimestamp(),
        updatedAt: utcTimestamp(),
        timeZone: s.settings.timezone
      };
      if (nextGoal.current >= nextGoal.target) {
        nextGoal.completedAt = record?.completedAt || utcTimestamp();
        nextGoal.completedDate = record?.completedDate || effectiveToday(s.settings);
        nextGoal.progress = 100;
      } else {
        nextGoal.completedAt = null;
        nextGoal.completedDate = null;
      }
      return {
        ...s,
        goals: record
          ? s.goals.map(goal => goal.id === record.id ? nextGoal : goal)
          : [...s.goals, nextGoal]
      };
    });
    if (kind === "journey") setState(s => ({ ...s, journeys: [{ id, title: form.title, duration: Number(form.duration), startDate: effectiveToday(s.settings), streak: 0, consistency: 0, milestones: [Number(form.duration)] }, ...s.journeys] }));
    notify(`${kind[0].toUpperCase() + kind.slice(1)} ${(kind === "goal" || kind === "task" || kind === "habit") && record ? "updated" : "created"}`);
    close();
  };
  const title = kind === "task" ? record ? "Edit task" : "Create task" : kind === "habit" ? record ? "Edit habit" : "Create habit" : kind === "goal" ? record ? "Edit goal" : "Create goal" : "Start discipline journey";
  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && close()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-header"><h2>{title}</h2><button type="button" onClick={close}>×</button></div>
        <label>Name<input autoFocus required value={form.title} onChange={e => set("title", e.target.value)} placeholder={kind === "task" ? "e.g. Evening walk" : "Name"} /></label>
        {kind !== "journey" && <label>Category<select value={form.category} onChange={e => set("category", e.target.value)}>{DEFAULT_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>}
        {kind === "habit" && <>
          <div className="form-grid"><label>Start date<input type="date" required value={form.startDate} onChange={e => set("startDate", e.target.value)} /></label><label>End date (optional)<input type="date" min={form.startDate} value={form.endDate || ""} onChange={e => set("endDate", e.target.value)} /></label></div>
          <div className="form-grid habit-bonus-fields"><label>21-day bonus<input type="number" min="0" step="1" value={form.habitBonus21} onChange={e => set("habitBonus21", e.target.value)} /></label><label>50-day bonus<input type="number" min="0" step="1" value={form.habitBonus50} onChange={e => set("habitBonus50", e.target.value)} /></label><label>90-day bonus<input type="number" min="0" step="1" value={form.habitBonus90} onChange={e => set("habitBonus90", e.target.value)} /></label><p className="form-hint">These bonus points are added to every linked task completion while that streak tier is active.</p></div>
        </>}
        {kind === "task" && <>
          <div className="form-grid"><label>Importance<select value={form.importance} onChange={e => set("importance", e.target.value)}>{["Low","Medium","High"].map(v => <option key={v}>{v}</option>)}</select></label><label>Difficulty<select value={form.difficulty} onChange={e => set("difficulty", e.target.value)}>{["Easy","Medium","Hard"].map(v => <option key={v}>{v}</option>)}</select></label></div>
          <label>Recurrence<select value={form.recurrence} onChange={e => {
            const value = e.target.value;
            setForm(current => ({
              ...current,
              recurrence: value,
              endDate: value === "One-time" ? current.startDate : ""
            }));
          }}>{["One-time","Daily","Weekly","Monthly","Quarterly","Half-yearly","Yearly","Custom"].map(v => <option key={v}>{v}</option>)}</select></label>
          <div className="form-grid"><label>{form.recurrence === "One-time" ? "Task date" : "Start date"}<input type="date" required value={form.startDate} onChange={e => {
            const value = e.target.value;
            setForm(current => ({
              ...current,
              startDate: value,
              endDate: current.recurrence === "One-time" ? value : current.endDate && current.endDate < value ? value : current.endDate
            }));
          }} /></label>{form.recurrence !== "One-time" && <label>End date (optional)<input type="date" min={form.startDate} value={form.endDate || ""} onChange={e => set("endDate", e.target.value)} /></label>}</div>
          <label className="toggle-row"><span>Allow multiple completions</span><input type="checkbox" checked={form.repeatable} onChange={e => set("repeatable", e.target.checked)} /></label>
          {form.repeatable && <label>Maximum repetitions<input type="number" min="1" max="100" value={form.maxRepetitions} onChange={e => set("maxRepetitions", e.target.value)} /></label>}
          <label>Habit contribution (optional)<select value={form.habitId} onChange={e => set("habitId", e.target.value)}><option value="">No linked habit</option>{state.habits.map(habit => <option value={habit.id} key={habit.id}>{habit.title}</option>)}</select></label>
          {form.habitId && <p className="form-hint">The first linked task completion each day marks this habit complete.</p>}
          <label>Goal contribution (optional)<select value={form.goalId} onChange={e => set("goalId", e.target.value)}><option value="">No linked goal</option>{state.goals.map(goal => <option value={goal.id} key={goal.id}>{goal.title}</option>)}</select></label>
          {form.goalId && <>
            <label>Hours added per completion<input type="number" min="0.1" step="0.1" required value={form.goalContributionHours} onChange={e => set("goalContributionHours", e.target.value)} /></label>
            <p className="form-hint">Every completion, including each repetition, contributes this number of hours.</p>
          </>}
          <div className="point-settings">
            <div className="point-preview"><span>Suggested points</span><strong>{suggested} pts</strong></div>
            <label>Points to award<input type="number" min="1" step="1" required value={form.points === null ? suggested : form.points} onChange={e => set("points", e.target.value)} /></label>
            {form.points !== null && Number(form.points) !== suggested && <button type="button" className="use-suggested-button" onClick={() => set("points", null)}>Use suggested {suggested} pts</button>}
          </div>
        </>}
        {kind === "goal" && <>
          <label>Description<input value={form.description} onChange={e => set("description", e.target.value)} placeholder="What outcome are you working toward?" /></label>
          <label>Priority<select value={form.importance} onChange={e => set("importance", e.target.value)}>{["Low","Medium","High"].map(value => <option key={value}>{value}</option>)}</select></label>
          <label>Estimated hours to complete<input type="number" min="0.1" max="100000" step="0.1" required value={form.goalHours} onChange={e => set("goalHours", e.target.value)} /></label>
          <div className="form-grid"><label>Start date<input type="date" required value={form.startDate} onChange={e => set("startDate", e.target.value)} /></label><label>End date (optional)<input type="date" min={form.startDate} value={form.endDate || ""} onChange={e => set("endDate", e.target.value)} /></label></div>
          <p className="form-hint">Each linked task completion adds its configured number of hours, including repetitions.</p>
        </>}
        {kind === "journey" && <label>Duration<select value={form.duration} onChange={e => set("duration", e.target.value)}>{[21,60,90].map(v => <option value={v} key={v}>{v} days</option>)}<option value="45">Custom · 45 days</option></select></label>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={close}>Cancel</button><button type="submit" className="primary-button">{(kind === "goal" || kind === "task" || kind === "habit") && record ? "Save changes" : "Create"}</button></div>
      </form>
    </div>
  );
}

function AuthScreen({ onSignIn, onCreateAccount, onDemo }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") await onSignIn(email, password);
      else await onCreateAccount(email, password);
    } catch (authError) {
      setError(authError.message.replace("Firebase: ", ""));
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand"><span className="brand-mark">R</span><strong>Rhythm</strong></div>
        <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p>Your tasks, habits, goals, and point history sync to your private Firestore workspace.</p>
        <div className="auth-tabs"><button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Sign in</button><button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>Create account</button></div>
        <form onSubmit={submit}>
          <label>Email<input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} /></label>
          <label>Password<input type="password" required minLength="6" autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={event => setPassword(event.target.value)} /></label>
          {error && <p className="auth-error">{error}</p>}
          <button className="primary-button auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
        </form>
        <div className="auth-divider"><span>or</span></div>
        <button className="secondary-button auth-submit" onClick={onDemo}>Try demo workspace</button>
        <small className="demo-disclaimer">Uses isolated local sample data and never writes to Firebase.</small>
      </section>
    </main>
  );
}

function CloudSetup({ onStartFresh, onImportLocal }) {
  return (
    <main className="auth-page">
      <section className="auth-card setup-card">
        <h1>Set up your workspace</h1>
        <p>Choose whether this account starts clean or imports the data currently saved in this browser.</p>
        <button className="primary-button auth-submit" onClick={onStartFresh}>Start with an empty workspace</button>
        <button className="secondary-button auth-submit" onClick={onImportLocal}>Import this browser’s local data</button>
        <small>Import keeps a copy in localStorage until you confirm the cloud data is working.</small>
      </section>
    </main>
  );
}

function PwaBanner({ updateAvailable, offlineReady, installPrompt, onInstall, onUpdate }) {
  if (!updateAvailable && !offlineReady && !installPrompt) return null;
  return (
    <div className="pwa-banner" role="status">
      <span>{updateAvailable ? "A new Rhythm version is ready." : installPrompt ? "Install Rhythm for faster offline access." : "Rhythm is ready for offline use."}</span>
      {updateAvailable && <button onClick={onUpdate}>Update now</button>}
      {!updateAvailable && installPrompt && <button onClick={onInstall}>Install</button>}
    </div>
  );
}

function AppRoot() {
  const [user, setUser] = useState(() => firebaseConfigured && !navigator.onLine ? null : undefined);
  const [initialState, setInitialState] = useState(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [syncState, setSyncState] = useState("Cloud connected");
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [updateServiceWorker, setUpdateServiceWorker] = useState(null);
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => {
    if (!firebaseConfigured) return;
    const offlineFallback = !navigator.onLine
      ? setTimeout(() => setUser(current => current === undefined ? null : current), 1500)
      : null;
    const unsubscribe = subscribeToUser(async authenticatedUser => {
      setUser(authenticatedUser);
      setInitialState(null);
      setNeedsSetup(false);
      setLoadError("");
      if (!authenticatedUser) return;
      setCloudLoading(true);
      try {
        const cloudState = await loadCloudState(authenticatedUser.uid);
        if (cloudState) setInitialState(cloudState);
        else setNeedsSetup(true);
      } catch (error) {
        setLoadError(`Unable to load your workspace: ${error.message}`);
      } finally {
        setCloudLoading(false);
      }
    });
    return () => {
      clearTimeout(offlineFallback);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const updateSW = registerPwa({
      onNeedRefresh() {
        setUpdateAvailable(true);
      },
      onOfflineReady() {
        setOfflineReady(true);
        setTimeout(() => setOfflineReady(false), 5000);
      }
    });
    setUpdateServiceWorker(() => updateSW);
  }, []);

  useEffect(() => {
    const captureInstallPrompt = event => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    window.addEventListener("appinstalled", () => setInstallPrompt(null));
    return () => window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
  }, []);

  useEffect(() => {
    const online = () => {
      if (!user) return setSyncState("Online");
      setSyncState("Syncing queued changes…");
      waitForCloudWrites().then(() => setSyncState(navigator.onLine ? "Cloud connected" : "Offline — changes queued")).catch(() => setSyncState("Cloud sync failed"));
    };
    const offline = () => setSyncState("Offline — changes queued");
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    if (!navigator.onLine) offline();
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, [user]);

  const installPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };
  const applyUpdate = () => updateServiceWorker?.(true);
  const pwaBanner = <PwaBanner updateAvailable={updateAvailable} offlineReady={offlineReady} installPrompt={installPrompt} onInstall={installPwa} onUpdate={applyUpdate} />;

  const persist = useCallback(async state => {
    if (!user) return;
    setSyncState(navigator.onLine ? "Saving…" : "Offline — changes queued");
    try {
      await saveCloudState(user.uid, state);
      setSyncState(navigator.onLine ? "Cloud connected" : "Offline — changes queued");
    } catch (error) {
      setSyncState(`Cloud save failed: ${error.message}`);
    }
  }, [user]);

  if (!firebaseConfigured || demoMode) {
    const demoAccount = demoMode ? { email: "demo@rhythm.local", displayName: "Demo user" } : null;
    return <><App localDemo={demoMode} initialState={demoMode ? createDemoSeedState() : undefined} account={demoAccount} syncState={demoMode ? "Local demo — no cloud sync" : "Personal workspace"} onSignOut={demoMode ? () => setDemoMode(false) : undefined} />{pwaBanner}</>;
  }
  if (user === undefined) return <><div className="app-loading">Connecting…</div>{pwaBanner}</>;
  if (cloudLoading) return <><div className="app-loading">Loading your cloud workspace…</div>{pwaBanner}</>;
  if (loadError) return <><div className="app-loading error">{loadError}<button className="secondary-button" onClick={() => window.location.reload()}>Retry</button></div>{pwaBanner}</>;
  if (!user) return <><AuthScreen onSignIn={loginWithEmail} onCreateAccount={createAccountWithEmail} onDemo={() => setDemoMode(true)} />{pwaBanner}</>;
  if (needsSetup || !initialState) {
    const initialize = async state => {
      setSyncState("Saving workspace…");
      try {
        await saveCloudState(user.uid, state);
        setInitialState(state);
        setNeedsSetup(false);
        setSyncState("Cloud connected");
      } catch (error) {
        setLoadError(`Unable to initialize your workspace: ${error.message}`);
      }
    };
    return <><CloudSetup onStartFresh={() => initialize(createNewUserState())} onImportLocal={() => initialize(loadState())} />{pwaBanner}</>;
  }
  return <><App initialState={initialState} onPersist={persist} account={user} syncState={syncState} onSignOut={signOutUser} />{pwaBanner}</>;
}

createRoot(document.getElementById("root")).render(<AppRoot />);

