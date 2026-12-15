import { shiftDate, todayKey } from "./dates";

// These values are product defaults, not demo content. They are safe to reuse
// when provisioning a new user or restoring missing settings from older data.
export const DEFAULT_SETTINGS = Object.freeze({
  timezone: "Asia/Kolkata",
  graceHours: 48,
  dailyTime: "20:00",
  dailyTarget: 50,
  weeklyTarget: 500,
  monthlyTarget: 2000,
  showTestDate: false,
  testDate: null,
  hiddenHabitIds: []
});

export const DEFAULT_CATEGORIES = Object.freeze([
  "Health",
  "Career",
  "Learning",
  "Finance",
  "Personal"
]);

export const createDefaultForm = (timeZone = DEFAULT_SETTINGS.timezone) => ({
  title: "",
  description: "",
  category: "Personal",
  importance: "Medium",
  difficulty: "Medium",
  recurrence: "Daily",
  repeatable: false,
  maxRepetitions: 1,
  points: null,
  habitId: "",
  goalId: "",
  goalHours: 30,
  goalContributionHours: 1,
  habitBonus21: 5,
  habitBonus50: 10,
  habitBonus90: 20,
  dueDate: todayKey(timeZone),
  targetDate: shiftDate(30, timeZone),
  duration: 21
});

// New users start with no product history. The local demo seed deliberately
// layers sample records over this clean state.
export const createNewUserState = () => ({
  tasks: [],
  habits: [],
  goals: [],
  journeys: [],
  notifications: [],
  ledger: [],
  goalProgress: [],
  habitOccurrences: [],
  settings: { ...DEFAULT_SETTINGS }
});
