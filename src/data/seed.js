import { createNewUserState } from "./defaults";
import { shiftDate, todayKey, utcTimestamp } from "./dates";

const createHabitHistory = (days, completedEvery, timeZone, offset = 0) =>
  Array.from({ length: days }, (_, index) => ({
    date: shiftDate(index - days + 1, timeZone),
    completed: (index + offset) % completedEvery === 0 ? 0 : 1
  }));

const createHistoryLedger = (timeZone) => {
  const entries = [];

  // Every historical entry has an idempotent completion id. Current task rows
  // only reference today's completion ids, so history cannot be undone through
  // the active task state.
  for (let daysAgo = 1; daysAgo <= 89; daysAgo += 1) {
    const date = shiftDate(-daysAgo, timeZone);
    const tasks = [
      { taskId: "t1", title: "Morning workout", category: "Health", amount: 10, completed: daysAgo % 7 !== 0 },
      { taskId: "t2", title: "Read 20 pages", category: "Learning", amount: 6, completed: daysAgo % 5 !== 0 },
      { taskId: "t3", title: "Plan tomorrow", category: "Personal", amount: 3, completed: daysAgo % 4 !== 0 },
      { taskId: "t4", title: "Deep work session", category: "Career", amount: 10, completed: daysAgo % 3 !== 0, repetitions: daysAgo % 9 === 1 ? 2 : 1 }
    ];

    tasks.forEach(task => {
      if (!task.completed) return;
      for (let repetition = 0; repetition < (task.repetitions || 1); repetition += 1) {
        const completionId = `history-c-${daysAgo}-${task.taskId}-${repetition}`;
        entries.push({
          id: `history-l-${daysAgo}-${task.taskId}-${repetition}`,
          taskId: task.taskId,
          category: task.category,
          completionId,
          completionIndex: repetition,
          type: "task",
          amount: task.amount,
          title: task.title,
          date,
          occurrenceDate: date,
          createdAt: `${date}T12:00:00.000Z`,
          timeZone,
          historical: true
        });
      }
    });
  }

  entries.push(
    { id: "history-l-milestone-21", type: "milestone", amount: 100, title: "21-day streak milestone", date: shiftDate(-21, timeZone), occurrenceDate: shiftDate(-21, timeZone), createdAt: `${shiftDate(-21, timeZone)}T12:00:00.000Z`, timeZone, historical: true },
    { id: "history-l-milestone-60", type: "milestone", amount: 300, title: "60-day streak milestone", date: shiftDate(-60, timeZone), occurrenceDate: shiftDate(-60, timeZone), createdAt: `${shiftDate(-60, timeZone)}T12:00:00.000Z`, timeZone, historical: true },
    { id: "history-l-milestone-90", type: "milestone", amount: 500, title: "90-day streak milestone", date: shiftDate(-89, timeZone), occurrenceDate: shiftDate(-89, timeZone), createdAt: `${shiftDate(-89, timeZone)}T12:00:00.000Z`, timeZone, historical: true }
  );

  return entries;
};

/**
 * Creates the local demo workspace.
 *
 * Keep this file limited to sample records used to demonstrate the app.
 * Production user setup should use createNewUserState from defaults.js.
 * Dates are generated per call so a fresh demo always opens relative to today.
 */
export const createDemoSeedState = (timeZone = "Asia/Kolkata") => {
  const createdAt = utcTimestamp();
  return {
    ...createNewUserState(),
    settings: { ...createNewUserState().settings, timezone: timeZone },

  // Sample tasks include one completed task and one repeatable task so the
  // completion, points, correction, and progressive-row states are visible.
  tasks: [
    { id: "t1", title: "Morning workout", description: "Strength and mobility", category: "Health", importance: "High", difficulty: "Hard", dueDate: todayKey(timeZone), startDate: shiftDate(-89, timeZone), endDate: null, recurrence: "Daily", repeatable: true, maxRepetitions: 1, points: 10, completions: 1, completionIds: ["c1"], habitId: "h1", goalId: "g3", goalContributionHours: 1, createdAt, timeZone },
    { id: "t2", title: "Read 20 pages", description: "Atomic Habits", category: "Learning", importance: "Medium", difficulty: "Medium", dueDate: todayKey(timeZone), startDate: shiftDate(-89, timeZone), endDate: null, recurrence: "Daily", repeatable: false, maxRepetitions: 1, points: 6, completions: 0, habitId: "h3", goalId: "g2", goalContributionHours: 0.5, createdAt, timeZone },
    { id: "t3", title: "Plan tomorrow", description: "Review calendar and priorities", category: "Personal", importance: "Medium", difficulty: "Easy", dueDate: todayKey(timeZone), startDate: shiftDate(-89, timeZone), endDate: null, recurrence: "Daily", repeatable: false, maxRepetitions: 1, points: 3, completions: 0, habitId: "h2", createdAt, timeZone },
    { id: "t4", title: "Deep work session", description: "Complete project brief", category: "Career", importance: "High", difficulty: "Hard", dueDate: todayKey(timeZone), startDate: shiftDate(-89, timeZone), endDate: null, recurrence: "Daily", repeatable: true, maxRepetitions: 3, points: 10, completions: 0, goalId: "g1", goalContributionHours: 1.5, createdAt, timeZone }
  ],

  // Habit history is represented as newest-to-oldest binary demo entries.
  habits: [
    { id: "h1", title: "Exercise", category: "Health", startDate: shiftDate(-89, timeZone), streak: 12, consistency: 86, color: "#e47c61", history: createHabitHistory(90, 7, timeZone), milestoneBonuses: { 21: 5, 50: 10, 90: 20 } },
    { id: "h2", title: "Meditate", category: "Personal", startDate: shiftDate(-89, timeZone), streak: 8, consistency: 79, color: "#7b91c9", history: createHabitHistory(90, 5, timeZone, 2), milestoneBonuses: { 21: 5, 50: 10, 90: 20 } },
    { id: "h3", title: "Read", category: "Learning", startDate: shiftDate(-89, timeZone), streak: 5, consistency: 71, color: "#72a789", history: createHabitHistory(90, 4, timeZone, 1), milestoneBonuses: { 21: 5, 50: 10, 90: 20 } }
  ],

  goals: [
    { id: "g1", title: "Complete React course", description: "Finish the remaining lessons through focused work sessions.", category: "Learning", importance: "High", startDate: shiftDate(-17, timeZone), endDate: shiftDate(12, timeZone), progress: 60, current: 18, target: 30, targetHours: 30, unit: "hours" },
    { id: "g2", title: "Build a reading habit", description: "Invest 10 focused hours in regular reading.", category: "Learning", importance: "Medium", startDate: shiftDate(-9, timeZone), endDate: shiftDate(10, timeZone), progress: 50, current: 5, target: 10, targetHours: 10, unit: "hours" },
    { id: "g3", title: "Train for a 10K", description: "Build running fitness through regular workout sessions.", category: "Health", importance: "Low", startDate: shiftDate(-11, timeZone), endDate: shiftDate(18, timeZone), progress: 40, current: 12, target: 30, targetHours: 30, unit: "hours" }
  ],

  journeys: [
    { id: "j1", title: "Early riser", habitId: "h1", duration: 21, startDate: shiftDate(-12, timeZone), streak: 12, consistency: 86, rewards: [100], milestones: [21] }
  ],

  notifications: [
    { id: "n1", type: "pending", title: "Today's remaining tasks", body: "3 tasks are still pending. Potential points: 85", date: todayKey(timeZone), read: false, dismissed: false },
    { id: "n2", type: "milestone", title: "12-day streak!", body: "You are building momentum. 9 days to your 21-day milestone.", date: shiftDate(-1, timeZone), read: false, dismissed: false },
    { id: "n3", type: "progress", title: "Weekly progress", body: "You completed 82% of your planned tasks this week.", date: shiftDate(-3, timeZone), read: true, dismissed: false },
    { id: "n4", type: "milestone", title: "60-day milestone", body: "You earned 300 milestone points.", date: shiftDate(-60, timeZone), read: true, dismissed: true },
    { id: "n5", type: "progress", title: "Three-month progress", body: "Your demo history now covers the last 90 days.", date: shiftDate(-89, timeZone), read: true, dismissed: true }
  ],

  // Ledger entries remain consistent with the sample completed task so totals
  // can be derived rather than stored as an independent mutable balance.
    ledger: [
      ...createHistoryLedger(timeZone),
      { id: "l1", taskId: "t1", category: "Health", completionId: "c1", completionIndex: 0, type: "task", amount: 10, title: "Morning workout", date: todayKey(timeZone), occurrenceDate: todayKey(timeZone), createdAt, timeZone }
    ],
    goalProgress: [
      { id: "goal-progress-c1", goalId: "g3", taskId: "t1", completionId: "c1", amount: 1, occurrenceDate: todayKey(timeZone), createdAt, timeZone }
    ],
    habitOccurrences: [
      { id: "habit-occurrence-c1", habitId: "h1", taskId: "t1", completionId: "c1", date: todayKey(timeZone), previousHistoryValue: 0, previousHistoryExists: false, previousStreak: 11, previousConsistency: 85, createdAt, timeZone }
    ]
  };
};
