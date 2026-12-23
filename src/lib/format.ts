const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/;

/**
 * Форматирует дату/время из ответа API в локальный русский формат.
 * Для naive ISO-строк backend (?T18:30:00?) не зависит от часового пояса браузера.
 */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return "—";
  }
  const text = value.trim();
  const match = ISO_PATTERN.exec(text);
  if (match) {
    const [, year, month, day, hours, minutes] = match;
    const monthNumber = Number(month);
    const dayNumber = Number(day);
    const hoursNumber = Number(hours);
    const minutesNumber = Number(minutes);
    if (
      monthNumber >= 1 &&
      monthNumber <= 12 &&
      dayNumber >= 1 &&
      dayNumber <= 31 &&
      hoursNumber >= 0 &&
      hoursNumber <= 23 &&
      minutesNumber >= 0 &&
      minutesNumber <= 59
    ) {
      return `${day}.${month}.${year}, ${hours}:${minutes}`;
    }
  }
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    return "—";
  }
  return parsed.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) {
    return "—";
  }
  return `${Math.round(minutes)} мин`;
}

export function formatRating(
  rating: number | null | undefined,
  skipped = false,
): string {
  if (skipped || rating === -1) {
    return "Пропущено";
  }
  if (rating === null || rating === undefined) {
    return "Без оценки";
  }
  return `${rating} / 10`;
}

export function formatAverageRating(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  return `${value.toFixed(1).replace(".", ",")} / 10`;
}

export function pluralizeRu(
  count: number,
  forms: { one: string; few: string; many: string },
): string {
  const abs = Math.abs(Math.trunc(count)) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) {
    return forms.many;
  }
  if (last === 1) {
    return forms.one;
  }
  if (last >= 2 && last <= 4) {
    return forms.few;
  }
  return forms.many;
}
