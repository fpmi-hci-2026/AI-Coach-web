/** Добавляет/убирает значение в массиве, сохраняя порядок и уникальность. */
export function toggleInList(
  values: readonly string[],
  value: string,
  maxItems?: number,
): string[] {
  if (values.includes(value)) {
    return values.filter((item) => item !== value);
  }
  if (maxItems !== undefined && values.length >= maxItems) {
    return [...values];
  }
  return [...values, value];
}

/** Удаляет пустые строки и дубликаты, сохраняя порядок первого вхождения. */
export function uniqueStrings(values: readonly string[]): string[] {
  const result: string[] = [];
  for (const raw of values) {
    const value = raw.trim();
    if (value.length > 0 && !result.includes(value)) {
      result.push(value);
    }
  }
  return result;
}

/** Сравнивает два списка строк как множества (без учёта порядка и пробелов). */
export function sameStringSet(a: readonly string[], b: readonly string[]): boolean {
  const left = uniqueStrings(a);
  const right = uniqueStrings(b);
  if (left.length !== right.length) {
    return false;
  }
  const rightSet = new Set(right);
  return left.every((item) => rightSet.has(item));
}
