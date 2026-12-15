import type { UserLevel } from "@/lib/api/types";

export const LEVEL_LABELS: Record<UserLevel, string> = {
  Beginner: "Новичок",
  Intermediate: "Средний",
  Expert: "Продвинутый",
};

export const MUSCLE_LABELS: Record<string, string> = {
  Abdominals: "Пресс",
  Abductors: "Отводящие мышцы бедра",
  Adductors: "Приводящие мышцы бедра",
  Biceps: "Бицепсы",
  Calves: "Икры",
  Chest: "Грудь",
  Core: "Кор",
  Forearms: "Предплечья",
  Glutes: "Ягодицы",
  Hamstrings: "Бицепсы бедра",
  Lats: "Широчайшие мышцы спины",
  "Lower Back": "Поясница",
  "Middle Back": "Средняя часть спины",
  Back: "Спина",
  Neck: "Шея",
  Quadriceps: "Квадрицепсы",
  Shoulders: "Плечи",
  Traps: "Трапеции",
  Triceps: "Трицепсы",
};

export const EQUIPMENT_LABELS: Record<string, string> = {
  Barbell: "Штанга",
  "Body Only": "Собственный вес",
  Bands: "Эспандеры",
  Cable: "Блочный тренажёр",
  Dumbbell: "Гантели",
  "E-Z Curl Bar": "EZ-гриф",
  "EZ Curl Bar": "EZ-гриф",
  "Exercise Ball": "Фитбол",
  "Foam Roll": "Массажный ролл",
  Kettlebells: "Гири",
  Machine: "Тренажёр",
  "Medicine Ball": "Медбол",
  None: "Без инвентаря",
  Other: "Другое",
};

export const EXERCISE_TYPE_LABELS: Record<string, string> = {
  Strength: "Силовое",
  Stretching: "Растяжка",
  Plyometrics: "Плиометрика",
  Powerlifting: "Пауэрлифтинг",
  Cardio: "Кардио",
  "Olympic Weightlifting": "Тяжёлая атлетика",
  Strongman: "Стронгмен",
};

export function labelFor(map: Record<string, string>, value: string): string {
  return map[value] ?? value;
}
