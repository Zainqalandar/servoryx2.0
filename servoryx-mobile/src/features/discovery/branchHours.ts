import type { PublicBranch } from './discoveryApi';

type Week = PublicBranch['workingHours'];
export const weekdays = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function clock(value: string) {
  const [hour, minutes] = value.split(':');
  const h = Number(hour);
  return (h % 12 || 12) + ':' + minutes + (h < 12 ? ' AM' : ' PM');
}

export function intervalsLabel(intervals: Week[number]['intervals']) {
  return (
    intervals
      .map(
        ({ open, close, overnight }) =>
          clock(open) + ' – ' + clock(close) + (overnight ? ' (next day)' : ''),
      )
      .join(', ') || 'Closed'
  );
}

export function branchHours(
  { workingHours, timezone }: Pick<PublicBranch, 'workingHours' | 'timezone'>,
  now: Date,
) {
  if (!workingHours.some(day => day.intervals.length)) return null;
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    return null;
  }
  const get = (type: string) => parts.find(part => part.type === type)?.value;
  const weekday = weekdays.indexOf(get('weekday') ?? '');
  const hour = get('hour');
  const minute = get('minute');
  if (weekday < 0 || !hour || !minute) return null;
  const time = hour.padStart(2, '0') + ':' + minute;
  const day = workingHours.find(d => d.weekday === weekday);
  if (!day) return null;
  const previous = workingHours.find(d => d.weekday === (weekday + 6) % 7);
  const carried = previous?.intervals.find(
    slot => slot.overnight && time < slot.close,
  );
  const open =
    !!carried ||
    day.intervals.some(
      slot => time >= slot.open && (slot.overnight || time < slot.close),
    );
  const label =
    [
      carried ? 'Until ' + clock(carried.close) : '',
      day.intervals.length ? intervalsLabel(day.intervals) : '',
    ]
      .filter(Boolean)
      .join(', ') || 'Closed today';
  return { open, label };
}
