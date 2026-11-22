export function isValidTimeZone(timeZone: string): boolean;
export function dateInZone(date: Date, timeZone: string): string;
export function formatCalendarDate(isoDate: string, options: Intl.DateTimeFormatOptions, locale?: string): string;
export function formatInstant(value: string | number | Date, timeZone: string, options: Intl.DateTimeFormatOptions, locale?: string): string;
