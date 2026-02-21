
import React, { useState, useEffect, useCallback } from 'react';
import { api, store } from '../store';
import { User, Workout, Language, AccessRequest, Exercise, ActivityLog, AdminSettings } from '../types';
import { getCurrentPosition } from '../utils/location';

const AdminDashboard: React.FC<{ activeTab: string; lang: Language }> = ({ activeTab, lang }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<{ id: string; text: string } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  const [syncToken, setSyncToken] = useState('');
  const [importTokenInput, setImportTokenInput] = useState('');
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const syncGlobalData = useCallback(async () => {
    try {
      const [allUsers, reqs, logEntries, gymSettings] = await Promise.all([
        api.getUsers(),
        api.getAccessRequests(),
        api.getLogs(),
        api.getSettings()
      ]);
      setUsers(allUsers);
      setAccessRequests(reqs);
      setLogs(logEntries);
      setSettings(gymSettings);
    } catch (e) {
      console.error("Global admin sync failed", e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    syncGlobalData();
    const interval = setInterval(syncGlobalData, 8000); 
    return () => clearInterval(interval);
  }, [syncGlobalData, activeTab]);

  const handleApprove = async (userId: string) => {
    try {
      await api.approveUser(userId);
      syncGlobalData();
    } catch (e) {
      console.error("Approval error", e);
    }
  };

  const handleBlock = async (userId: string) => {
    if (!window.confirm('CRITICAL: Are you sure you want to PERMANENTLY block this individual and terminate their active session?')) return;
    try {
      await api.blockUser(userId);
      syncGlobalData();
    } catch (e) {
      console.error("Block error", e);
    }
  };

  const handleStatusChange = async (userId: string, status: any) => {
    try {
      await api.updateUserStatus(userId, status);
      syncGlobalData();
    } catch (e) {
      console.error("Status update error", e);
    }
  };

  const handleResolveAccess = async (id: string, status: 'GRANTED' | 'DENIED') => {
    try {
      await api.resolveEntry(id, status);
      syncGlobalData();
    } catch (e) {
      console.error("Access resolve error", e);
    }
  };

  const updateGlobalSettings = async (newSettings: Partial<AdminSettings>) => {
    try {
      await api.updateSettings(newSettings);
      syncGlobalData();
    } catch (e) {
      console.error("Settings update error", e);
    }
  };

  const handleGenerateSync = () => {
    setIsExporting(true);
    setTimeout(() => {
      const token = store.exportSyncToken();
      setSyncToken(token);
      setIsExporting(false);
      setShowSyncModal(true);
    }, 1200);
  };

  const handleImportSync = () => {
    if (!importTokenInput.trim()) {
      alert(lang === 'ar' ? 'يرجى إدخال الرمز أولاً' : 'Please enter a token first');
      return;
    }
    setIsImporting(true);
    setTimeout(() => {
      try {
        store.importSyncToken(importTokenInput.trim());
        alert(lang === 'ar' ? 'تمت مزامنة البيانات بنجاح!' : 'Global Data Synchronized Successfully!');
        window.location.reload();
      } catch (e: any) {
        alert(e.message);
        setIsImporting(false);
      }
    }, 1500);
  };

  const useCurrentLocation = async () => {
    setIsAnalyzing(true);
    try {
      const pos = await getCurrentPosition();
      await updateGlobalSettings({
        gymLocation: {
          ...settings!.gymLocation,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        }
      });
      syncGlobalData();
    } catch (e) {
      alert("Failed to acquire high-precision GPS signal.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const performAiAnalysis = async (lat: number, lng: number, context: string, id: string) => {
    setIsAnalyzing(true);
    setAiAnalysis(null);
    try {
      const analysis = await store.analyzeLocation(lat, lng, context);
      setAiAnalysis({ id, text: analysis });
    } catch (e) {
      setAiAnalysis({ id, text: "AI Analysis failed to connect to Secure Cloud." });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startEditingWorkout = async (user: User) => {
    try {
      const existing = await api.getWorkout(user.id);
      setEditingWorkout(existing || {
        id: Math.random().toString(36).substring(2, 9),
        userId: user.id,
        name: 'Shared Training Plan',
        exercises: [],
        lastUpdated: Date.now(),
        history: []
      });
    } catch (e) {
      console.error("Workout fetch failed", e);
    }
  };

  const saveWorkoutToCloud = async () => {
    if (!editingWorkout) return;
    try {
      await api.updateWorkout(editingWorkout);
      setEditingWorkout(null);
      syncGlobalData();
    } catch (e) {
      console.error("Cloud workout save failed", e);
    }
  };

  const addExercise = () => {
    if (!editingWorkout) return;
    const newEx: Exercise = {
      id: Math.random().toString(36).substring(2, 9),
      name: '',
      sets: 3,
      reps: '12',
      notes: ''
    };
    setEditingWorkout({
      ...editingWorkout,
      exercises: [...editingWorkout.exercises, newEx]
    });
  };

  const updateExercise = (id: string, fields: Partial<Exercise>) => {
    if (!editingWorkout) return;
    setEditingWorkout({
      ...editingWorkout,
      exercises: editingWorkout.exercises.map(ex => ex.id === id ? { ...ex, ...fields } : ex)
    });
  };

  const removeExercise = (id: string) => {
    if (!editingWorkout) return;
    setEditingWorkout({
      ...editingWorkout,
      exercises: editingWorkout.exercises.filter(ex => ex.id !== id)
    });
  };

  if (isLoading && users.length === 0) return <div className="p-20 text-center opacity-40 uppercase font-black text-xs tracking-[0.3em]">Connecting to Cloud Core...</div>;

  if (editingWorkout) {
    return (
      <div className="p-6 pb-44 space-y-6 text-right text-white page-enter">
        <div className="flex items-center justify-between mb-4">
           <button onClick={saveWorkoutToCloud} className="bg-orange-500 text-black px-8 py-4 rounded-[2rem] font-black uppercase text-[10px] tracking-widest shadow-2xl shadow-orange-500/20 active:scale-95 transition-transform">Save Global Plan</button>
           <button onClick={() => setEditingWorkout(null)} className="text-zinc-500 font-bold uppercase text-[10px] tracking-widest hover:text-white transition-colors">← Back</button>
        </div>
        
        <div className="space-y-3">
           <label className="text-zinc-500 text-[9px] font-black uppercase tracking-widest px-2">Plan Identity</label>
           <input 
             type="text" 
             className="w-full bg-zinc-900 border border-white/5 p-6 rounded-[2.5rem] text-white font-bold text-right outline-none focus:border-orange-500/50 transition-colors shadow-inner"
             value={editingWorkout.name}
             onChange={(e) => setEditingWorkout({...editingWorkout, name: e.target.value})}
             placeholder="e.g. Hypertrophy Beta-1"
           />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-2 px-2">
            <button onClick={addExercise} className="text-orange-500 font-black text-[10px] uppercase tracking-widest">+ Append Exercise</button>
            <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Curriculum</h3>
          </div>
          {editingWorkout.exercises.map((ex) => (
             <div key={ex.id} className="bg-zinc-900/50 border border-white/5 p-8 rounded-[3rem] space-y-5 relative group shadow-2xl">
               <button onClick={() => removeExercise(ex.id)} className="absolute top-6 left-6 text-zinc-800 hover:text-red-500 transition-colors p-2">✕</button>
               <div className="flex flex-col gap-2">
                  <label className="text-zinc-600 text-[8px] font-black uppercase tracking-widest px-1">Exercise Title</label>
                  <input type="text" className="w-full bg-black/40 border border-white/5 p-5 rounded-2xl text-white text-sm font-bold text-right outline-none" value={ex.name} onChange={(e) => updateExercise(ex.id, { name: e.target.value })} />
               </div>
               <div className="grid grid-cols-2 gap-5">
                  <input type="text" placeholder="Reps" className="w-full bg-black/40 border border-white/5 p-5 rounded-2xl text-white text-sm font-bold text-right outline-none" value={ex.reps} onChange={(e) => updateExercise(ex.id, { reps: e.target.value })} />
                  <input type="number" placeholder="Sets" className="w-full bg-black/40 border border-white/5 p-5 rounded-2xl text-white text-sm font-bold text-right outline-none" value={ex.sets} onChange={(e) => updateExercise(ex.id, { sets: parseInt(e.target.value) || 0 })} />
               </div>
             </div>
          ))}
          <button onClick={addExercise} className="w-full py-10 rounded-[3rem] border-2 border-dashed border-white/5 text-zinc-700 font-black uppercase text-[10px] tracking-widest hover:border-orange-500/20 hover:text-orange-500/40 transition-all active:scale-95">+ Append New Record</button>
        </div>
      </div>
    );
  }

  if (activeTab === 'users') {
    return (
      <div className="p-6 space-y-8 page-enter pb-32">
        <div className="space-y-4">
          <h2 className="text-2xl font-black uppercase text-white text-right tracking-tighter">Entry Requests</h2>
          {accessRequests.filter(r => r.status === 'PENDING').map(req => (
            <div key={req.id} className="bg-zinc-900 border border-white/5 p-8 rounded-[3rem] flex flex-col gap-6 shadow-2xl">
               <div className="flex items-center justify-between flex-row-reverse">
                  <div className="text-right">
                    <p className="font-black text-xl text-white">{req.userName}</p>
                    <p className="text-[9px] text-zinc-600 font-black uppercase tracking-widest">{new Date(req.timestamp).toLocaleTimeString()}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleResolveAccess(req.id, 'GRANTED')} className="bg-green-600 text-white px-6 py-3 rounded-2xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-green-600/20">Grant</button>
                    <button onClick={() => handleResolveAccess(req.id, 'DENIED')} className="bg-zinc-800 text-red-500 px-6 py-3 rounded-2xl text-[9px] font-black uppercase tracking-widest">Deny</button>
                  </div>
               </div>

               {/* User Map Location */}
               <div className="w-full h-48 rounded-[2rem] overflow-hidden border border-white/5 shadow-inner bg-black relative">
                  <iframe 
                    width="100%" 
                    height="100%" 
                    frameBorder="0" 
                    scrolling="no" 
                    marginHeight={0} 
                    marginWidth={0} 
                    src={`https://maps.google.com/maps?q=${req.location.lat},${req.location.lng}&z=15&output=embed&t=k`}
                    className="opacity-70 grayscale"
                  ></iframe>
                  <div className="absolute inset-0 border-[10px] border-black/20 pointer-events-none"></div>
                  <div className="absolute top-4 right-4 bg-orange-500/20 backdrop-blur-md px-3 py-1 rounded-full border border-orange-500/40">
                     <span className="text-[7px] font-black text-orange-500 uppercase tracking-widest">Verified Signal</span>
                  </div>
               </div>

               <div className="flex flex-col gap-3">
                  <button 
                    onClick={() => performAiAnalysis(req.location.lat, req.location.lng, `User ${req.userName} entry request`, req.id)}
                    disabled={isAnalyzing}
                    className="w-full py-4 rounded-2xl border border-orange-500/30 text-orange-500 font-black uppercase text-[10px] tracking-widest hover:bg-orange-500/10 transition-all"
                  >
                    {isAnalyzing ? 'Consulting Intelligence...' : 'AI Location Audit'}
                  </button>
                  {aiAnalysis?.id === req.id && (
                    <div className="bg-orange-500/5 border border-orange-500/20 p-5 rounded-2xl text-right animate-in fade-in slide-in-from-top-2">
                      <p className="text-orange-200/80 text-[10px] leading-relaxed font-bold">{aiAnalysis.text}</p>
                    </div>
                  )}
               </div>
            </div>
          ))}
          {accessRequests.filter(r => r.status === 'PENDING').length === 0 && <p className="text-center opacity-20 text-[9px] font-black uppercase tracking-[0.2em] py-4">No active gateway requests</p>}
        </div>

        <div className="space-y-5">
          <h2 className="text-2xl font-black uppercase text-white text-right tracking-tighter">Member Database</h2>
          {users.filter(u => u.role !== 'ADMIN').map(user => (
            <div key={user.id} className="bg-zinc-900 border border-white/5 p-8 rounded-[3rem] flex flex-col gap-8 shadow-2xl relative overflow-hidden group">
              {user.status === 'BLOCKED' && <div className="absolute top-0 right-0 w-full h-1 bg-red-600"></div>}
              <div className="flex items-center justify-between flex-row-reverse">
                <div className="text-right">
                  <p className={`font-black text-2xl tracking-tighter transition-colors ${user.status === 'BLOCKED' ? 'text-red-600 line-through opacity-50' : 'text-white'}`}>{user.name}</p>
                  <p className="text-zinc-600 text-[10px] uppercase font-black tracking-widest">{user.email}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                   <span className={`text-[8px] font-black uppercase px-4 py-1.5 rounded-full ${user.status === 'APPROVED' ? 'bg-green-500/10 text-green-500' : (user.status === 'BLOCKED' ? 'bg-red-500/20 text-red-500' : 'bg-orange-500/10 text-orange-500')}`}>{user.status}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => startEditingWorkout(user)} className="bg-zinc-800 text-zinc-400 text-[9px] font-black py-4 rounded-2xl uppercase tracking-widest hover:bg-zinc-700 hover:text-white transition-all">Manage Curriculum</button>
                <div className="flex gap-2">
                  <button onClick={() => handleStatusChange(user.id, user.status === 'APPROVED' ? 'SUSPENDED' : 'APPROVED')} className="flex-1 bg-zinc-800 text-zinc-500 text-[9px] font-black py-4 rounded-2xl uppercase tracking-widest">
                    {user.status === 'APPROVED' ? 'Suspend' : 'Resume'}
                  </button>
                  <button onClick={() => handleBlock(user.id)} className="flex-1 bg-red-600 text-white text-[9px] font-black py-4 rounded-2xl uppercase tracking-widest shadow-lg shadow-red-600/20">Block</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'settings') {
    if (!settings) return null;
    return (
      <React.Fragment>
        <div className="p-6 space-y-8 page-enter text-right pb-32">
          <h2 className="text-2xl font-black uppercase text-white tracking-tighter">Security Protocols</h2>

          {/* Global Cloud Synchronization Hub */}
          <div className="bg-zinc-900 border border-[#ff5c00]/30 p-8 rounded-[3rem] space-y-6 shadow-[0_0_40px_rgba(255,92,0,0.15)] relative overflow-hidden group">
            <div className="flex items-center justify-between flex-row-reverse border-b border-white/5 pb-4">
               <span className="text-orange-500 text-xl">🌐</span>
               <div className="text-right">
                  <h3 className="font-black text-white uppercase text-sm tracking-tighter">Global Cloud Sync</h3>
                  <p className="text-[10px] font-black text-orange-500/80 uppercase tracking-widest">Multi-Device Integrity Bridge</p>
               </div>
            </div>
            
            <div className="p-5 bg-black/40 rounded-[2.5rem] border border-white/5 space-y-5">
               <div className="flex flex-col gap-3">
                  <label className="text-[9px] font-black text-zinc-500 uppercase tracking-widest px-1">Import External Sync Token</label>
                  <div className="flex gap-2">
                     <input 
                       type="text" 
                       placeholder="Paste encrypted token..."
                       className="flex-1 bg-zinc-800 border border-white/5 p-4 rounded-xl text-white text-[10px] outline-none focus:border-orange-500 transition-all"
                       value={importTokenInput}
                       onChange={(e) => setImportTokenInput(e.target.value)}
                     />
                     <button 
                       onClick={handleImportSync} 
                       disabled={isImporting}
                       className="bg-orange-500 text-black px-6 rounded-xl font-black text-[9px] uppercase active:scale-95 transition-transform"
                     >
                       {isImporting ? '...' : 'Merge'}
                     </button>
                  </div>
               </div>

               <div className="pt-2 border-t border-white/5">
                  <button 
                    onClick={handleGenerateSync} 
                    disabled={isExporting}
                    className="w-full bg-zinc-800 text-zinc-400 py-4 rounded-2xl font-black text-[9px] uppercase tracking-widest border border-white/5 hover:text-white hover:bg-zinc-700 transition-all"
                  >
                    {isExporting ? 'Generating Local Image...' : 'Export Local Sync Token'}
                  </button>
               </div>
            </div>
          </div>

          {/* Security Oversight - Hassan Al-Kharita */}
          <div className="bg-zinc-900 border border-white/5 p-8 rounded-[3rem] space-y-6 shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/5 blur-[50px] pointer-events-none group-hover:bg-orange-500/10 transition-colors"></div>
            <div className="flex items-center justify-between flex-row-reverse border-b border-white/5 pb-4">
               <div className="w-12 h-12 rounded-full bg-orange-500/10 border border-orange-500/20 flex items-center justify-center relative">
                  <div className="absolute inset-0 rounded-full border border-orange-500 animate-ping opacity-20"></div>
                  <span className="text-orange-500 text-xl font-black">H</span>
               </div>
               <div className="text-right">
                  <h3 className="font-black text-white uppercase text-sm tracking-tighter">Chief Security Oversight</h3>
                  <div className="flex items-center justify-end gap-1.5">
                     <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                     <p className="text-[10px] font-black text-orange-500/80 uppercase tracking-widest">Protocol Active</p>
                  </div>
               </div>
            </div>
            
            <div className="bg-black/20 p-6 rounded-[2.5rem] border border-white/5 flex flex-col items-center text-center gap-3 relative">
               <div className="relative">
                  <div className="absolute -inset-2 rounded-full bg-orange-500/10 blur-xl animate-pulse"></div>
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-zinc-800 to-black border-2 border-orange-500/40 flex items-center justify-center text-4xl shadow-2xl overflow-hidden relative group-hover:border-orange-500 transition-colors">
                     👤
                  </div>
                  <div className="absolute -bottom-1 -right-1 bg-green-600 w-6 h-6 rounded-full border-4 border-zinc-900 flex items-center justify-center">
                     <span className="text-white text-[8px] font-black">✓</span>
                  </div>
               </div>
               <div>
                  <h4 className="text-2xl font-black text-white italic tracking-tighter mb-1">Hassan Al-Kharita</h4>
                  <p className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.4em] mb-3">Architect of Global Integrity</p>
                  <div className="bg-orange-500/10 border border-orange-500/20 px-4 py-1 rounded-full">
                     <span className="text-[8px] font-black text-orange-500 uppercase">Trusted Security Verified</span>
                  </div>
               </div>
            </div>
            
            <div className="p-4 bg-zinc-800/30 rounded-2xl border border-white/5">
               <p className="text-zinc-500 text-[10px] font-bold text-center leading-relaxed italic">"Synchronized database state ensures zero lag in security policy enforcement across all devices."</p>
            </div>
          </div>
          
          {/* Geofence Configuration with Interactive Tactical Map */}
          <div className="bg-zinc-900 border border-white/5 p-8 rounded-[3rem] space-y-6 shadow-2xl">
            <div className="flex items-center justify-between flex-row-reverse border-b border-white/5 pb-4">
               <span className="text-orange-500 text-xl animate-pulse">🛰️</span>
               <h3 className="font-black text-white uppercase text-sm">Geospatial Intelligence</h3>
            </div>

            <div className="w-full h-72 rounded-[2.5rem] overflow-hidden border border-[#ff5c00]/20 bg-black shadow-inner relative">
               <iframe 
                 width="100%" 
                 height="100%" 
                 frameBorder="0" 
                 scrolling="no" 
                 marginHeight={0} 
                 marginWidth={0} 
                 src={`https://maps.google.com/maps?q=${settings.gymLocation.lat},${settings.gymLocation.lng}&z=17&output=embed&t=k`}
                 className="opacity-60 contrast-125 saturate-50"
               ></iframe>
               <div className="absolute inset-0 pointer-events-none border-[1.5rem] border-black/40"></div>
               {/* Tactical Overlays */}
               <div className="absolute top-6 left-6 flex flex-col gap-2">
                  <div className="bg-orange-500 text-black text-[7px] font-black px-3 py-1 rounded-sm uppercase tracking-widest">Secure Perimeter</div>
                  <div className="bg-black/80 backdrop-blur-md text-white text-[8px] px-2 py-1 rounded-sm border border-white/10 tabular-nums">
                     LAT: {settings.gymLocation.lat.toFixed(6)}
                  </div>
                  <div className="bg-black/80 backdrop-blur-md text-white text-[8px] px-2 py-1 rounded-sm border border-white/10 tabular-nums">
                     LNG: {settings.gymLocation.lng.toFixed(6)}
                  </div>
               </div>
               <div className="absolute bottom-6 right-6">
                  <div className="w-16 h-16 border border-orange-500/40 rounded-full flex items-center justify-center">
                     <div className="w-10 h-10 border border-orange-500/20 rounded-full animate-ping"></div>
                  </div>
               </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <button 
                onClick={useCurrentLocation}
                disabled={isAnalyzing}
                className="w-full py-5 rounded-[2rem] bg-orange-500 text-black font-black uppercase text-[10px] tracking-widest shadow-xl shadow-orange-500/20 active:scale-95 transition-all flex items-center justify-center gap-3"
              >
                <span className="text-base">📍</span>
                {isAnalyzing ? 'Acquiring Signal...' : 'Set Perimeter to My Location'}
              </button>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-zinc-600 text-[8px] font-black uppercase px-1">Latitude</label>
                  <input type="number" step="any" className="bg-black/40 border border-white/5 p-5 rounded-2xl text-white font-bold text-right outline-none focus:border-orange-500 transition-colors" value={settings.gymLocation.lat} onChange={(e) => updateGlobalSettings({ gymLocation: { ...settings.gymLocation, lat: parseFloat(e.target.value) || 0 } })} />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-zinc-600 text-[8px] font-black uppercase px-1">Longitude</label>
                  <input type="number" step="any" className="bg-black/40 border border-white/5 p-5 rounded-2xl text-white font-bold text-right outline-none focus:border-orange-500 transition-colors" value={settings.gymLocation.lng} onChange={(e) => updateGlobalSettings({ gymLocation: { ...settings.gymLocation, lng: parseFloat(e.target.value) || 0 } })} />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center px-1">
                   <span className="text-zinc-500 text-[8px] font-black uppercase">{settings.gymLocation.radius}m Radius</span>
                   <label className="text-zinc-600 text-[8px] font-black uppercase">Security Radius</label>
                </div>
                <input 
                  type="range" 
                  min="50" 
                  max="1000" 
                  step="10"
                  className="w-full accent-orange-500"
                  value={settings.gymLocation.radius} 
                  onChange={(e) => updateGlobalSettings({ gymLocation: { ...settings.gymLocation, radius: parseInt(e.target.value) || 0 } })} 
                />
              </div>
            </div>

            <button 
              onClick={() => performAiAnalysis(settings.gymLocation.lat, settings.gymLocation.lng, "Facility Geographic Boundary", "gym_main")}
              disabled={isAnalyzing}
              className="w-full py-5 rounded-2xl bg-zinc-800 text-zinc-400 font-black uppercase text-[10px] tracking-widest hover:text-orange-500 border border-white/5 transition-colors"
            >
              {isAnalyzing ? 'Scanning Global Matrix...' : 'AI Security Perimeter Audit'}
            </button>
            
            {aiAnalysis?.id === 'gym_main' && (
              <div className="bg-orange-500/5 border border-orange-500/20 p-6 rounded-[2rem] text-right page-enter">
                <h4 className="text-[9px] font-black text-orange-500 uppercase mb-2">Audit Intelligence Result</h4>
                <p className="text-zinc-400 text-[10px] leading-relaxed italic">{aiAnalysis.text}</p>
              </div>
            )}
          </div>
        </div>
        
        {showSyncModal && (
          <div className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-2xl flex items-center justify-center p-6 page-enter">
             <div className="w-full max-w-lg bg-zinc-900 border border-orange-500/30 rounded-[3rem] p-10 text-center shadow-2xl">
                <div className="w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-orange-500/20">
                  <span className="text-2xl animate-pulse">📡</span>
                </div>
                <h3 className="text-xl font-black text-white uppercase mb-4 tracking-tighter">Global Sync Token</h3>
                <p className="text-[10px] text-zinc-500 uppercase font-black tracking-widest mb-6 leading-relaxed px-4">
                  Copy this encrypted token and paste it on another device to replicate the current system state.
                </p>
                <textarea 
                  readOnly
                  className="w-full bg-black/40 border border-white/5 p-5 rounded-2xl text-orange-200/40 font-mono text-[10px] break-all h-32 mb-6 outline-none scrollbar-hide"
                  value={syncToken}
                />
                <div className="flex flex-col gap-3">
                   <button 
                    onClick={() => { navigator.clipboard.writeText(syncToken); alert('Token copied to clipboard.'); }} 
                    className="w-full bg-orange-500 text-black py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest active:scale-95 transition-transform"
                   >
                     Copy Encrypted Token
                   </button>
                   <button onClick={() => setShowSyncModal(false)} className="w-full bg-zinc-800 text-zinc-500 py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest">Close Sync Hub</button>
                </div>
             </div>
          </div>
        )}
      </React.Fragment>
    );
  }

  if (activeTab === 'dashboard') {
    return (
      <div className="p-6 space-y-8 page-enter text-right pb-32">
        <h2 className="text-2xl font-black uppercase text-white tracking-tighter">Facility Intelligence</h2>
        <div className="grid grid-cols-2 gap-4">
           <div className="bg-zinc-900 p-8 rounded-[2.5rem] border border-white/5 shadow-2xl group overflow-hidden relative">
              <div className="absolute top-0 right-0 w-16 h-16 bg-orange-500/5 rotate-45 translate-x-8 -translate-y-8"></div>
              <p className="text-zinc-600 text-[8px] font-black uppercase tracking-[0.2em] mb-2 group-hover:text-orange-500 transition-colors">Active Nodes</p>
              <p className="text-4xl font-black text-white">{users.length}</p>
           </div>
           <div className="bg-zinc-900 p-8 rounded-[2.5rem] border border-white/5 shadow-2xl group overflow-hidden relative">
              <div className="absolute top-0 right-0 w-16 h-16 bg-red-600/5 rotate-45 translate-x-8 -translate-y-8"></div>
              <p className="text-zinc-600 text-[8px] font-black uppercase tracking-[0.2em] mb-2 group-hover:text-red-500 transition-colors">Quarantined Units</p>
              <p className="text-4xl font-black text-red-600">{users.filter(u => u.status === 'BLOCKED').length}</p>
           </div>
           <div className="bg-zinc-900 p-8 rounded-[2.5rem] border border-white/5 shadow-2xl col-span-2 group">
              <p className="text-zinc-600 text-[8px] font-black uppercase tracking-[0.2em] mb-2">Total Facility Ingress Requests</p>
              <p className="text-4xl font-black text-orange-500">{accessRequests.length}</p>
           </div>
        </div>
      </div>
    );
  }

  return null;
};

export default AdminDashboard;
