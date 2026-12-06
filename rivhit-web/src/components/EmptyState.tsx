import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

interface EmptyStateProps {
  icon: IconName;
  tone?: 'neutral' | 'danger';
  /** Heading element level; the status card owns the page h1. */
  headingLevel: 'h1' | 'h2' | 'h3';
  title: string;
  text: string;
  children?: ReactNode;
}

/** Centered icon badge, heading, one sentence and an optional button (states 9, 22 and 24). */
export function EmptyState({ icon, tone = 'neutral', headingLevel: Heading, title, text, children }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <span className={`empty-state__badge empty-state__badge--${tone}`}>
        <Icon name={icon} />
      </span>
      <Heading className="empty-state__title">{title}</Heading>
      <p className="empty-state__text">{text}</p>
      {children}
    </div>
  );
}
