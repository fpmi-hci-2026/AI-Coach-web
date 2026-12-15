export type UserRole = "user" | "admin";
export type UserLevel = "Beginner" | "Intermediate" | "Expert";
export type FeedbackDifficulty = "easy" | "normal" | "hard";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  level?: UserLevel | null;
}

export interface Token {
  access_token: string;
  token_type: string;
}

export interface MessageResponse {
  detail: string;
}

export interface DeletedResponse {
  id: number;
  message: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface FormDataResponse {
  muscles: string[];
  equipment: string[];
  injuries: string[];
}

export interface Exercise {
  id: number;
  title: string;
  desc?: string | null;
  body_part: string;
  equipment: string;
  level: UserLevel;
  type: string;
  is_compound: 0 | 1;
  features?: Record<string, number | string>;
}

export interface ExerciseOut {
  id: number;
  title: string;
  desc?: string | null;
  body_part: string;
  equipment: string;
  type: string;
  slot_type: string;
}

export interface ExerciseSearchParams {
  q?: string;
  body_part?: string;
  equipment?: string;
  level?: UserLevel | "";
  type?: string;
  skip?: number;
  limit?: number;
}

export interface ExerciseSearchResult {
  items: Exercise[];
  total: number | null;
  contentRange: string | null;
}

export interface GenerateWorkoutRequest {
  target_muscles: string[];
  duration: number;
  user_level_str: UserLevel;
  equipment?: string[];
  injuries?: string[];
}

export interface WorkoutResponse {
  error: boolean;
  message?: string | null;
  plan: ExerciseOut[];
  cooldown: ExerciseOut[];
}

export interface WorkoutDetails {
  id: number;
  date: string;
  plan_data: Record<string, unknown>;
  items: Array<{
    id: number;
    order: number;
    slot_type: string;
    is_skipped: boolean;
    exercise: Exercise;
  }>;
}

export interface FeedbackCreate {
  workout_item_id: number;
  rating: number;
  difficulty?: FeedbackDifficulty | null;
}

export interface FeedbackResult {
  success: boolean;
}

export interface WorkoutHistoryEntry {
  id: number;
  date: string;
  duration?: number;
  muscles?: string[];
  level?: string;
  exercises_count: number;
  exercises: Array<{ title: string; skipped: boolean }>;
}

export interface WorkoutStats {
  period_days: number;
  total_workouts: number;
  total_minutes: number;
  avg_rating: number | null;
  by_muscle?: Record<string, number>;
}

export interface DifficultyWordInput {
  word: string;
  difficulty_mod: number;
}

export interface DifficultyWord extends DifficultyWordInput {
  id: number;
}

export interface InjuryInput {
  name: string;
  word: string;
}

export interface Injury extends InjuryInput {
  id: number;
}

export interface SystemSettingsInput {
  name: string;
  weight_body: number;
  weight_equip: number;
  weight_level: number;
  is_active: boolean;
}

export interface SystemSettings extends SystemSettingsInput {
  id: number;
}

export interface UserRoleUpdate {
  role: UserRole;
}

export interface AuditLogEntry {
  id: number;
  actor: string;
  action: string;
  status: "success" | "error" | "denied";
  created_at: string;
  user_id?: number | null;
  payload?: Record<string, unknown>;
  detail?: string | null;
}

export type AdminStats = Record<string, unknown>;

export interface PageParams {
  skip?: number;
  limit?: number;
}
