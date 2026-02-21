
import { GoogleGenAI } from "@google/genai";
import { User, Workout, AdminSettings, Notification, AttendanceRecord, WorkoutSession, ActivityLog, ThemeMode, WorkoutVersion, AccessRequest, PersonalBest, UserStatus, ActiveWorkoutProgress } from './types';
import { DEFAULT_ADMIN_SETTINGS } from './constants';
import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs
} from "firebase/firestore";
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "XXXX",
  appId: "XXXX"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const GLOBAL_DB_KEY = 'goodagym_cloud_v5_db';
export async function createUser(userData:any) {
  await addDoc(collection(db, "users"), userData);
}
export async function getUsers() {
  const querySnapshot = await getDocs(collection(db, "users"));
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
}
class ApiService {
  private static instance: ApiService;
  private token: string | null = localStorage.getItem('goodagym_auth_token');

  private constructor() {
    this.initDatabase();
    window.addEventListener('storage', (e) => {
      if (e.key === GLOBAL_DB_KEY) {
        window.dispatchEvent(new CustomEvent('cloud_sync'));
      }
    });
  }

  static getInstance() {
    if (!ApiService.instance) {
      ApiService.instance = new ApiService();
    }
    return ApiService.instance;
  }

  private initDatabase() {
    if (!localStorage.getItem(GLOBAL_DB_KEY)) {
      const initialData = {
        users: [
          { id: '1', name: 'المدير العام', email: 'admin@goodagym.com', role: 'ADMIN', status: 'APPROVED', createdAt: Date.now() },
          { id: '4', name: 'الكوتش فادي', email: 'coach@goodagym.com', role: 'COACH', status: 'APPROVED', createdAt: Date.now() },
        ],
        workouts: [],
        accessRequests: [],
        logs: [],
        settings: { ...DEFAULT_ADMIN_SETTINGS, gymInstanceId: Math.random().toString(36).substring(2, 15).toUpperCase() }
      };
      localStorage.setItem(GLOBAL_DB_KEY, JSON.stringify(initialData));
    }
  }

  private getDb() {
    return JSON.parse(localStorage.getItem(GLOBAL_DB_KEY) || '{}');
  }

  private saveDb(db: any) {
    localStorage.setItem(GLOBAL_DB_KEY, JSON.stringify(db));
    window.dispatchEvent(new CustomEvent('cloud_sync'));
  }

  private async networkLatency() {
    return new Promise(resolve => setTimeout(resolve, 300));
  }

  private logActivity(action: string, details: string, adminName: string = 'SYSTEM') {
    const db = this.getDb();
    if (!db.logs) db.logs = [];
    db.logs.unshift({
      id: Math.random().toString(36).substring(2, 9),
      timestamp: Date.now(),
      action,
      details,
      adminName
    });
    this.saveDb(db);
  }

  // --- CROSS-DEVICE SYNC ENGINE ---
  exportDatabase(): string {
    const db = this.getDb();
    // In a real app, this would be encrypted. Here we use Base64 to create a "Sync Token"
    return btoa(unescape(encodeURIComponent(JSON.stringify(db))));
  }

  importDatabase(syncToken: string): void {
    try {
      const jsonStr = decodeURIComponent(escape(atob(syncToken)));
      const importedDb = JSON.parse(jsonStr);
      
      // Validation check
      if (!importedDb.users || !importedDb.settings) {
        throw new Error("Invalid Sync Token: Missing core schema.");
      }

      this.saveDb(importedDb);
      this.logActivity('GLOBAL_SYNC', 'Database state merged from external Sync Token.');
    } catch (e) {
      console.error("Sync Import Failed:", e);
      throw new Error("Failed to parse Sync Token. Ensure it was copied correctly.");
    }
  }

  async analyzeLocation(lat: number, lng: number, context: string): Promise<string> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Analyze the security and geographic context of this location: ${context}. Coordinates: ${lat}, ${lng}. Is this a valid commercial gym area? Suggest 3 safety checkpoints.`,
        config: {
          tools: [{ googleMaps: {} }],
          toolConfig: {
            retrievalConfig: {
              latLng: {
                latitude: lat,
                longitude: lng
              }
            }
          }
        },
      });
      return response.text || "Security analysis unavailable.";
    } catch (e) {
      console.error("Gemini Location Analysis Error:", e);
      return "Unable to perform AI geographic audit at this time.";
    }
  }

  async register(name: string, email: string): Promise<User> {
    await this.networkLatency();
    const db = this.getDb();
    if (db.users.find((u: any) => u.email.toLowerCase() === email.toLowerCase())) {
      throw new Error('Email already registered');
    }

    const newUser: User = {
      id: Math.random().toString(36).substring(2, 9),
      name,
      email: email.toLowerCase(),
      role: 'MEMBER',
      status: 'PENDING',
      createdAt: Date.now()
    };

    db.users.push(newUser);
    this.saveDb(db);
    this.logActivity('USER_REGISTERED', `New user ${name} (${email}) registered.`);
    return newUser;
  }

  async login(email: string): Promise<{ user: User; token: string }> {
    await this.networkLatency();
    const db = this.getDb();
    const user = db.users.find((u: any) => u.email.toLowerCase() === email.toLowerCase());

    if (!user) throw new Error('User not found');
    if (user.status === 'BLOCKED') throw new Error('Account permanently suspended by security team.');

    const token = `jwt_v5_${btoa(user.email)}_${Date.now()}`;
    this.token = token;
    localStorage.setItem('goodagym_auth_token', token);
    this.logActivity('USER_LOGIN', `User ${user.name} logged in.`);
    return { user, token };
  }

  async me(): Promise<User | null> {
    if (!this.token) return null;
    const db = this.getDb();
    try {
      const parts = this.token.split('_');
      if (parts.length < 3) return null;
      const email = atob(parts[2]);
      const user = db.users.find((u: any) => u.email === email);
      if (user && user.status === 'BLOCKED') {
        this.logout();
        return null;
      }
      return user || null;
    } catch (e) {
      return null;
    }
  }

  logout() {
    this.token = null;
    localStorage.removeItem('goodagym_auth_token');
  }

  async getUsers(): Promise<User[]> {
    return this.getDb().users;
  }

  async approveUser(userId: string): Promise<void> {
    const db = this.getDb();
    const user = db.users.find((u: any) => u.id === userId);
    if (user) {
      user.status = 'APPROVED';
      this.saveDb(db);
      this.logActivity('USER_APPROVED', `Membership approved for ${user.name}.`);
    }
  }

  async blockUser(userId: string): Promise<void> {
    const db = this.getDb();
    const user = db.users.find((u: any) => u.id === userId);
    if (user) {
      user.status = 'BLOCKED';
      this.saveDb(db);
      this.logActivity('SECURITY_BLOCK', `CRITICAL: User ${user.name} was blocked from all systems.`);
    }
  }

  async updateUserStatus(userId: string, status: UserStatus): Promise<void> {
    const db = this.getDb();
    const user = db.users.find((u: any) => u.id === userId);
    if (user) {
      user.status = status;
      this.saveDb(db);
      this.logActivity('STATUS_CHANGE', `User ${user.name} status updated to ${status}.`);
    }
  }

  async getLogs(): Promise<ActivityLog[]> {
    return this.getDb().logs || [];
  }

  async getWorkout(userId: string): Promise<Workout | null> {
    await this.networkLatency();
    const db = this.getDb();
    return db.workouts.find((w: any) => w.userId === userId) || null;
  }

  async updateWorkout(workout: Workout): Promise<void> {
    const db = this.getDb();
    const idx = db.workouts.findIndex((w: any) => w.userId === workout.userId);
    if (idx !== -1) db.workouts[idx] = workout;
    else db.workouts.push(workout);
    this.saveDb(db);
  }

  async syncWorkoutProgress(userId: string, progress: ActiveWorkoutProgress): Promise<void> {
    const db = this.getDb();
    const workout = db.workouts.find((w: any) => w.userId === userId);
    if (workout) {
      workout.progress = progress;
      workout.lastUpdated = Date.now();
      this.saveDb(db);
    }
  }

  async resetWorkoutProgress(userId: string): Promise<void> {
    const db = this.getDb();
    const workout = db.workouts.find((w: any) => w.userId === userId);
    if (workout) {
      workout.progress = undefined;
      workout.lastUpdated = Date.now();
      this.saveDb(db);
    }
  }

  async getAccessRequests(): Promise<AccessRequest[]> {
    return this.getDb().accessRequests;
  }

  async requestEntry(userId: string, lat: number, lng: number): Promise<AccessRequest> {
    const db = this.getDb();
    const user = db.users.find((u: any) => u.id === userId);
    const request: AccessRequest = {
      id: Math.random().toString(36).substring(2, 9),
      userId,
      userName: user?.name || 'Unknown',
      timestamp: Date.now(),
      status: 'PENDING',
      location: { lat, lng }
    };
    db.accessRequests.unshift(request);
    this.saveDb(db);
    this.logActivity('ENTRY_REQUEST', `${user?.name} requested facility entry.`);
    return request;
  }

  async resolveEntry(requestId: string, status: 'GRANTED' | 'DENIED'): Promise<void> {
    const db = this.getDb();
    const req = db.accessRequests.find((r: any) => r.id === requestId);
    if (req) {
      req.status = status;
      this.saveDb(db);
      this.logActivity('ENTRY_RESOLVED', `Entry request for ${req.userName} was ${status}.`);
    }
  }

  async getSettings(): Promise<AdminSettings> {
    return this.getDb().settings;
  }

  async updateSettings(settings: Partial<AdminSettings>): Promise<void> {
    const db = this.getDb();
    db.settings = { ...db.settings, ...settings };
    this.saveDb(db);
    this.logActivity('SETTINGS_UPDATE', `System configurations were modified.`);
  }
}

export const api = ApiService.getInstance();

export const store = {
  get adminSettings() { return api.getSettings().then(s => s) as any; },
  get users() { return [] as User[]; }, 
  updateUserStatus: (id: string, s: UserStatus) => api.updateUserStatus(id, s),
  blockUser: (id: string) => api.blockUser(id),
  approveEntry: (id: string) => api.resolveEntry(id, 'GRANTED'),
  denyEntry: (id: string) => api.resolveEntry(id, 'DENIED'),
  requestEntry: (uid: string, lat: number, lng: number) => api.requestEntry(uid, lat, lng),
  updateWorkout: (w: Workout) => api.updateWorkout(w),
  updateGymLocation: (lat: number, lng: number, r: number) => api.updateSettings({ gymLocation: { lat, lng, radius: r } }),
  analyzeLocation: (lat: number, lng: number, ctx: string) => api.analyzeLocation(lat, lng, ctx),
  exportSyncToken: () => api.exportDatabase(),
  importSyncToken: (token: string) => api.importDatabase(token),
};
