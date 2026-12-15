export type CalendarDate = {
  year: number;
  month: number;
  day: number;
};

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const parseCalendarDate = (value: string): CalendarDate | null => {
  const match = CALENDAR_DATE_PATTERN.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return null;

  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
    month - 1
  ];
  return day <= daysInMonth ? { year, month, day } : null;
};

const calendarDateValue = ({ year, month, day }: CalendarDate) =>
  year * 10_000 + month * 100 + day;

export const compareCalendarDates = (from: string, to: string) => {
  const parsedFrom = parseCalendarDate(from);
  const parsedTo = parseCalendarDate(to);
  if (!parsedFrom || !parsedTo) return null;

  return Math.sign(calendarDateValue(parsedFrom) - calendarDateValue(parsedTo));
};

const formatCalendarDate = ({ year, month, day }: CalendarDate) =>
  `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

export const normalizeCalendarDateInput = (
  value: string,
  valueAsDate?: Date | null,
) => {
  const parsedValue = parseCalendarDate(value);
  if (parsedValue) return formatCalendarDate(parsedValue);
  if (!valueAsDate || Number.isNaN(valueAsDate.getTime())) return null;

  return formatCalendarDate({
    year: valueAsDate.getUTCFullYear(),
    month: valueAsDate.getUTCMonth() + 1,
    day: valueAsDate.getUTCDate(),
  });
};

const toUtcDate = ({ year, month, day }: CalendarDate) => {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
};

export const calendarDateToUtcIso = (value: string) => {
  const parsed = parseCalendarDate(value);
  return parsed ? toUtcDate(parsed).toISOString() : null;
};

export const calendarDateToNextUtcIso = (value: string) => {
  const parsed = parseCalendarDate(value);
  if (!parsed) return null;

  const date = toUtcDate(parsed);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString();
};

export const formatPeriodDate = (value: string, locale: string) => {
  const parsed = parseCalendarDate(value.slice(0, 10));
  if (!parsed) return null;

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcDate(parsed));
};
