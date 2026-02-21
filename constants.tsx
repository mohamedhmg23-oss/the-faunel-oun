
import { Translation, Language, AdminSettings } from './types';

export const THEMES = {
  dark: {
    primary: '#ff5c00', 
    background: '#0a0a0a',
    card: '#141414',
    text: '#ffffff',
    textSecondary: '#a1a1aa',
    success: '#22c55e',
    error: '#ef4444',
    warning: '#f59e0b',
    border: 'rgba(255, 255, 255, 0.05)',
  },
  light: {
    primary: '#ff5c00', 
    background: '#f8f8f8',
    card: '#ffffff',
    text: '#0a0a0a',
    textSecondary: '#52525b',
    success: '#16a34a',
    error: '#dc2626',
    warning: '#d97706',
    border: 'rgba(0, 0, 0, 0.05)',
  }
};

export const COLORS = THEMES.dark; // Legacy export for compatibility if needed, but App uses store

export const TRANSLATIONS: Record<Language, Translation> = {
  en: {
    welcome: 'Welcome to GOODA GYM',
    login: 'Login to access your training',
    gymLocked: 'ACCESS RESTRICTED',
    outsideZone: 'You are currently outside the authorized gym location. Please enter the facility to unlock.',
    workouts: 'Daily Training',
    attendance: 'Attendance',
    notifications: 'Notifications',
    adminPanel: 'Control Center',
    approve: 'Approve',
    reject: 'Reject',
    suspend: 'Suspend',
    reactivate: 'Activate',
    locationSettings: 'Gym Geofence',
    qrCode: 'Check-in',
    noWorkout: 'No plan assigned. Contact your coach.',
    dashboard: 'Analytics',
    users: 'Members',
    settings: 'Security',
    confirmAction: 'Are you sure?',
    cancel: 'Cancel',
    save: 'Save Changes',
    success: 'Task completed successfully',
    error: 'An error occurred',
    complete: 'Finish Session',
    history: 'History',
    paused: 'Your membership is paused. You cannot start workouts.',
    blocked: 'Account blocked. Access denied.',
    logs: 'Activity Log',
  },
  ar: {
    welcome: 'مرحباً بكم في جودة جيم',
    login: 'سجل الدخول للوصول لتمارينك',
    gymLocked: 'الوصول مقيد أمنياً',
    outsideZone: 'أنت حالياً خارج النطاق المعتمد للجيم. يرجى التواجد داخل المنشأة لفتح التطبيق.',
    workouts: 'تمارين اليوم',
    attendance: 'الحضور',
    notifications: 'التنبيهات',
    adminPanel: 'مركز التحكم',
    approve: 'موافقة',
    reject: 'رفض',
    suspend: 'تعليق',
    reactivate: 'تنشيط',
    locationSettings: 'النطاق الجغرافي',
    qrCode: 'مسح الدخول',
    noWorkout: 'لم يتم تعيين جدول لك. تواصل مع المدرب.',
    dashboard: 'الإحصائيات',
    users: 'الأعضاء',
    settings: 'الأمان',
    confirmAction: 'هل أنت متأكد؟',
    cancel: 'إلغاء',
    save: 'حفظ التغييرات',
    success: 'تمت العملية بنجاح',
    error: 'حدث خطأ ما',
    complete: 'إنهاء التمرين',
    history: 'السجل',
    paused: 'عضويتك مجمدة حالياً. لا يمكنك بدء التمارين.',
    blocked: 'الحساب محظور. تم منع الوصول.',
    logs: 'سجل العمليات',
  }
};

export const DEFAULT_ADMIN_SETTINGS: AdminSettings = {
  gymLocation: {
    lat: 25.2048,
    lng: 55.2708,
    radius: 300,
  },
  activeQRCode: 'GODA_2025_SECURE',
  qrExpiry: Date.now() + 3600000,
  languages: ['en', 'ar'],
  appVersion: '3.0.0-GOLD',
  theme: 'dark',
  strictGeofencing: true,
  inactivityTimeoutMinutes: 10,
  blockMediaCapture: false
};
