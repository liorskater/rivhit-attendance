import type { ClockAction } from './attendanceCopy';
import { Icon } from './Icon';

interface AttendanceActionsProps {
  canClockIn: boolean;
  canClockOut: boolean;
  pending: ClockAction | null;
  hintId: string | undefined;
  onClockIn: () => void;
  onClockOut: () => void;
}

/**
 * Exactly two buttons, always Clock In first and Clock Out second. Only their enabled,
 * disabled or busy state changes; they never move, hide or swap.
 */
export function AttendanceActions({ canClockIn, canClockOut, pending, hintId, onClockIn, onClockOut }: AttendanceActionsProps) {
  return (
    <div className="actions">
      <ActionButton
        label="Clock In"
        busyLabel="Clocking in…"
        icon="log-in"
        enabled={canClockIn}
        busy={pending === 'clockIn'}
        hintId={hintId}
        onClick={onClockIn}
      />
      <ActionButton
        label="Clock Out"
        busyLabel="Clocking out…"
        icon="log-out"
        enabled={canClockOut}
        busy={pending === 'clockOut'}
        hintId={hintId}
        onClick={onClockOut}
      />
    </div>
  );
}

interface ActionButtonProps {
  label: string;
  busyLabel: string;
  icon: 'log-in' | 'log-out';
  enabled: boolean;
  busy: boolean;
  hintId: string | undefined;
  onClick: () => void;
}

function ActionButton({ label, busyLabel, icon, enabled, busy, hintId, onClick }: ActionButtonProps) {
  return (
    <button
      type="button"
      className={busy ? 'button button--primary button--action is-busy' : 'button button--primary button--action'}
      disabled={!enabled}
      aria-busy={busy || undefined}
      aria-describedby={hintId}
      onClick={onClick}
    >
      {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name={icon} />}
      <span>{busy ? busyLabel : label}</span>
    </button>
  );
}
