# Rhythm — Personal Productivity

Rhythm is a responsive React app for tasks, habits, goals, discipline journeys, points, analytics, notifications, and account data management.

## Run locally

```powershell
npm.cmd install
npm.cmd run dev
```

Build the static production app:

```powershell
npm.cmd run build
npm.cmd run preview
```

## Data mode

This delivery is a fully usable browser demo. It initializes representative data and persists changes in `localStorage`; it does not send data to third-party services. Firebase-ready per-user collections and security boundaries are documented below so a real backend can replace the adapter without redesigning the UI.

## Implementation decisions

- Initial timezone: `Asia/Kolkata`
- Backdating grace period: 48 hours, configurable
- Maximum task repetitions: 1 by default
- Daily pending summary: 8:00 PM local time
- Milestone bonuses: 100 / 300 / 500 points
- Broken-streak penalty: 50% of associated milestone bonus
- Task and milestone points are stored as append-only ledger entries
- Notification read and dismissed states remain separate from notification history
- Hard reset deletes local app data but does not affect an authentication account

## Firebase-ready structure

The app model maps to:

```text
users/{userId}/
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
```

Authoritative point awards, milestone rewards and penalties, recurrence occurrence generation, grace-expiry processing, notification deduplication, and hard reset require trusted Cloud Functions or another server-side backend before production use. Browser-only code must never calculate or write authoritative point totals.

## Firebase and cost notes

Firebase Authentication, Firestore, and static Hosting can fit free-tier usage for a small personal app, but limits change. Push messaging is optional and has not been enabled. Scheduled Cloud Functions may require Blaze billing; verify current limits before enabling daily summaries or expiry processing.
