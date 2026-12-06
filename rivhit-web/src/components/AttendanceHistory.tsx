import type { AttendanceHistoryItem, AttendanceHistoryPage } from '../types/attendance';
import { formatDuration, formatZurichDate, formatZurichTime, zurichZoneAbbreviation } from '../utils/dateTime';
import { EmptyState } from './EmptyState';

export interface HistoryState {
  status: 'loading' | 'ready' | 'error';
  /** The last page the server returned; null on first load and after a company switch. */
  data: AttendanceHistoryPage | null;
}

interface AttendanceHistoryProps {
  history: HistoryState;
  onRetry: () => void;
  onPageChange: (page: number) => void;
}

/**
 * "Recent attendance" card (states 21–24) with Previous / Page X of Y / Next.
 * Desktop shows a five-column table, mobile a two-line list (switched by CSS).
 */
export function AttendanceHistory({ history, onRetry, onPageChange }: AttendanceHistoryProps) {
  const { status, data } = history;

  return (
    <section className="card history" aria-labelledby="history-title" aria-busy={status === 'loading' || undefined}>
      <div className="history__header">
        <h2 id="history-title">Recent attendance</h2>
        <span className="history__zone">
          <span className="desktop-only">All times in </span>Europe/Zurich
        </span>
      </div>

      {status === 'error' ? (
        <EmptyState icon="circle-alert" tone="danger" headingLevel="h3" title="History couldn't be loaded" text="Your attendance status above is not affected.">
          <button type="button" className="button button--secondary" onClick={onRetry}>
            Try again
          </button>
        </EmptyState>
      ) : data === null ? (
        <HistorySkeleton />
      ) : data.totalCount === 0 ? (
        <EmptyState icon="clock" headingLevel="h3" title="No attendance yet" text="Your shifts will appear here after your first clock in." />
      ) : (
        <>
          <HistoryTable items={data.items} />
          <HistoryList items={data.items} />
          {data.totalPages > 1 && (
            <nav className="history__pagination" aria-label="History pages">
              <button
                type="button"
                className="button button--secondary button--compact"
                disabled={status === 'loading' || data.page <= 1}
                onClick={() => onPageChange(data.page - 1)}
              >
                Previous
              </button>
              <span className="history__page-label" aria-live="polite">
                Page {data.page} of {data.totalPages}
              </span>
              <button
                type="button"
                className="button button--secondary button--compact"
                disabled={status === 'loading' || !data.hasMore}
                onClick={() => onPageChange(data.page + 1)}
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function HistorySkeleton() {
  return (
    <div className="history__skeleton" aria-hidden="true">
      {[0, 1, 2].map((row) => (
        <div key={row} className="history__skeleton-row">
          <span className="history__skeleton-lines">
            <span className="skeleton skeleton--w35" />
            <span className="skeleton skeleton--w60" />
          </span>
          <span className="skeleton skeleton--pill" />
        </div>
      ))}
    </div>
  );
}

function TimeWithZone({ timestamp }: { timestamp: string }) {
  return (
    <>
      {formatZurichTime(timestamp)} <span className="history__abbr">{zurichZoneAbbreviation(timestamp)}</span>
    </>
  );
}

function HistoryTable({ items }: { items: AttendanceHistoryItem[] }) {
  return (
    <div className="history__scroll desktop-only">
      <div role="table" aria-label="Recent attendance" className="history-table">
        <div role="row" className="history-table__row history-table__row--head">
          <span role="columnheader">Date</span>
          <span role="columnheader">Clock in</span>
          <span role="columnheader">Clock out</span>
          <span role="columnheader">Duration</span>
          <span role="columnheader">Status</span>
        </div>
        {items.map((item) => {
          const isOpen = item.clockOutAt === null;
          return (
            <div role="row" key={item.attendanceId} className={isOpen ? 'history-table__row history-table__row--open' : 'history-table__row'}>
              <span role="cell" className="history__date">
                {formatZurichDate(item.clockInAt)}
              </span>
              <span role="cell">
                <TimeWithZone timestamp={item.clockInAt} />
              </span>
              <span role="cell" className={isOpen ? 'text-muted' : undefined}>
                {item.clockOutAt === null ? 'Not yet' : <TimeWithZone timestamp={item.clockOutAt} />}
              </span>
              <span role="cell" className={isOpen ? 'text-in-progress' : undefined}>
                {item.clockOutAt === null ? 'In progress' : formatDuration(item.clockInAt, item.clockOutAt)}
              </span>
              <span role="cell">
                <StatusTag isOpen={isOpen} />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HistoryList({ items }: { items: AttendanceHistoryItem[] }) {
  return (
    <ul className="history-list mobile-only" aria-label="Recent attendance">
      {items.map((item) => {
        const isOpen = item.clockOutAt === null;
        return (
          <li key={item.attendanceId} className={isOpen ? 'history-list__item history-list__item--open' : 'history-list__item'}>
            <div className="history-list__line">
              <span className="history__date">{formatZurichDate(item.clockInAt)}</span>
              {item.clockOutAt === null ? <StatusTag isOpen /> : <span className="history-list__duration">{formatDuration(item.clockInAt, item.clockOutAt)}</span>}
            </div>
            <div className="history-list__line history-list__line--secondary">
              <span>
                {item.clockOutAt === null
                  ? `In ${formatZurichTime(item.clockInAt)} ${zurichZoneAbbreviation(item.clockInAt)} · not clocked out`
                  : `In ${formatZurichTime(item.clockInAt)} · Out ${formatZurichTime(item.clockOutAt)} ${zurichZoneAbbreviation(item.clockOutAt)}`}
              </span>
              {isOpen ? <span className="text-in-progress">In progress</span> : <span>Completed</span>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function StatusTag({ isOpen }: { isOpen: boolean }) {
  return isOpen ? (
    <span className="tag tag--open">
      <span className="tag__dot" aria-hidden="true" />
      Open
    </span>
  ) : (
    <span className="tag tag--completed">Completed</span>
  );
}
