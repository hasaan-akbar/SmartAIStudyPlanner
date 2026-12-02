import { Link } from 'react-router-dom';
import {
  formatNotificationTimestamp,
  getCategoryPresentation,
  resolveNotificationActions,
} from '../validations/notificationsUtils';

/**
 * Single chronological notification row matching Stitch Notifications Centre layout.
 */
export default function NotificationFeedItem({
  notification,
  isMarking = false,
  onMarkAsRead,
}) {
  const presentation = getCategoryPresentation(notification.category, notification.entityType);
  const actions = resolveNotificationActions(notification);
  const formattedTime = formatNotificationTimestamp(notification.createdAt);
  const isUnread = !notification.isRead;

  return (
    <article
      className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-colors duration-state-change ${
        isUnread ? 'bg-soft-teal/25' : 'bg-surface'
      }`}
      data-read={String(notification.isRead)}
      data-cat={notification.category}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <span
          className={`inline-flex items-center justify-center w-9 h-9 rounded-full shrink-0 mt-0.5 ${presentation.iconBgClass}`}
        >
          <span
            className={`material-symbols-outlined text-[18px] ${presentation.iconColorClass}`}
            aria-hidden="true"
          >
            {presentation.icon}
          </span>
        </span>

        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {isUnread ? (
              <span
                className="w-2 h-2 rounded-full bg-primary shrink-0"
                aria-label="Unread"
              />
            ) : null}
            <span
              className={`px-2 py-0.5 rounded-full font-label text-label-sm ${presentation.badgeClass}`}
            >
              {presentation.label}
            </span>
            {formattedTime ? (
              <span className="font-label text-label-sm text-text-secondary tabular-nums">
                {formattedTime}
              </span>
            ) : null}
          </div>

          <h2 className="font-headline text-title-sm text-primary-navy">
            {notification.title}
          </h2>

          {notification.message ? (
            <p className="font-body text-body-sm text-text-secondary text-pretty">
              {notification.message}
            </p>
          ) : null}

          {actions.length > 0 ? (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {actions.map((action) => (
                <Link
                  key={`${notification.id}-${action.to}-${action.label}`}
                  to={action.to}
                  className={
                    action.primary
                      ? 'font-label text-label-md text-primary hover:text-primary-navy underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded'
                      : 'font-label text-label-md text-text-secondary hover:text-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded'
                  }
                >
                  {action.label}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {isUnread ? (
        <button
          type="button"
          disabled={isMarking}
          onClick={() => onMarkAsRead(notification.id)}
          className="h-8 px-2.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0 self-start whitespace-nowrap transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {isMarking ? 'Marking...' : 'Mark as Read'}
        </button>
      ) : (
        <span className="font-label text-label-md text-text-secondary shrink-0 self-start">
          Read
        </span>
      )}
    </article>
  );
}
