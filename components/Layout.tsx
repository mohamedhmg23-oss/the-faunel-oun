
import React from 'react';
import { THEMES } from '../constants';
import { Language, UserRole, ThemeMode } from '../types';
import { store } from '../store';

interface LayoutProps {
  children: React.ReactNode;
  lang: Language;
  onLogout: () => void;
  onToggleLang: () => void;
  showNav?: boolean;
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  role: UserRole;
}

const Layout: React.FC<LayoutProps> = ({ 
  children, 
  lang, 
  onLogout, 
  onToggleLang,
  showNav = true, 
  activeTab, 
  onTabChange,
  role
}) => {
  const isRtl = lang === 'ar';
  const theme = store.adminSettings.theme || 'dark';
  const colors = THEMES[theme];

  return (
    <div 
      className={`min-h-screen flex flex-col ${isRtl ? 'rtl' : ''}`} 
      style={{ backgroundColor: colors.background, color: colors.text, fontFamily: isRtl ? 'IBM Plex Sans Arabic' : 'Inter' }}
    >
      <header className="sticky top-0 z-[110] px-6 py-4 flex items-center justify-between bg-black/80 backdrop-blur-md border-b border-white/5 shadow-lg">
        <div className="flex items-center gap-2 flex-row-reverse group cursor-default">
          <div className="w-8 h-8 rounded-lg bg-[#ff5c00] flex items-center justify-center font-bold italic text-black shadow-lg shadow-orange-900/40 group-hover:scale-110 transition-transform">G</div>
          <span className="text-xl font-black tracking-tighter uppercase italic bg-gradient-to-r from-white to-zinc-500 bg-clip-text text-transparent">GOODA GYM</span>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={onToggleLang}
            className={`w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 text-[10px] font-black uppercase transition-all active:scale-90 ${theme === 'light' ? 'bg-zinc-200 border-zinc-300' : ''}`}
          >
            {lang === 'en' ? 'AR' : 'EN'}
          </button>
          <button 
            onClick={onLogout}
            className="h-10 px-4 rounded-xl border border-red-500/30 text-red-500 text-[10px] font-black uppercase tracking-widest hover:bg-red-500/10 transition-all active:scale-95 z-[120] relative"
          >
            {lang === 'en' ? 'LOGOUT' : 'خروج'}
          </button>
        </div>
      </header>

      <main className="flex-1 pb-32 pt-2">
        {children}
      </main>

      {showNav && (
        <nav className="fixed bottom-6 left-6 right-6 z-50 bg-zinc-900/90 backdrop-blur-2xl border border-white/10 px-6 py-3 flex justify-around items-center rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.8)] animate-in slide-in-from-bottom-10 duration-500">
          {role === 'ADMIN' ? (
            <>
              <NavButton active={activeTab === 'dashboard'} onClick={() => onTabChange?.('dashboard')} icon="📊" label={lang === 'en' ? 'Stats' : 'إحصائيات'} />
              <NavButton active={activeTab === 'users'} onClick={() => onTabChange?.('users')} icon="👥" label={lang === 'en' ? 'Users' : 'أعضاء'} />
              <NavButton active={activeTab === 'logs'} onClick={() => onTabChange?.('logs')} icon="📜" label={lang === 'en' ? 'Logs' : 'السجلات'} />
              <NavButton active={activeTab === 'settings'} onClick={() => onTabChange?.('settings')} icon="🛡️" label={lang === 'en' ? 'Security' : 'أمان'} />
            </>
          ) : role === 'COACH' ? (
            <>
              <NavButton active={activeTab === 'users'} onClick={() => onTabChange?.('users')} icon="👥" label={lang === 'en' ? 'Roster' : 'المشتركين'} />
              <NavButton active={activeTab === 'dashboard'} onClick={() => onTabChange?.('dashboard')} icon="📈" label={lang === 'en' ? 'Analytics' : 'تحليلات'} />
            </>
          ) : (
            <>
              <NavButton active={activeTab === 'workouts'} onClick={() => onTabChange?.('workouts')} icon="🏋️" label={lang === 'en' ? 'Plan' : 'تماريني'} />
              <NavButton active={activeTab === 'scan'} onClick={() => onTabChange?.('scan')} icon="📸" label={lang === 'en' ? 'Check-in' : 'دخول'} />
              <NavButton active={activeTab === 'notifications'} onClick={() => onTabChange?.('notifications')} icon="🔔" label={lang === 'en' ? 'Inbox' : 'تنبيهات'} />
            </>
          )}
        </nav>
      )}
    </div>
  );
};

const NavButton = ({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: string; label: string }) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center gap-1 transition-all flex-1 py-1 rounded-2xl active:scale-95 ${active ? 'text-[#ff5c00]' : 'text-zinc-600 hover:text-zinc-400'}`}
  >
    <div className={`text-2xl transition-all duration-300 ${active ? 'scale-125 -translate-y-1' : 'opacity-60'}`}>{icon}</div>
    <span className={`text-[9px] font-black uppercase tracking-tighter transition-all ${active ? 'opacity-100 scale-105' : 'opacity-40'}`}>{label}</span>
    {active && <div className="w-1 h-1 bg-orange-500 rounded-full mt-0.5 animate-pulse"></div>}
  </button>
);

export default Layout;
