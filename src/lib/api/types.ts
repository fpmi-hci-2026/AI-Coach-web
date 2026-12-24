export type UserRole = "user" | "admin";
export type UserLevel = "Beginner" | "Intermediate" | "Expert";
export type FeedbackDifficulty = "easy" | "normal" | "hard";

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  level: UserLevel | null;
  equipment: string[];
  injuries: string[];
}

export interface ProfileUpdate {
  level?: UserLevel | null;
  equipment?: string[] | null;
  injuries?: string[] | null;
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
  levels: UserLevel[];
  types: string[];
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

export interface WorkoutExercise {
  id: number;
  workout_item_id: number;
  title: string;
  desc?: string | null;
  body_part: string;
  equipment: string;
  level: UserLevel;
  type: string;
  slot_type: string;
  xai: string;
  safety_verified: boolean;
}

export interface SafetySummary {
  applied_injuries: string[];
  blocked_flags: string[];
  excluded_count: number;
  safety_guarantee: string;
}

export type ExerciseSort = "title_asc" | "title_desc" | "id_asc" | "id_desc";

export interface ExerciseSearchParams {
  q?: string;
  body_part?: string;
  equipment?: string;
  level?: UserLevel | "";
  type?: string;
  sort?: ExerciseSort;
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
  equipment?: string[] | null;
  injuries?: string[] | null;
}

export interface WorkoutResponse {
  workout_id: number;
  error: boolean;
  message: string | null;
  plan: WorkoutExercise[];
  cooldown: WorkoutExercise[];
  safety: SafetySummary;
}

export interface WorkoutDetails {
  id: number;
  date: string;
  plan_data: Record<string, unknown>;
  safety: SafetySummary;
  items: Array<{
    workout_item_id: number;
    order: number;
    slot_type: string;
    is_skipped: boolean;
    rating: number | null;
    xai: string;
    exercise: Exercise;
  }>;
}

export interface FeedbackCreate {
  workout_item_id: number;
  rating: number;
  difficulty?: FeedbackDifficulty | null;
  comment?: string | null;
}

export interface FeedbackResult {
  success: boolean;
  workout_item_id: number;
  rating: number;
  is_skipped: boolean;
  message: string;
}

export interface ReplaceWorkoutItemRequest {
  equipment?: string[] | null;
  injuries?: string[] | null;
}

export interface ReplacementResponse {
  workout_item_id: number;
  previous_exercise: WorkoutExercise;
  exercise: WorkoutExercise;
  message: string;
}

export interface WorkoutHistoryEntry {
  id: number;
  date: string;
  duration?: number;
  muscles?: string[];
  level?: string;
  exercises_count: number;
  exercises: Array<{
    workout_item_id: number;
    exercise_id: number;
    title: string;
    rating: number | null;
    skipped: boolean;
  }>;
}

export interface WorkoutStats {
  period_days: number;
  total_workouts: number;
  total_minutes: number;
  avg_rating: number | null;
  by_muscle?: Record<string, number>;
  by_level?: Record<string, number>;
  skipped_count?: number;
  replaced_count?: number;
  feedback_count?: number;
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

export interface EquipmentInput {
  name: string;
  word: string;
}

export interface Equipment extends EquipmentInput {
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

export interface AdminStats {
  users_total: number;
  workouts_total: number;
  exercises_total: number;
  feedback_total: number;
  active_settings?: number;
  [key: string]: unknown;
}

export interface HealthResponse {
  status: string;
  version: string;
}

export interface DbHealthResponse {
  status: string;
  database: string;
}

export interface PageParams {
  skip?: number;
  limit?: number;
}
