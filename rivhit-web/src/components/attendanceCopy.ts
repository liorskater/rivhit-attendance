// All wording of the attendance status card, taken from the handoff's STATE_MATRIX.md.
// Pure functions: given the page state they return what to display. No API calls.

import { formatDuration, formatZurichDate, formatZurichTimeWithZone } from '../utils/dateTime';
import type { FeedbackTone } from './FeedbackMessage';
import type { IconName } from './Icon';

export type ClockAction = 'clockIn' | 'clockOut';

/** What the page knows about the selected company's shift. Only the server sets 'none' / 'open'. */
export type ShiftState = 'loading' | 'none' | 'open' | 'unknown' | 'forbidden';

/** The outcome of the last action, kept as data so the banner text is derived at render time. */
export type AttendanceFeedback =
  | { kind: 'clockedIn'; clockInAt: string } // state 12
  | { kind: 'clockedOut'; clockInAt: string; clockOutAt: string } // 14
  | { kind: 'alreadyClockedIn'; clockInAt: string } // 15 (409)
  | { kind: 'noOpenShift' } // 16 (409)
  | { kind: 'invalidClockOutTime'; clockInAt: string } // 17 (409)
  | { kind: 'forbidden' } // 18 (403)
  | { kind: 'timeServiceUnavailable'; action: ClockAction } // 19 (503)
  | { kind: 'requestRejected' } // 400 – e.g. an outdated CSRF token; not on the artboards
  | { kind: 'unknownResult' }; // 20 (no response / 5xx)

export interface FeedbackContent {
  tone: FeedbackTone;
  icon: IconName;
  title: string;
  text: string;
}

export function describeFeedback(feedback: AttendanceFeedback, companyName: string): FeedbackContent {
  switch (feedback.kind) {
    case 'clockedIn':
      return {
        tone: 'success',
        icon: 'circle-check',
        title: `Clocked in at ${formatZurichTimeWithZone(feedback.clockInAt)}`,
        text: `${formatZurichDate(feedback.clockInAt)} · confirmed by the server`,
      };
    case 'clockedOut':
      return {
        tone: 'success',
        icon: 'circle-check',
        title: `Clocked out at ${formatZurichTimeWithZone(feedback.clockOutAt)}`,
        text: `Shift length ${formatDuration(feedback.clockInAt, feedback.clockOutAt)}. History is updated.`,
      };
    case 'alreadyClockedIn':
      return {
        tone: 'warning',
        icon: 'circle-alert',
        title: "You're already clocked in.",
        text: `Your shift started at ${formatZurichTimeWithZone(feedback.clockInAt)}. Nothing new was recorded.`,
      };
    case 'noOpenShift':
      return {
        tone: 'warning',
        icon: 'circle-alert',
        title: "There's no open shift to clock out of.",
        text: 'Nothing was recorded. Clock in to start a new shift.',
      };
    case 'invalidClockOutTime':
      return {
        tone: 'error',
        icon: 'circle-alert',
        title: "Clock out wasn't recorded.",
        text: `The official time must be later than your clock in at ${formatZurichTimeWithZone(feedback.clockInAt)}. Try again in a moment.`,
      };
    case 'forbidden':
      return {
        tone: 'error',
        icon: 'lock',
        title: `You don't have access to ${companyName}.`,
        text: 'Choose another company or contact your administrator.',
      };
    case 'timeServiceUnavailable':
      return {
        tone: 'warning',
        icon: 'triangle-alert',
        title: 'The official time service is unavailable.',
        text: 'Nothing was recorded.',
      };
    case 'requestRejected':
      return {
        tone: 'warning',
        icon: 'triangle-alert',
        title: "Your request wasn't accepted.",
        text: 'Nothing was recorded. Please try again.',
      };
    case 'unknownResult':
      return {
        tone: 'warning',
        icon: 'triangle-alert',
        title: 'Your request may or may not have been recorded.',
        text: 'Check your current status before trying again.',
      };
  }
}

export type PillTone = 'success' | 'neutral' | 'info' | 'warning';

export interface StatusContent {
  pill: { tone: PillTone; label: string } | null;
  heading: string;
  explanation: string | null;
}

/** Pill, heading and explanation of the status card (STATE_MATRIX.md §3.1). */
export function describeStatus(
  shift: ShiftState,
  pending: ClockAction | null,
  feedback: AttendanceFeedback | null,
  companyName: string,
): StatusContent {
  const confirmingText = 'Getting the official Zurich time. This can take a few seconds.';
  if (pending === 'clockIn') {
    return { pill: { tone: 'info', label: 'Confirming' }, heading: 'Clocking you in…', explanation: confirmingText };
  }
  if (pending === 'clockOut') {
    return { pill: { tone: 'info', label: 'Confirming' }, heading: 'Clocking you out…', explanation: confirmingText };
  }

  switch (shift) {
    case 'loading':
      return { pill: null, heading: 'Loading attendance', explanation: `Loading attendance for ${companyName}…` };
    case 'forbidden':
      return { pill: { tone: 'warning', label: 'No access' }, heading: 'Attendance unavailable', explanation: null };
    case 'unknown':
      return { pill: { tone: 'warning', label: 'Status unknown' }, heading: "We couldn't confirm that", explanation: null };
    case 'open':
      return {
        pill: { tone: 'success', label: 'On shift' },
        heading: feedback?.kind === 'invalidClockOutTime' ? "You're still clocked in" : "You're clocked in",
        explanation: `Your shift at ${companyName} is open. Clock out when you finish.`,
      };
    case 'none':
      return feedback?.kind === 'clockedOut'
        ? { pill: { tone: 'neutral', label: 'Not clocked in' }, heading: 'Shift complete', explanation: null }
        : { pill: { tone: 'neutral', label: 'Not clocked in' }, heading: 'Ready to start', explanation: `No open shift at ${companyName}.` };
  }
}

/** Hint under the action buttons; it also explains why one of them is disabled. */
export function actionHint(shift: ShiftState): string | null {
  if (shift === 'open') return 'Clock In is unavailable while a shift is open. Confirmation can take a few seconds.';
  if (shift === 'none') return "Clock Out is available once you're clocked in. Confirmation can take a few seconds.";
  return null;
}
