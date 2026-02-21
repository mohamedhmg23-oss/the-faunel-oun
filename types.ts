
export type UserRole = 'ADMIN' | 'COACH' | 'MEMBER';
export type UserStatus = 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'REJECTED' | 'PAUSED' | 'BLOCKED';
export type ThemeMode = 'dark' | 'light';
export type AccessRequestStatus = 'PENDING' | 'GRANTED' | 'DENIED' | 'EXPIRED';

export interface PersonalBest {
  id: string;
  exerciseName: string;
  value: string;
  unit: 'KG' | 'MIN' | 'SEC' | 'REPS';
  date: number;
}

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  notes: string;
  imageUrl?: string;
}

export interface ActiveWorkoutProgress {
  sessionSeconds: number;
  completedExerciseIds: string[];
  exerciseDurations: Record<string, number>;
  activeExerciseId: string | null;
  lastUpdated: number;
}

export interface WorkoutVersion {
  id: string;
  name: string;
  exercises: Exercise[];
  timestamp: number;
  adminName: string;
}

export interface WorkoutSession {
  id: string;
  workoutId: string;
  timestamp: number;
  completedExercises: string[];
  durationMinutes: number;
}

export interface Workout {
  id: string;
  userId: string;
  name: string;
  exercises: Exercise[];
  lastUpdated: number;
  history: WorkoutSession[];
  versions?: WorkoutVersion[];
  progress?: ActiveWorkoutProgress;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: number;
  lastLogin?: number;
  lastSessionId?: string; 
  coachId?: string;
  personalBests?: PersonalBest[];
}

export interface AccessRequest {
  id: string;
  userId: string;
  userName: string;
  timestamp: number;
  status: AccessRequestStatus;
  location: { lat: number; lng: number };
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  timestamp: number;
  location: { lat: number; lng: number };
}

export interface ActivityLog {
  id: string;
  timestamp: number;
  action: string;
  details: string;
  adminName: string;
}

export interface AdminSettings {
  gymLocation: {
    lat: number;
    lng: number;
    radius: number;
  };
  activeQRCode: string;
  qrExpiry: number;
  languages: Language[];
  appVersion: string;
  theme: ThemeMode;
  strictGeofencing: boolean;
  inactivityTimeoutMinutes: number;
  blockMediaCapture: boolean;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: number;
  type: 'INFO' | 'ALERT' | 'SUCCESS';
}

export type Language = 'en' | 'ar';

export interface Translation {
  welcome: string;
  login: string;
  gymLocked: string;
  outsideZone: string;
  workouts: string;
  attendance: string;
  notifications: string;
  adminPanel: string;
  approve: string;
  reject: string;
  suspend: string;
  reactivate: string;
  locationSettings: string;
  qrCode: string;
  noWorkout: string;
  dashboard: string;
  users: string;
  settings: string;
  confirmAction: string;
  cancel: string;
  save: string;
  success: string;
  error: string;
  complete: string;
  history: string;
  paused: string;
  blocked: string;
  logs: string;
}
