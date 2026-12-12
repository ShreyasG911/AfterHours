const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatPrice(amount: number): string {
  if (amount <= 0) {
    return 'Free';
  }
  return `₹${inrFormatter.format(amount)}`;
}

export function formatEventDate(isoDate: string): string {
  const date = new Date(isoDate);
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatEventShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export function formatEventTime(isoDate: string): string {
  const date = new Date(isoDate);
  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatDateTimeInputValue(isoDate: string): string {
  const date = new Date(isoDate);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  const local = new Date(date.getTime() - offsetMs);
  return local.toISOString().slice(0, 16);
}

export function isEventPast(isoDate: string): boolean {
  return new Date(isoDate).getTime() <= Date.now();
}

export function isUpcomingWeekendEvent(isoDate: string): boolean {
  const target = new Date(isoDate).getTime();
  const now = new Date();
  if (target <= now.getTime()) {
    return false;
  }

  const day = now.getDay();
  const start = new Date(now);
  const end = new Date(now);

  if (day === 5 || day === 6 || day === 0) {
    start.setHours(0, 0, 0, 0);
    const daysUntilSunday = day === 0 ? 0 : 7 - day;
    end.setDate(now.getDate() + daysUntilSunday);
    end.setHours(23, 59, 59, 999);
  } else {
    const daysUntilFriday = 5 - day;
    start.setDate(now.getDate() + daysUntilFriday);
    start.setHours(0, 0, 0, 0);
    end.setDate(start.getDate() + 2);
    end.setHours(23, 59, 59, 999);
  }

  return target >= start.getTime() && target <= end.getTime();
}
