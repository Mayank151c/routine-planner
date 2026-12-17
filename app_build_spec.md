# Personal Productivity, Habits & Goals App — Build Specification

## 1. Objective

Build a responsive, mobile-friendly personal productivity web app that combines task management, habit tracking, goal tracking, discipline challenges, points, analytics, and in-app notifications.

The app should help a user build consistency and track progress without making missed days feel like total failure. The interface should be motivating, clear, calm, and uncluttered.

**Implementation should proceed using the decisions and defaults in this document. Do not block implementation by asking the product owner to repeat or clarify requirements.** Where a detail was not explicitly specified, use the sensible default documented below and keep it configurable where practical.

## 2. Technology and operating constraints

- Preferred backend/data platform: Firebase Authentication and Cloud Firestore (NoSQL).
- Preferred hosting: Firebase Hosting or another genuinely free static hosting option.
- Keep recurring operating costs as close to zero as possible; use free tiers and avoid paid services by default.
- A React-based frontend is an acceptable default. Use a maintainable component structure and responsive design.
- Use Firebase Authentication for account access.
- Use trusted server-side code for operations that must not be manipulated by the client, including points ledger updates, streak/milestone rewards and penalties, and hard-reset deletion.
- Keep new-user defaults separate from local demo seed records. New users start with empty history and reusable product defaults; the demo seed is an isolated, documented factory for presentation data.
- Generate at least 90 calendar days of deterministic demo history for tasks, points, milestones, habits, and notifications. Historical completion ids must remain distinct from active task completion ids.
- Enforce Firestore Security Rules so users can access only their own data. Do not trust client-supplied user IDs, point totals, reward amounts, or authorization decisions.
- Initial Firebase integration stores each user's full backward-compatible app state at `users/{uid}` with ownership-only rules. This phase supports Auth and sync, but points remain client-controlled until completion and milestone transactions move to trusted Callable Functions.
- Keep the app usable if push notifications are unavailable. In-app notifications are the primary notification mechanism.
- Before enabling any scheduled cloud jobs or web push infrastructure, verify current Firebase free-tier limits and pricing. Do not silently introduce paid dependencies.

## 3. Main areas of the application

Provide these primary sections:

1. **Dashboard** — current progress, points, targets, tasks due, and useful charts.
2. **Tasks** — one-time and recurring tasks, with completion and repetition tracking.
3. **Habits** — repeated behaviours, consistency, streaks, and habit milestones.
4. **Goals** — outcome-based goals with deadlines, milestones, and progress.
5. **Discipline Journey** — optional time-bound consistency challenges.
6. **Analytics** — historical performance and date-range comparisons.
7. **Notifications** — persistent in-app notifications and unread indicator.
8. **Settings / Account** — preferences, notification settings, data management, and hard reset.

Use clear navigation and avoid cramming every metric onto the first screen.

## 4. Tasks, habits, goals, and routines

Keep these concepts distinct:

- **Task:** a concrete action to complete, either once or on a recurring schedule.
- **Habit:** a behaviour the user wants to repeat and track over time, such as exercise, reading, meditation, or studying.
- **Goal:** an outcome to achieve within a timeframe, such as losing 8 kg, completing a course, or saving a target amount.
- **Routine:** a reusable group or sequence of tasks, where useful.

### Task properties

Each task should support:

- Title and optional description.
- Category, such as Health, Career, Learning, Finance, or Personal.
- Importance: Low, Medium, or High.
- Difficulty: Easy, Medium, or Hard.
- Due date or recurrence schedule.
- Enabled/disabled status.
- Repeatable setting and repetition limits.
- Calculated points and optional manual point override.
- Optional association with a habit or goal.

### Recurrence

Support at least:

- Daily
- Weekly
- Monthly
- Quarterly (every 3 months)
- Half-yearly (every 6 months)
- Yearly
- Custom schedule

Generate occurrences from the recurrence definition. Preserve historical occurrences and completion records even if the task definition is later edited or disabled. Editing a recurring task must not rewrite its past history.

Editing a task updates its future definition while preserving active completion IDs, counts, original creation metadata, and historical ledger snapshots. Repetition limits cannot be reduced below active completions.

Task completion UI is date-derived: changing the selected/test date must display and mutate that occurrence's active ledger records without leaking another date's completion state.

Every task has a start date and optional inclusive end date. One-time tasks automatically use the same start/end date; recurring and custom tasks default to no end date.

Habits and goals also have start/end active windows. They are omitted from their primary views outside that window, and linked task contributions only apply while the linked habit or goal is active.

### Repetition within a period

A task can optionally be completed more than once within its configured period.

- Reveal one task row for each completed repetition plus the next pending repetition, up to the configured maximum. Undoing a completion removes the extra row again.
- Minimum repetitions: 1.
- Default maximum repetitions: 1.
- The user can enable repeatability and set a higher maximum.
- Each valid completion is recorded separately and can earn the configured task points.
- Enforce the maximum for the relevant occurrence/period.
- Reset the count according to the task's recurrence period (daily, weekly, monthly, or the configured custom period).
- Completion caps are shared across the whole recurrence period: weekly periods start Monday; monthly, quarterly, half-yearly, and yearly periods use calendar boundaries. One-time and custom tasks remain tied to their configured due date.
- Treat the minimum as a target, not a restriction on logging: a task with a minimum of 1 and maximum of 3 can be completed once, twice, or three times.
- Prevent duplicate completion records and duplicate point awards.

Keep task recurrence (how often a task becomes due) distinct from repetitions (how many times it can be completed during that due period).

## 5. Points and gamification

### Default point matrix

Calculate suggested points from importance and difficulty using this matrix:

| Difficulty | Low importance | Medium importance | High importance |
|---|---:|---:|---:|
| Easy | 2 | 3 | 4 |
| Medium | 4 | 6 | 8 |
| Hard | 6 | 8 | 10 |

Suggested points must not exceed 10. Allow the user to override the suggested value with a custom point value.
Show the suggested task points and an editable points field in the creation form. The custom value can be reset to the current suggestion.

### Point award rules

- Award points only for a valid completion.
- Award points once per valid completion record.
- Each permitted repetition can earn the task's configured points.
- Do not award points for merely creating, scheduling, or viewing a task.
- Do not remove ordinary task points from past completed work.
- Record every award and adjustment in an auditable points ledger.
- Keep original completion awards immutable when a completion is corrected. Add a separate negative adjustment linked to the original transaction so accidental checks can be undone without rewriting history or duplicating points.
- Deleting a task requires explicit confirmation. Reverse only point awards linked to currently active completions; pending tasks and historical completed occurrences must not have unrelated points removed.
- Do not rely on a single mutable total as the source of truth. Derive balances and reports from ledger transactions or maintain a carefully reconciled cached balance.
- Make point updates idempotent and server-validated.

### Dashboard point metrics

Show:

- All-time points.
- Points earned in the selected period.
- Points by category.
- Points from ordinary task completions.
- Milestone bonus points.
- Any milestone penalty adjustments.
- Weekly and monthly progress.
- Completed task count and completion rate.

### Optional gamification

Provide optional levels and badges, for example Beginner, Consistent, Disciplined, and Master. Keep these secondary to useful progress information. Do not make streaks the only measure of success; show consistency percentage as well.

## 6. Goals

Goals should be outcome-oriented and support:

- Name, description, category, start date, target date, and status.
- Numeric or percentage progress where applicable.
- Milestones or checkpoints.
- Links to related tasks and habits.
- Progress history so users can see how the goal changed over time.
- A description and estimated hours required to complete.
- Optional links from tasks with an hours-per-completion value. Every valid completion and repetition contributes those hours.
- Task-driven progress only; no manual progress button. Undoing or deleting the linked completion appends a matching goal-progress reversal.
- Tasks may optionally link to a habit. The first linked completion on a calendar day marks that habit complete; later repetitions do not duplicate the daily occurrence.
- Habit cards show only the current month's calendar cells while streak and consistency use all dated history since the habit start date.
- Users can hide habits without deleting them; hidden habit IDs are stored in settings and can be restored there.
- Habits define 21/50/90-day bonus tiers. The active tier adds its configured bonus to every linked task completion, including repetitions; a broken streak resets the bonus.
- Display goal progress with no more than one decimal place.
- Give goals the same Low/Medium/High priority scale as tasks and sort goal lists from High to Low.
- Let users edit goal details from the goal menu. Automatically move achieved goals to a Completed section, record their completion date, and filter or hide completed goals without deleting history.

Examples include a weight target, completing an AI course, or reaching a savings target. Do not assume every goal is numeric; support a simple manually updated progress state too.

## 7. Discipline Journey and habit milestones

Provide an optional challenge/journey for building consistency over a chosen duration.

Default suggested durations:

- 21 days
- 60 days
- 90 days
- Custom duration

Allow a journey to be associated with a habit. Show:

- Start and end dates.
- Current consecutive-day streak.
- Overall consistency percentage.
- Calendar/heatmap.
- Progress timeline.
- Upcoming milestones and achieved milestones.

### Milestone rewards

Use fixed milestone bonus points, not an ongoing percentage increase to ordinary task points.

Illustrative defaults (make configurable):

| Milestone | Bonus points |
|---|---:|
| 21 days | 100 |
| 60 days | 300 |
| 90 days | 500 |

Award a milestone bonus once when its milestone is achieved in a challenge cycle. If the user restarts a challenge, the same milestone can be earned again in the new cycle. Do not increase the base points for every future task completion.

### Broken streak and penalty

- Apply the penalty immediately after the applicable grace period has expired and the missed occurrence is final.
- Reduce **50% of the associated milestone bonus points**; do not penalize ordinary task points or unrelated milestone rewards.
- Use a ledger adjustment rather than deleting or rewriting the original reward transaction.
- Keep the reward and penalty history visible in the points history.
- A later restarted challenge can earn its milestones again.

This associated-milestone-only scope is the default implementation decision.

## 8. Point targets

Let users set minimum point targets for:

- Daily
- Weekly
- Monthly
- Quarterly
- Half-yearly
- Annual periods

All targets are optional and user-configurable. Example values such as 50 per day, 500 per week, or 2,000 per month are illustrative only; do not force them as defaults.

For each target, show:

- Target points.
- Points earned so far.
- Percentage complete.
- Points remaining.
- Average points per remaining day needed to reach the target.
- Whether the target was achieved.
- Historical achievement rate and comparison with the previous equivalent period.

**Counting rule:** include valid task points and milestone bonus points in the overall points-target total; show their sources separately so the user can understand the composition. Penalty adjustments reduce the relevant bonus balance and therefore the applicable total.

## 9. Date filters and analytics

Provide these standard date filters:

- Today
- This week
- This month
- Last 3 months
- Last 6 months
- Last 12 months
- Custom date range

Apply the selected range consistently to relevant dashboard and analytics views, including:

- Points earned.
- Completed and pending tasks.
- Completion rate.
- Daily and weekly trends.
- Habit consistency.
- Category breakdown.
- Missed and overdue tasks.
- Target achievement.
- Previous-period comparisons.
- Derive Analytics totals and charts from timezone-aware occurrence dates and net ledger transactions; aggregate long ranges into chart buckets while retaining full-range totals.

Use the user's configured timezone for day boundaries and recurrence calculations. Default the initial timezone to Asia/Kolkata, but allow the user to change it. Store timestamps consistently (UTC) and calculate calendar periods using the user's timezone.

Keep task due and occurrence values as timezone-neutral `YYYY-MM-DD` calendar dates. Event timestamps are stored as UTC ISO strings, with the timezone retained alongside the occurrence record to preserve the user's intended day.

Keep historical completion and points records immutable except for explicit, auditable correction transactions.

## 10. Backdated completion and grace period

The user may genuinely complete a habit or task but be unable to update the app immediately.

- Allow a completion to be recorded against its actual scheduled occurrence for up to **48 hours after that occurrence**.
- Use the occurrence date, not the time the user entered the completion, for streaks, recurrence limits, and historical analytics.
- Validate backdated completions against the same repetition limits and duplicate rules as normal completions.
- Do not award points for work the user did not actually perform.
- Once the 48-hour grace period expires, an incomplete occurrence becomes final missed.
- A final missed habit occurrence breaks the relevant consecutive streak and triggers the applicable milestone penalty immediately.
- A reminder being viewed or ignored must not itself mark a task as missed.
- Make the grace duration a setting, defaulting to 48 hours, while preserving safe validation on the backend.

## 11. In-app notifications

In-app notifications are the primary notification system. They must persist across logins and devices.

### Notification centre and indicator

- Show a bell icon in the app navigation/header.
- Display a numeric unread badge when unread notifications exist.
- Show notifications when the user logs in or opens the app.
- Keep notifications in a notification centre.
- Each notification can be opened, marked as read, or explicitly dismissed/ignored.
- Opening the notification centre alone must not mark every notification as read or dismiss them.
- Viewing a notification marks that individual notification as read.
- Dismissing/ignoring a notification removes it from the active notification list and clears its unread contribution.
- When no unread notifications remain, remove the unread indicator.
- New notifications should make the indicator appear again.
- Keep dismissed/read records in notification history rather than physically deleting them.

### Notification navigation

- Tapping a task-specific notification should navigate to the relevant task or occurrence.
- Tapping the daily pending-tasks summary should open the pending-tasks list for that date.
- If the referenced task no longer exists, open the notification detail/history gracefully rather than failing.

### Daily pending-tasks notification

Create one consolidated notification for all incomplete tasks scheduled for a particular day, rather than sending one notification per task.

It should include:

- Date.
- Number of incomplete tasks.
- Task titles or a concise preview.
- Potential points associated with those tasks.
- A direct route to the day's pending-task list.

The notification should include tasks still eligible for the 48-hour backdating window. It must not automatically fail tasks or end their grace period.

Use a configurable notification time. Default to 8:00 PM in the user's timezone, but let the user change it. Avoid duplicate daily summary notifications for the same user and date.

### Other optional notification types

Support individual enable/disable settings for:

- Daily pending-task summary.
- Weekly progress summary.
- Monthly progress summary.
- Milestone achieved.
- Streak at risk.
- Points target reminder.

The user can configure notification time and disable notification types independently.

### Push notifications

Browser push notifications are optional, not a prerequisite for the core feature. If implemented, use an appropriate web push service such as Firebase Cloud Messaging with the required service worker and permission flow. Verify current pricing and free-tier limits before adding scheduled backend infrastructure. If push is unavailable or permission is denied, in-app notifications must continue to work.

## 12. Daily closure experience

Provide an optional daily closure/check-in screen that summarizes:

- Tasks completed today.
- Tasks still incomplete.
- Points earned today.
- Points potentially missed.
- Tasks still eligible for backdated completion.
- Progress toward the daily point target.

Keep the tone supportive and non-punitive. Do not imply that a task has failed merely because the user has not opened the app.

## 13. Hard reset and data management

Provide a discreet but discoverable hard-reset action under:

**Account → Settings → Data Management → Reset Application Data → Hard Reset**

Requirements:

- Do not put the action prominently on the main dashboard.
- Explain clearly what will be permanently removed.
- Require a multi-step confirmation, including typing `RESET` and a final confirmation.
- Delete the user's app data, including tasks, recurring schedules, habits, goals, point ledger/history, streaks, achievements, analytics/completion history, and notifications.
- **Do not delete the Firebase Authentication account or login identity.**
- Implement deletion through a trusted backend process, including recursive deletion of user-owned subcollections. Do not rely only on client-side deletion.
- Make the operation authorized, idempotent, and resistant to accidental or cross-user deletion.
- Show success only after the backend confirms completion.

## 14. Suggested Firestore data organisation

Use a per-user data boundary. A reasonable starting structure is:

```text
users/{userId}
  profile
  settings
  tasks/{taskId}
  taskOccurrences/{occurrenceId}
  habits/{habitId}
  habitOccurrences/{occurrenceId}
  goals/{goalId}
  goalMilestones/{milestoneId}
  disciplineJourneys/{journeyId}
  pointTransactions/{transactionId}
  notifications/{notificationId}
  notificationPreferences/{preferenceId}
```

Adapt the exact schema to the implementation, but preserve these principles:

- Every user-owned record is scoped to the authenticated user.
- Occurrences are separate from recurring task/habit definitions.
- Historical records preserve the relevant title, point value, category, and other snapshot fields so later edits do not rewrite history.
- Point transactions are append-only; corrections and penalties are new transactions.
- Use stable IDs/idempotency keys to prevent duplicate completion, reward, and notification processing.
- Store timestamps in UTC and retain the relevant occurrence date/timezone.
- Add indexes for common queries, especially user + date, user + status + date, and user + notification read/dismissed state.
- Avoid unbounded arrays in user documents; use subcollections for growing histories.

## 15. Security, integrity, and reliability

- Require Firebase Authentication for private app data.
- Enforce ownership in Firestore Security Rules.
- Deny direct client writes to authoritative point balances or privileged transaction types.
- Validate completion dates, grace periods, repetition caps, challenge state, and reward eligibility in trusted code.
- Use transactions or equivalent atomic operations where multiple writes must stay consistent.
- Make scheduled jobs idempotent; retries must not double-award points or create duplicate notifications.
- Validate all user input and handle offline, slow-network, and retry scenarios.
- Do not expose service-account credentials or privileged secrets in frontend code.
- Include useful error states and loading states. Never silently lose a completion or point transaction.

## 16. UX and visual design

- Responsive layout for mobile and desktop.
- Clear, simple dashboard with cards for points, today's tasks, targets, habits, and goals.
- Charts should be readable and filterable by the selected date range.
- Use category labels consistently.
- Provide a calendar/heatmap for habit consistency.
- Make completion quick and obvious.
- Make notification unread state visible but not distracting.
- Use encouraging language. A missed day should reset a streak where applicable, not erase the user's broader progress.
- Keep advanced settings out of the main workflow.

## 17. Delivery plan

Build in sensible phases, but keep the data model compatible with the full scope:

1. Project setup, authentication, Firestore structure, security rules, responsive navigation.
2. Task CRUD, recurrence, occurrences, completion, repetition caps, point matrix, and ledger.
3. Habits, goals, discipline journeys, streaks, milestones, grace period, and penalties.
4. Dashboard, targets, date filters, analytics, and history.
5. Persistent in-app notification centre, unread badge, dismissal/read state, and daily pending summary.
6. Daily closure screen, settings, and secure hard reset.
7. Testing, accessibility, performance, deployment, and cost/free-tier review.

## 18. Acceptance criteria

The application is ready for initial release when all of the following work:

- A user can sign up, log in, and access only their own data.
- A user can create one-time and recurring tasks across all supported frequencies.
- A user can configure repetition limits and cannot exceed them for the relevant period.
- Completing a task creates exactly one valid completion record and exactly one corresponding point award.
- Undoing a task completion preserves the original completion and award records, decrements the active completion count, and creates exactly one linked negative point adjustment.
- Repeatable task rows appear progressively after each completion instead of showing all permitted repetitions upfront.
- The default importance/difficulty matrix calculates the correct suggested points, and manual overrides work.
- Historical completion and point records remain accurate after task edits.
- Habits, goals, and discipline journeys can be created and tracked.
- Milestone bonuses are awarded once per challenge cycle.
- A final missed occurrence after the grace window applies the 50% penalty only to its associated milestone bonus, with a separate ledger entry.
- Backdated completion is possible within 48 hours and uses the original occurrence date.
- Point targets and analytics work for all standard date ranges and custom ranges.
- The notification bell shows the correct unread count.
- Viewing a notification marks that notification read; dismissing it removes it from active view; neither action deletes its history.
- A daily pending-tasks summary is created at the configured local time without duplicates.
- Opening a task notification navigates to the relevant task; opening the daily summary navigates to that day's pending list.
- Notifications do not automatically mark tasks as failed.
- Hard reset deletes all app data but preserves the Firebase Authentication account.
- Core functionality remains usable without browser push permission.
- Security rules and backend validation prevent users from awarding themselves arbitrary points or accessing another user's data.

## 19. Product decisions and implementation defaults

Use these defaults without asking the product owner to decide them again:

- App scope: combined personal productivity, task, habit, goal, and discipline tracker.
- Hosting priority: free or near-free.
- Database: Cloud Firestore.
- Initial timezone: Asia/Kolkata; user-changeable.
- Task points: matrix in Section 5; manual override allowed.
- Repetition: maximum 1 by default; user can enable more.
- Backdating grace period: 48 hours.
- Discipline journey presets: 21, 60, and 90 days; custom duration supported.
- Milestone reward examples: 100, 300, and 500 points for 21, 60, and 90 days; configurable.
- Broken-streak penalty: immediate after grace expiry; 50% of the associated milestone bonus only.
- Point targets: optional and configurable; milestone bonuses count toward total target points and are itemised separately.
- Daily pending notification: in-app, consolidated, default 8:00 PM local time; configurable.
- Notification indicator: bell with unread count.
- Opening notification centre does not clear all notifications.
- Viewing marks an individual notification read; explicit ignore/dismiss removes it from active view.
- Notification history is retained.
- Task-specific notification opens the task; daily summary opens that date's pending list.
- Hard reset preserves Firebase Authentication but removes all application data.
- Push notifications are optional; in-app notifications are mandatory.

## 20. Final instruction to the coding assistant

Implement the application described in this specification end to end. Make reasonable engineering decisions where implementation details are not prescribed, document them in the project README, and do not ask the product owner to repeat requirements already captured here. Prioritise correctness of recurrence, historical records, point accounting, grace-period handling, security, and notification state over decorative features. Keep the app deployable on a free or near-free hosting setup and clearly identify any feature that would require a paid Firebase plan or external service before enabling it.

