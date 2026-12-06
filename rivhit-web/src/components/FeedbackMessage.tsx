import { Icon, type IconName } from './Icon';

export type FeedbackTone = 'success' | 'info' | 'warning' | 'error';

export interface FeedbackAction {
  label: string;
  variant: 'primary' | 'secondary';
  onClick: () => void;
}

interface FeedbackMessageProps {
  tone: FeedbackTone;
  icon: IconName;
  title: string;
  text: string;
  action?: FeedbackAction;
}

/**
 * Inline banner (never a toast or modal). Warnings and errors use role="alert",
 * success and info use role="status", so screen readers announce them when they appear.
 */
export function FeedbackMessage({ tone, icon, title, text, action }: FeedbackMessageProps) {
  const role = tone === 'warning' || tone === 'error' ? 'alert' : 'status';
  return (
    <div className={`feedback feedback--${tone}`} role={role}>
      <Icon name={icon} />
      <div className="feedback__body">
        <p className="feedback__title">{title}</p>
        <p>{text}</p>
        {action && (
          <button type="button" className={`button button--${action.variant} feedback__action`} onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
