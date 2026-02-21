
import React from 'react';
import AdminDashboard from './AdminDashboard';
import { Language, User } from '../types';

// Coach shares some functionality with Admin (like editing workouts) 
// but is restricted in settings and global analytics.
const CoachDashboard: React.FC<{ activeTab: string; lang: Language; user: User; onToggleTheme?: () => void }> = ({ activeTab, lang, user, onToggleTheme }) => {
  return (
    <div className="animate-in fade-in duration-500">
      <AdminDashboard activeTab={activeTab === 'dashboard' ? 'users' : activeTab} lang={lang} />
    </div>
  );
};

export default CoachDashboard;
