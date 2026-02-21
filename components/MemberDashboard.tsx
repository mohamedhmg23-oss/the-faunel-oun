
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User, Workout, Language, ActiveWorkoutProgress } from '../types';
import { api } from '../store';

const MemberDashboard: React.FC<{ activeTab: string; lang: Language; user: User }> = ({ activeTab, lang, user }) => {
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [sessionActive, setSessionActive] = useState(false);
  const [completed, setCompleted] = useState<string[]>([]);
  const [exerciseDurations, setExerciseDurations] = useState<Record<string, number>>({});
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null);

  const [restSeconds, setRestSeconds] = useState(60);
  const [restActive, setRestActive] = useState(false);
  const [initialRest, setInitialRest] = useState(60);

  const isSyncing = useRef(false);

  const fetchGlobalWorkout = useCallback(async (isInitial = false) => {
    if (isInitial) setIsLoading(true);
    try {
      const w = await api.getWorkout(user.id);
      setWorkout(w);
      if (w?.progress) {
        if (!isSyncing.current) {
          setSessionSeconds(w.progress.sessionSeconds);
          setCompleted(w.progress.completedExerciseIds);
          setExerciseDurations(w.progress.exerciseDurations);
          setActiveExerciseId(w.progress.activeExerciseId);
          if (w.progress.activeExerciseId) setSessionActive(true);
        }
      }
    } catch (e) {
      console.error("Cloud sync failed", e);
    } finally {
      if (isInitial) setIsLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    if (activeTab === 'workouts') fetchGlobalWorkout(true);
    const interval = setInterval(() => {
      if (activeTab === 'workouts') fetchGlobalWorkout();
    }, 5000);
    window.addEventListener('cloud_sync', () => fetchGlobalWorkout());
    return () => {
      clearInterval(interval);
      window.removeEventListener('cloud_sync', () => fetchGlobalWorkout());
    };
  }, [activeTab, fetchGlobalWorkout]);

  const syncToCloud = useCallback(async () => {
    if (!workout) return;
    isSyncing.current = true;
    try {
      const progress: ActiveWorkoutProgress = {
        sessionSeconds,
        completedExerciseIds: completed,
        exerciseDurations,
        activeExerciseId,
        lastUpdated: Date.now()
      };
      await api.syncWorkoutProgress(user.id, progress);
    } catch (e) {
      console.error("Push to cloud failed", e);
    } finally {
      isSyncing.current = false;
    }
  }, [workout, sessionSeconds, completed, exerciseDurations, activeExerciseId, user.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (sessionActive || completed.length > 0) syncToCloud();
    }, 1000);
    return () => clearTimeout(timer);
  }, [sessionSeconds, completed, activeExerciseId, syncToCloud, sessionActive]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let interval: number | null = null;
    if (sessionActive) {
      interval = window.setInterval(() => {
        setSessionSeconds(s => s + 1);
        if (activeExerciseId) {
          setExerciseDurations(prev => ({
            ...prev,
            [activeExerciseId]: (prev[activeExerciseId] || 0) + 1
          }));
        }
      }, 1000);
    }
    return () => { if (interval) clearInterval(interval); };
  }, [sessionActive, activeExerciseId]);

  useEffect(() => {
    let interval: number | null = null;
    if (restActive && restSeconds > 0) {
      interval = window.setInterval(() => {
        setRestSeconds(s => s - 1);
      }, 1000);
    } else if (restSeconds === 0 && restActive) {
      setRestActive(false);
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
    return () => { if (interval) clearInterval(interval); };
  }, [restActive, restSeconds]);

  const formatTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const toggleExercise = (id: string) => {
    const isNowCompleted = !completed.includes(id);
    const newCompleted = isNowCompleted ? [...completed, id] : completed.filter(x => x !== id);
    setCompleted(newCompleted);
    
    if (isNowCompleted) {
      if (navigator.vibrate) navigator.vibrate(50);
      if (activeExerciseId === id) setActiveExerciseId(null);
    }
  };

  const toggleExerciseTimer = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (completed.includes(id)) return;
    if (activeExerciseId === id) {
      setActiveExerciseId(null);
    } else {
      setActiveExerciseId(id);
      if (!sessionActive) setSessionActive(true);
    }
  };

  // Fixed missing adjustRest function
  const adjustRest = (delta: number) => {
    const next = Math.max(0, restSeconds + delta);
    setRestSeconds(next);
    setInitialRest(next);
  };

  // Fixed missing handleRestToggle function
  const handleRestToggle = () => {
    if (!restActive && restSeconds === 0) {
      setRestSeconds(initialRest > 0 ? initialRest : 60);
    }
    setRestActive(!restActive);
  };

  const handleFinishSession = async () => {
    if (!window.confirm(lang === 'ar' ? 'هل تريد إنهاء الجلسة وحفظ التقدم؟' : 'Finish session and reset trackers?')) return;
    setIsLoading(true);
    try {
      await api.resetWorkoutProgress(user.id);
      setSessionActive(false);
      setCompleted([]);
      setSessionSeconds(0);
      setExerciseDurations({});
      setActiveExerciseId(null);
      await fetchGlobalWorkout();
    } catch (e) {
      console.error("Reset failed", e);
    } finally {
      setIsLoading(false);
    }
  };

  if (activeTab === 'workouts') {
    return (
      <div className="p-6 space-y-6 text-right page-enter pb-44">
        {/* Header with Clocks */}
        <div className="flex items-center justify-between flex-row-reverse mb-2">
          <h2 className="text-2xl font-black uppercase text-white leading-tight tracking-tighter">
            {lang === 'ar' ? 'برنامجك التدريبي' : 'Global Training Plan'}
          </h2>
          <div className="text-right">
            <p className="text-orange-500 font-black text-2xl tabular-nums tracking-tighter">
              {currentTime.toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
            <p className="text-zinc-500 text-[9px] font-black uppercase">
              {lang === 'ar' ? 'الوقت الحالي' : 'Current Time'}
            </p>
          </div>
        </div>
        
        {/* Main Stats Controls */}
        <div className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-zinc-900 border border-white/5 p-5 rounded-[2rem] flex flex-col items-center justify-center shadow-2xl relative overflow-hidden group">
              <div className="absolute top-0 left-0 w-full h-1 bg-zinc-800">
                <div className="h-full bg-orange-500 transition-all duration-1000" style={{ width: `${(sessionSeconds % 60) * 1.66}%` }}></div>
              </div>
              <span className="text-[8px] font-black uppercase text-zinc-500 mb-1">{lang === 'ar' ? 'ساعة الإيقاف' : 'Session Stopwatch'}</span>
              <span className="text-3xl font-black tabular-nums text-white mb-2">{formatTime(sessionSeconds)}</span>
              <button 
                onClick={() => setSessionActive(!sessionActive)}
                className={`w-full py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all active:scale-95 ${sessionActive ? 'bg-zinc-800 text-zinc-500' : 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'}`}
              >
                {sessionActive ? (lang === 'ar' ? 'إيقاف مؤقت' : 'Pause') : (lang === 'ar' ? 'بدء الجلسة' : 'Resume')}
              </button>
            </div>
            
            <div className={`bg-zinc-900 border p-5 rounded-[2rem] flex flex-col items-center justify-center transition-all shadow-2xl ${restActive ? 'border-orange-500/40 bg-orange-500/5' : 'border-white/5'}`}>
              <span className="text-[8px] font-black uppercase text-zinc-500 mb-1">{lang === 'ar' ? 'مؤقت الراحة' : 'Rest Timer'}</span>
              <div className="flex items-center gap-4 mb-2">
                 <button onClick={() => adjustRest(-15)} className="w-6 h-6 rounded-full bg-zinc-800 text-zinc-500 flex items-center justify-center font-bold">-</button>
                 <span className={`text-3xl font-black tabular-nums ${restActive ? 'text-orange-500 animate-pulse' : 'text-white'}`}>{formatTime(restSeconds)}</span>
                 <button onClick={() => adjustRest(15)} className="w-6 h-6 rounded-full bg-zinc-800 text-zinc-500 flex items-center justify-center font-bold">+</button>
              </div>
              <button 
                onClick={handleRestToggle}
                className={`w-full py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all active:scale-95 ${restActive ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20' : 'bg-zinc-800 text-zinc-500'}`}
              >
                {restActive ? (lang === 'ar' ? 'إلغاء' : 'Cancel') : (lang === 'ar' ? 'بدء الراحة' : 'Start Rest')}
              </button>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {[30, 60, 90, 120].map(s => (
              <button key={s} onClick={() => { setRestSeconds(s); setInitialRest(s); setRestActive(true); }} className="bg-zinc-900/50 border border-white/5 px-5 py-2 rounded-xl text-[10px] font-black text-zinc-400 active:bg-orange-500 active:text-black transition-colors">{s}s</button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4 pt-10">
            {[1, 2, 3].map(i => <div key={i} className="h-24 w-full bg-zinc-900/50 rounded-3xl skeleton"></div>)}
          </div>
        ) : (
          workout ? (
            <div className="space-y-4 pt-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2 px-2">
                <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">{completed.length} / {workout.exercises.length} {lang === 'ar' ? 'مكتمل' : 'Done'}</span>
                <h3 className="text-xs font-black uppercase text-zinc-400">{lang === 'ar' ? 'التمارين' : 'Exercises'}</h3>
              </div>
              
              {workout.exercises.map(ex => {
                const isCompleted = completed.includes(ex.id);
                const isActive = activeExerciseId === ex.id;
                const duration = exerciseDurations[ex.id] || 0;

                return (
                  <div 
                    key={ex.id} 
                    className={`group w-full p-5 rounded-[2.5rem] border transition-all duration-500 relative overflow-hidden ${isCompleted ? 'bg-green-500/10 border-green-500 shadow-[0_0_20px_rgba(34,197,94,0.1)] scale-[0.98]' : (isActive ? 'bg-zinc-800 border-orange-500/80 animate-active-glow' : 'bg-zinc-900 border-white/5 hover:border-white/10')}`}
                  >
                    {/* Status Ribbons */}
                    {isActive && (
                      <div className="absolute top-4 left-4 bg-orange-500 text-black text-[7px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest animate-pulse">
                        {lang === 'ar' ? 'نشط حالياً' : 'Active Now'}
                      </div>
                    )}
                    {isCompleted && (
                      <div className="absolute top-4 left-4 bg-green-600 text-white text-[7px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest">
                        {lang === 'ar' ? 'مكتمل' : 'Completed'}
                      </div>
                    )}

                    <div className="flex items-center justify-between flex-row-reverse">
                      <div className="text-right cursor-pointer flex-1" onClick={() => toggleExercise(ex.id)}>
                        <p className={`font-black text-xl leading-tight transition-all duration-500 ${isCompleted ? 'text-green-500/40 line-through italic' : (isActive ? 'text-orange-500' : 'text-white')}`}>{ex.name}</p>
                        <p className={`text-[10px] uppercase font-black tracking-tighter mt-0.5 transition-colors ${isCompleted ? 'text-green-700' : (isActive ? 'text-orange-300/60' : 'text-zinc-500')}`}>{ex.sets} Sets × {ex.reps}</p>
                      </div>
                      
                      <div className="flex items-center gap-5">
                        {!isCompleted && (
                          <div className="flex flex-col items-center">
                            <span className={`text-[11px] font-black tabular-nums transition-colors ${isActive ? 'text-orange-500' : 'text-zinc-600'}`}>
                              {formatTime(duration)}
                            </span>
                            <button 
                              onClick={(e) => toggleExerciseTimer(ex.id, e)}
                              className={`mt-2 w-10 h-10 rounded-2xl flex items-center justify-center transition-all ${isActive ? 'bg-orange-500 text-black scale-110 shadow-lg shadow-orange-500/30' : 'bg-zinc-800 text-zinc-500 hover:bg-zinc-700'}`}
                            >
                              {isActive ? '⏸' : '▶'}
                            </button>
                          </div>
                        )}
                        
                        <button 
                          onClick={() => toggleExercise(ex.id)}
                          className={`w-14 h-14 rounded-3xl border-2 flex items-center justify-center cursor-pointer transition-all duration-300 relative group/check ${isCompleted ? 'bg-green-600 border-green-400 shadow-[0_0_25px_rgba(34,197,94,0.5)] animate-success-pop' : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-500 hover:scale-105 active:scale-90'}`}
                        >
                          {isCompleted ? (
                            <span className="text-white text-3xl font-black drop-shadow-md">✓</span>
                          ) : (
                            <span className="text-zinc-700 text-xl opacity-20 group-hover/check:opacity-100 transition-opacity">✓</span>
                          )}
                        </button>
                      </div>
                    </div>
                    
                    {ex.imageUrl && (
                      <div className="mt-5 rounded-[1.8rem] overflow-hidden h-40 w-full bg-black/40 border border-white/5 relative">
                        <img 
                          src={ex.imageUrl} 
                          alt={ex.name} 
                          className={`w-full h-full object-cover transition-all duration-1000 ${isCompleted ? 'grayscale opacity-10 scale-95 blur-[1px]' : (isActive ? 'scale-110 opacity-80 contrast-125' : 'opacity-40 group-hover:opacity-60')}`}
                          onError={(e) => (e.currentTarget.style.display = 'none')}
                        />
                        {isActive && !isCompleted && <div className="absolute inset-0 bg-gradient-to-t from-orange-500/30 to-transparent pointer-events-none"></div>}
                        {isCompleted && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-[2px]">
                            <div className="w-12 h-12 rounded-full border-2 border-green-500/50 flex items-center justify-center mb-2">
                               <span className="text-green-500 text-2xl font-black">✓</span>
                            </div>
                            <span className="text-[10px] font-black uppercase tracking-[0.4em] text-green-500/60 drop-shadow-lg">{lang === 'ar' ? 'مكتمل' : 'DONE'}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              
              {workout.exercises.length === 0 && (
                <div className="text-center py-20 border-2 border-dashed border-white/5 rounded-[3rem]">
                   <p className="text-zinc-700 text-[11px] font-black uppercase tracking-widest italic">{lang === 'ar' ? 'لا يوجد تمارين في الخطة السحابية' : 'No exercises found in cloud plan'}</p>
                </div>
              )}
              
              <div className="pt-8 space-y-3">
                <button 
                  onClick={handleFinishSession}
                  className="w-full py-6 rounded-[2rem] bg-zinc-900 border border-white/10 text-zinc-500 font-black uppercase text-[10px] tracking-widest hover:bg-green-600 hover:text-white transition-all active:scale-95 flex items-center justify-center gap-2"
                >
                  <span className="text-lg">⏹</span>
                  {lang === 'ar' ? 'إنهاء وحفظ الجلسة' : 'Finish & Save Session'}
                </button>
                <p className="text-[8px] text-zinc-700 text-center uppercase font-black">
                  {lang === 'ar' ? 'جودة جيم - جودة عالمية' : 'GOODA GYM - GLOBAL STANDARDS'}
                </p>
              </div>
            </div>
          ) : (
            <div className="text-center py-32 opacity-20 flex flex-col items-center">
              <div className="text-5xl mb-4">🏋️</div>
              <p className="text-[10px] font-black uppercase italic tracking-[0.2em]">{lang === 'ar' ? 'في انتظار تعيين جدولك السحابي' : 'Awaiting cloud plan assignment'}</p>
            </div>
          )
        )}
      </div>
    );
  }

  return null;
};

export default MemberDashboard;
