
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User, Language, UserStatus, Workout, Notification, ThemeMode, AccessRequest, AdminSettings } from './types';
import { api, store } from './store';
import { watchLocation, calculateDistance, getCurrentPosition } from './utils/location';
import Layout from './components/Layout';
import { THEMES, TRANSLATIONS } from './constants';
import AdminDashboard from './components/AdminDashboard';
import MemberDashboard from './components/MemberDashboard';
import CoachDashboard from './components/CoachDashboard';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [lang, setLang] = useState<Language>('ar'); 
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [isLocked, setIsLocked] = useState(false);
  const [isSplash, setIsSplash] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('workouts');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginError, setLoginError] = useState('');
  
  const [currentDist, setCurrentDist] = useState<number | null>(null);
  const [locationPermission, setLocationPermission] = useState<'PROMPT' | 'GRANTED' | 'DENIED' | 'CHECKING'>('CHECKING');
  const [entryStatus, setEntryStatus] = useState<'NONE' | 'REQUESTED' | 'GRANTED' | 'DENIED'>('NONE');

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [toast, setToast] = useState<{ msg: string; type: 'SUCCESS' | 'ERROR' } | null>(null);
  
  const [isWindowFocused, setIsWindowFocused] = useState(true);
  const [settings, setSettings] = useState<AdminSettings | null>(null);

  const showToast = (msg: string, type: 'SUCCESS' | 'ERROR') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const performLogout = useCallback((reason?: string) => {
    api.logout();
    setCurrentUser(null);
    setIsLocked(false);
    setShowLogoutConfirm(false);
    setEntryStatus('NONE');
    if (reason) showToast(reason, 'ERROR');
  }, [lang]);

  // Window Focus Monitoring for Privacy Shield
  useEffect(() => {
    const onFocus = () => setIsWindowFocused(true);
    const onBlur = () => setIsWindowFocused(false);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // GLOBAL STATUS SYNC
  useEffect(() => {
    if (!currentUser) return;
    
    const checkStatus = async () => {
      const freshUser = await api.me();
      const freshSettings = await api.getSettings();
      setSettings(freshSettings);

      if (!freshUser) {
        performLogout(lang === 'ar' ? 'تم إنهاء الجلسة أو حظرك' : 'Session terminated or account blocked.');
        return;
      }
      if (freshUser.status === 'APPROVED' && currentUser.status === 'PENDING') {
        setCurrentUser(freshUser);
        showToast(lang === 'ar' ? 'تمت الموافقة على عضويتك!' : 'Membership approved!', 'SUCCESS');
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 5000);
    window.addEventListener('cloud_sync', checkStatus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('cloud_sync', checkStatus);
    };
  }, [currentUser, lang, performLogout]);

  // APP START: Verify session
  useEffect(() => {
    const bootstrap = async () => {
      try {
        const user = await api.me();
        const initialSettings = await api.getSettings();
        setSettings(initialSettings);
        setTheme(initialSettings.theme || 'dark');
        
        if (user) {
          setCurrentUser(user);
          setActiveTab(user.role === 'ADMIN' ? 'dashboard' : (user.role === 'COACH' ? 'users' : 'workouts'));
        }
      } catch (e) {
        console.warn("Session verification failed", e);
      } finally {
        setTimeout(() => setIsSplash(false), 1200);
      }
    };
    bootstrap();
  }, []);

  useEffect(() => {
    const checkPermission = async () => {
      if (!navigator.permissions || !navigator.permissions.query) {
        setLocationPermission('PROMPT');
        return;
      }
      try {
        const result = await navigator.permissions.query({ name: 'geolocation' });
        const updateStatus = () => {
          if (result.state === 'granted') setLocationPermission('GRANTED');
          else if (result.state === 'denied') setLocationPermission('DENIED');
          else setLocationPermission('PROMPT');
        };
        updateStatus();
        result.onchange = updateStatus;
      } catch (e) {
        setLocationPermission('PROMPT');
      }
    };
    checkPermission();
  }, []);

  const requestLocation = async () => {
    setIsLoading(true);
    try {
      await getCurrentPosition();
      setLocationPermission('GRANTED');
    } catch (err) {
      setLocationPermission('DENIED');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (theme === 'light') document.body.classList.add('light-mode');
    else document.body.classList.remove('light-mode');
  }, [theme]);

  // POLL FOR GLOBAL ENTRY UPDATES
  useEffect(() => {
    if (!currentUser || currentUser.role === 'ADMIN' || entryStatus !== 'REQUESTED') return;

    const interval = setInterval(async () => {
      try {
        const requests = await api.getAccessRequests();
        const myRequest = requests.find(r => r.userId === currentUser.id);
        if (myRequest && myRequest.status === 'GRANTED') {
          setEntryStatus('GRANTED');
          showToast(lang === 'ar' ? 'تم السماح بالدخول' : 'Access granted', 'SUCCESS');
        }
      } catch (e) {}
    }, 4000);

    return () => clearInterval(interval);
  }, [currentUser, entryStatus, lang]);

  const handleRequestEntry = async () => {
    if (!currentUser) return;
    setIsLoading(true);
    try {
      const pos = await getCurrentPosition();
      await api.requestEntry(currentUser.id, pos.coords.latitude, pos.coords.longitude);
      setEntryStatus('REQUESTED');
      showToast(lang === 'ar' ? 'تم إرسال طلب الدخول' : 'Entry request sent', 'SUCCESS');
    } catch (err: any) {
      showToast(err.message, 'ERROR');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser || currentUser.role === 'ADMIN' || locationPermission !== 'GRANTED' || !settings) {
      setIsLocked(false);
      return;
    }
    
    let watchId = -1;
    const initGeofence = async () => {
      watchId = watchLocation(
        (pos) => {
          const dist = calculateDistance(
            pos.coords.latitude, pos.coords.longitude,
            settings.gymLocation.lat, settings.gymLocation.lng
          );
          setCurrentDist(Math.round(dist));
          setIsLocked(dist > settings.gymLocation.radius);
        },
        () => setIsLocked(true)
      );
    };
    initGeofence();
    return () => { if (watchId !== -1) navigator.geolocation.clearWatch(watchId); };
  }, [currentUser, locationPermission, settings]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setLoginError('');
    try {
      const { user } = await api.login(loginEmail);
      setCurrentUser(user);
      setActiveTab(user.role === 'ADMIN' ? 'dashboard' : (user.role === 'COACH' ? 'users' : 'workouts'));
      showToast(lang === 'ar' ? 'تم تسجيل الدخول' : 'Logged in', 'SUCCESS');
    } catch (err: any) {
      setLoginError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await api.register(regName, regEmail);
      setIsRegistering(false);
      setLoginEmail(regEmail);
      showToast(lang === 'ar' ? 'تم تسجيل الطلب' : 'Registered successfully', 'SUCCESS');
    } catch (err: any) {
      setLoginError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isSplash) return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-black">
      <div className="w-28 h-28 bg-orange-500 rounded-[2.5rem] flex items-center justify-center mb-8 animate-pulse shadow-lg">
        <span className="text-5xl font-black italic text-black">G</span>
      </div>
      <h1 className="text-4xl font-black italic uppercase text-white mb-2 tracking-tighter">GOODA GYM</h1>
      <div className="h-1 w-24 bg-orange-500 rounded-full"></div>
    </div>
  );

  if (locationPermission !== 'GRANTED') {
    return (
      <div className={`h-screen w-screen flex flex-col items-center justify-center p-8 bg-black text-center ${lang === 'ar' ? 'rtl' : ''}`}>
        <div className="w-20 h-20 bg-zinc-900 border border-white/5 rounded-full flex items-center justify-center mb-6">
           <span className="text-3xl">📍</span>
        </div>
        <h2 className="text-2xl font-black text-white uppercase italic mb-2">{lang === 'ar' ? 'مطلوب تفعيل الموقع' : 'GPS Authentication Needed'}</h2>
        <p className="text-zinc-500 text-xs mb-8 uppercase font-black tracking-widest">{lang === 'ar' ? 'نحن نستخدم الموقع الجغرافي لضمان أمان المنشأة' : 'Geographic verification is mandatory for security'}</p>
        <button onClick={requestLocation} disabled={isLoading} className="w-full max-sm bg-orange-500 text-black py-6 rounded-3xl font-black shadow-2xl shadow-orange-500/20 active:scale-95 transition-transform uppercase">{isLoading ? '...' : 'ENABLE GPS ACCESS'}</button>
      </div>
    );
  }

  if (!currentUser) return (
    <div className={`min-h-screen flex flex-col items-center justify-center p-8 bg-black ${lang === 'ar' ? 'rtl' : ''}`}>
      <h1 className="text-6xl font-black italic tracking-tighter text-orange-500 mb-12 uppercase">GOODA GYM</h1>
      {isRegistering ? (
        <form onSubmit={handleRegister} className="w-full max-w-sm space-y-4">
          <input type="text" placeholder="Full Name" className="w-full bg-zinc-900 border border-white/5 rounded-3xl px-8 py-6 text-white font-bold outline-none focus:border-orange-500" value={regName} onChange={(e) => setRegName(e.target.value)} required />
          <input type="email" placeholder="Email" className="w-full bg-zinc-900 border border-white/5 rounded-3xl px-8 py-6 text-white font-bold outline-none focus:border-orange-500" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required />
          <button type="submit" disabled={isLoading} className="w-full bg-orange-500 text-black font-black py-6 rounded-3xl">{isLoading ? '...' : 'CREATE ACCOUNT'}</button>
          <button type="button" onClick={() => setIsRegistering(false)} className="w-full text-zinc-500 text-[10px] font-black uppercase">BACK TO LOGIN</button>
        </form>
      ) : (
        <form onSubmit={handleLogin} className="w-full max-w-sm space-y-5">
          <input type="email" placeholder="Email Address" className="w-full bg-zinc-900 border border-white/5 rounded-3xl px-8 py-6 text-white font-bold outline-none focus:border-orange-500" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required />
          <button type="submit" disabled={isLoading} className="w-full bg-orange-500 text-black font-black py-6 rounded-3xl">{isLoading ? '...' : TRANSLATIONS[lang].login}</button>
          <button type="button" onClick={() => setIsRegistering(true)} className="w-full text-orange-500 text-[11px] font-black uppercase tracking-widest">JOIN THE CLOUD NETWORK</button>
          {loginError && <p className="text-red-500 text-center text-[10px] font-black bg-red-500/10 py-5 px-6 rounded-3xl border border-red-500/20">{loginError}</p>}
        </form>
      )}
    </div>
  );

  if (isLocked) return (
    <div className={`h-screen w-screen flex flex-col items-center justify-center p-10 text-center bg-black ${lang === 'ar' ? 'rtl' : ''}`}>
      <div className="w-32 h-32 relative mb-10">
        <div className="absolute inset-0 rounded-full border-2 border-red-500/20 animate-ping"></div>
        <div className="absolute inset-4 rounded-full border-2 border-red-500/40 animate-ping" style={{animationDelay: '0.5s'}}></div>
        <div className="relative w-full h-full bg-red-600 rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(220,38,38,0.5)]">
           <span className="text-4xl text-white">🔒</span>
        </div>
      </div>
      <h1 className="text-3xl font-black text-white uppercase mb-2">{lang === 'ar' ? 'خارج النطاق الجغرافي' : 'OUTSIDE SECURE ZONE'}</h1>
      <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.3em] mb-12">
        {lang === 'ar' ? `المسافة الحالية: ${currentDist} متر` : `Current Distance: ${currentDist}m`}
      </p>
      <div className="space-y-4 w-full max-w-xs">
        <button onClick={() => window.location.reload()} className="w-full bg-white text-black py-5 rounded-[2rem] font-black text-[10px] uppercase tracking-widest shadow-2xl transition-transform active:scale-95">{lang === 'ar' ? 'إعادة المزامنة' : 'RE-SYNC LOCATION'}</button>
        <button onClick={() => performLogout()} className="w-full bg-zinc-900 border border-white/5 text-zinc-500 py-4 rounded-[2rem] font-black text-[10px] uppercase">{lang === 'ar' ? 'تسجيل الخروج' : 'LOGOUT'}</button>
      </div>
    </div>
  );

  if (currentUser.role === 'MEMBER' && (currentUser.status === 'PENDING' || entryStatus !== 'GRANTED')) {
    return (
      <div className={`h-screen w-screen flex flex-col items-center justify-center p-8 bg-black text-center ${lang === 'ar' ? 'rtl' : ''}`}>
         <div className="w-20 h-20 bg-zinc-900 rounded-3xl flex items-center justify-center mb-8 border border-white/5">
            <span className="text-3xl animate-pulse">🔑</span>
         </div>
         <h2 className="text-2xl font-black text-white uppercase italic mb-8">
            {currentUser.status === 'PENDING' ? (lang === 'ar' ? 'بانتظار موافقة الإدارة' : 'Awaiting Global Approval') : 
             (entryStatus === 'REQUESTED' ? (lang === 'ar' ? 'جاري التحقق من الهوية...' : 'Security Scan in Progress...') : (lang === 'ar' ? 'مطلوب إذن دخول فوري' : 'Access Token Required'))}
         </h2>
         {currentUser.status === 'APPROVED' && entryStatus === 'NONE' && (
           <button onClick={handleRequestEntry} disabled={isLoading} className="w-full max-w-xs bg-orange-500 text-black py-6 rounded-[2rem] font-black uppercase shadow-2xl shadow-orange-500/20 active:scale-95 transition-transform">Request Facility Entry</button>
         )}
         <button onClick={() => performLogout()} className="mt-12 text-zinc-700 font-black text-[10px] uppercase tracking-widest">Logout & Disconnect</button>
      </div>
    );
  }

  // Privacy Shield Component
  const PrivacyShield = () => (
    <div className="fixed inset-0 z-[9999] bg-black flex flex-col items-center justify-center text-center p-10 animate-in fade-in duration-300">
      <div className="w-24 h-24 bg-zinc-900 border border-white/10 rounded-[2rem] flex items-center justify-center mb-6 shadow-2xl">
        <span className="text-4xl">🛡️</span>
      </div>
      <h2 className="text-xl font-black text-white uppercase mb-2 tracking-tighter">Privacy Protection</h2>
      <p className="text-zinc-600 text-[10px] font-black uppercase tracking-widest max-w-xs leading-relaxed">System content hidden to prevent unauthorized capture. Return focus to resume.</p>
    </div>
  );

  // Security Watermark Component
  const SecurityWatermark = () => (
    <div className="fixed inset-0 pointer-events-none z-[9998] opacity-[0.03] select-none overflow-hidden flex flex-wrap gap-20 p-20">
      {Array.from({ length: 40 }).map((_, i) => (
        <span key={i} className="text-white font-black uppercase text-sm rotate-12 whitespace-nowrap">
          {currentUser?.email} — GOODA_GYM_SECURE
        </span>
      ))}
    </div>
  );

  return (
    <Layout lang={lang} onLogout={() => setShowLogoutConfirm(true)} onToggleLang={() => setLang(l => l === 'ar' ? 'en' : 'ar')} role={currentUser.role} activeTab={activeTab} onTabChange={setActiveTab}>
      {/* Privacy Layer Integration */}
      {settings?.blockMediaCapture && !isWindowFocused && <PrivacyShield />}
      {settings?.blockMediaCapture && <SecurityWatermark />}
      
      {currentUser.role === 'ADMIN' && <AdminDashboard activeTab={activeTab} lang={lang} />}
      {currentUser.role === 'COACH' && <CoachDashboard activeTab={activeTab} lang={lang} user={currentUser} />}
      {currentUser.role === 'MEMBER' && <MemberDashboard activeTab={activeTab} lang={lang} user={currentUser} />}
      
      {toast && <div className={`fixed top-24 left-1/2 -translate-x-1/2 z-[300] px-8 py-4 rounded-[2rem] shadow-2xl ${toast.type === 'SUCCESS' ? 'bg-green-600' : 'bg-red-600'} transition-all page-enter`}><p className="text-[10px] font-black uppercase text-white tracking-widest">{toast.msg}</p></div>}

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-2xl flex items-center justify-center p-6 page-enter">
           <div className="w-full max-w-sm bg-zinc-900 border border-white/10 rounded-[3rem] p-10 text-center shadow-[0_50px_100px_rgba(0,0,0,1)]">
              <div className="w-16 h-16 bg-red-600/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <span className="text-2xl">🚪</span>
              </div>
              <h3 className="text-xl font-black text-white uppercase mb-6 tracking-tighter">Terminate Session?</h3>
              <div className="flex flex-col gap-3">
                 <button onClick={() => performLogout()} className="w-full bg-red-600 text-white py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest active:scale-95 transition-transform">Sign Out</button>
                 <button onClick={() => setShowLogoutConfirm(false)} className="w-full bg-zinc-800 text-zinc-500 py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest active:scale-95 transition-transform">Cancel</button>
              </div>
           </div>
        </div>
      )}
    </Layout>
  );
};

export default App;
