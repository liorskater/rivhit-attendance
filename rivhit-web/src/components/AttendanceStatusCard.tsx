import { formatZurichDate, formatZurichTime, zurichUtcOffset, zurichZoneAbbreviation } from '../utils/dateTime';
import { AttendanceActions } from './AttendanceActions';
import { actionHint, describeFeedback, describeStatus, type AttendanceFeedback, type ClockAction, type ShiftState } from './attendanceCopy';
import { FeedbackMessage, type FeedbackAction } from './FeedbackMessage';
import { Icon } from './Icon';

interface AttendanceStatusCardProps {
  companyName: string;
  shift: ShiftState;
  pending: ClockAction | null;
  /** Server timestamp of the open shift's clock in; null when no shift is open. */
  lastClockIn: string | null;
  feedback: AttendanceFeedback | null;
  canClockIn: boolean;
  canClockOut: boolean;
  onClockIn: () => void;
  onClockOut: () => void;
  onRetry: (action: ClockAction) => void;
  onRefreshStatus: () => void;
}

const HINT_ID = 'attendance-action-hint';

/**
 * Status pill, heading, last confirmed clock in, feedback banner, the two action buttons
 * and the hint line (states 8 and 10–20). It only displays what it is given; whether an
 * action is allowed is decided by AttendancePage from the server's last answer.
 */
export function AttendanceStatusCard(props: AttendanceStatusCardProps) {
  const { companyName, shift, pending, lastClockIn, feedback, canClockIn, canClockOut, onClockIn, onClockOut, onRetry, onRefreshStatus } = props;

  const status = describeStatus(shift, pending, feedback, companyName);
  const hint = pending === null ? actionHint(shift) : null;
  const showProgress = pending !== null || shift === 'loading';
  const openShiftClockIn = shift === 'open' ? lastClockIn : null;

  return (
    <section className="card status-card" aria-labelledby="status-title" aria-busy={showProgress || undefined}>
      <div className="status-card__top">
        {status.pill ? (
          <span className={`pill pill--${status.pill.tone}`}>
            <span className="pill__dot" aria-hidden="true" />
            {status.pill.label}
          </span>
        ) : (
          <span />
        )}
        <span className="timezone">
          <Icon name="globe" />
          {openShiftClockIn
            ? `Europe/Zurich · ${zurichZoneAbbreviation(openShiftClockIn)} (${zurichUtcOffset(openShiftClockIn)})`
            : 'Europe/Zurich'}
        </span>
      </div>

      <div className="status-card__heading">
        <h1 id="status-title" className={shift === 'loading' && pending === null ? 'visually-hidden' : undefined}>
          {status.heading}
        </h1>
        {status.explanation && <p role={showProgress ? 'status' : undefined}>{status.explanation}</p>}
        {showProgress && <div className="progress" aria-hidden="true" />}
        {shift === 'loading' && pending === null && (
          <div className="status-card__skeleton" aria-hidden="true">
            <span className="skeleton skeleton--w55" />
            <span className="skeleton skeleton--w80" />
          </div>
        )}
      </div>

      {openShiftClockIn && (
        <div className="info-boxes">
          <div className="info-box">
            <span className="info-box__label">Last confirmed clock in</span>
            <span className="info-box__time">
              <span className="info-box__time-value">{formatZurichTime(openShiftClockIn, true)}</span>
              <span className="info-box__zone">{zurichZoneAbbreviation(openShiftClockIn)}</span>
            </span>
            <span className="info-box__date">
              {formatZurichDate(openShiftClockIn)}
              <span className="mobile-only"> · server time</span>
            </span>
          </div>
          <div className="info-box desktop-only">
            <span className="info-box__label">Recorded by</span>
            <span className="info-box__title">Server time, Europe/Zurich</span>
            <span className="info-box__date">Your device clock is never used for attendance.</span>
          </div>
        </div>
      )}

      {feedback && <FeedbackMessage {...describeFeedback(feedback, companyName)} action={feedbackAction(feedback, onRetry, onRefreshStatus)} />}

      <div className="status-card__actions">
        <AttendanceActions
          canClockIn={canClockIn}
          canClockOut={canClockOut}
          pending={pending}
          hintId={hint ? HINT_ID : undefined}
          onClockIn={onClockIn}
          onClockOut={onClockOut}
        />
        {hint && (
          <p id={HINT_ID} className="status-card__hint">
            {hint}
          </p>
        )}
      </div>
    </section>
  );
}

/** Only two banners carry a button: retry after 503, and refresh after an unknown result. */
function feedbackAction(feedback: AttendanceFeedback, onRetry: (action: ClockAction) => void, onRefreshStatus: () => void): FeedbackAction | undefined {
  if (feedback.kind === 'timeServiceUnavailable') {
    const action = feedback.action;
    return { label: action === 'clockIn' ? 'Retry Clock In' : 'Retry Clock Out', variant: 'secondary', onClick: () => onRetry(action) };
  }
  if (feedback.kind === 'unknownResult') {
    return { label: 'Refresh status', variant: 'primary', onClick: onRefreshStatus };
  }
  return undefined;
}
