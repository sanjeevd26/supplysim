
import React, { useState, useEffect } from 'react';
import { View } from '../types';
import { BarChart2, LayoutDashboard, FileText, Clock, LogOut, User as UserIcon, Pause, Play, ArrowLeft } from 'lucide-react';
// FIX: The 'User' type is not consistently exported from the top-level '@supabase/supabase-js' package in all environments. Importing directly from '@supabase/gotrue-js' provides a stable path to the type definition.
import type { User } from '@supabase/gotrue-js';

// --- Timer Component and Helpers ---

const useTimer = (endTime: number = Date.now(), isPaused: boolean) => {
    const [timeLeft, setTimeLeft] = useState(() => endTime - Date.now());

    useEffect(() => {
        // Immediately update the displayed time when dependencies change.
        const newTimeLeft = endTime - Date.now();
        setTimeLeft(newTimeLeft > 0 ? newTimeLeft : 0);
        
        // If the game is paused, we don't need to set an interval.
        if (isPaused) {
            return; 
        }

        // Set up a one-second interval to update the timer.
        const interval = setInterval(() => {
            const newTimeLeft = endTime - Date.now();
            setTimeLeft(newTimeLeft > 0 ? newTimeLeft : 0);
        }, 1000);

        // Cleanup function to clear the interval when the component unmounts or dependencies change.
        return () => clearInterval(interval);
    }, [endTime, isPaused]);

    return timeLeft;
};

const formatTime = (ms: number) => {
    if (ms <= 0) return '00:00:00';
    let totalSeconds = Math.floor(ms / 1000);
    const days = Math.floor(totalSeconds / 86400);
    totalSeconds %= 86400;
    const hours = Math.floor(totalSeconds / 3600);
    totalSeconds %= 3600;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    const hhmmss = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

    return days > 0 ? `${days}d ${hhmmss}` : hhmmss;
};

const RoundTimer: React.FC<{ endTime: number; totalDuration: number; isPaused: boolean }> = ({ endTime, totalDuration, isPaused }) => {
    const timeLeft = useTimer(endTime, isPaused);
    const formattedTime = formatTime(timeLeft);
    const timeIsLow = totalDuration > 0 && timeLeft / totalDuration < 0.1; // Turns red in last 10% of time
    const textColor = timeIsLow ? 'text-red-600' : 'text-gray-700';

    return (
        <div className={`flex items-center space-x-2 bg-gray-100 px-3 py-1.5 rounded-lg shadow-inner ${timeIsLow && !isPaused ? 'animate-pulse' : ''}`}>
            <Clock size={18} className={textColor} />
            <div>
                <span className="text-xs text-gray-500">Time Remaining</span>
                <span className={`block font-mono font-semibold text-lg leading-tight ${textColor}`}>{isPaused ? 'PAUSED' : formattedTime}</span>
            </div>
        </div>
    );
};


interface HeaderProps {
  user: User | null;
  onLogout: () => void;
  activeView: View;
  setActiveView: (view: View) => void;
  roundEndTime: number;
  roundDuration: number;
  isPaused: boolean;
  isAdmin: boolean;
  onTogglePause: () => void;
  onBackToLanding?: () => void;
}

const NavButton: React.FC<{
    icon: React.ReactNode;
    label: string;
    isActive: boolean;
    onClick: () => void;
}> = ({ icon, label, isActive, onClick }) => (
    <button
      onClick={onClick}
      className={`flex items-center space-x-2 px-4 py-2 rounded-md transition-all duration-200 ${
        isActive
          ? 'bg-brand-primary text-white shadow-md'
          : 'text-gray-600 hover:bg-gray-200 hover:text-gray-800'
      }`}
    >
      {icon}
      <span className="font-medium">{label}</span>
    </button>
);


export const Header: React.FC<HeaderProps> = ({ user, onLogout, activeView, setActiveView, roundEndTime, roundDuration, isPaused, isAdmin, onTogglePause, onBackToLanding }) => {
  return (
    <header className="bg-white shadow-sm sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
                <BarChart2 className="w-8 h-8 text-brand-primary" />
                <h1 className="text-2xl font-bold text-gray-800">SupplySim AI</h1>
            </div>
            {isAdmin && onBackToLanding && (
                <button 
                    onClick={onBackToLanding}
                    className="flex items-center space-x-2 px-3 py-1.5 rounded-md text-sm font-medium bg-gray-200 text-gray-700 hover:bg-gray-300 transition-colors"
                >
                    <ArrowLeft size={16} />
                    <span>All Games</span>
                </button>
            )}
          </div>
          <div className="flex items-center space-x-4">
            {roundEndTime > 0 && <RoundTimer endTime={roundEndTime} totalDuration={roundDuration} isPaused={isPaused} />}

            <nav className="flex items-center space-x-2 p-1 bg-gray-100 rounded-lg">
              <NavButton 
                  icon={<LayoutDashboard size={20} />}
                  label="Dashboard"
                  isActive={activeView === 'DASHBOARD'}
                  onClick={() => setActiveView('DASHBOARD')}
              />
              <NavButton 
                  icon={<FileText size={20} />}
                  label="Decision Center"
                  isActive={activeView === 'DECISIONS'}
                  onClick={() => setActiveView('DECISIONS')}
              />
              <NavButton 
                  icon={<FileText size={20} />}
                  label="Briefing"
                  isActive={activeView === 'BRIEFING'}
                  onClick={() => setActiveView('BRIEFING')}
              />
            </nav>
            
            {user && (
                <div className="flex items-center space-x-2 border-l pl-4">
                    {isAdmin && (
                        <button 
                            onClick={onTogglePause} 
                            className={`flex items-center space-x-2 px-3 py-1.5 rounded-md font-semibold text-sm text-white shadow-sm transition-colors ${
                                isPaused ? 'bg-green-600 hover:bg-green-700' : 'bg-amber-500 hover:bg-amber-600'
                            }`}
                        >
                            {isPaused ? <Play size={16} /> : <Pause size={16} />}
                            <span>{isPaused ? 'Resume Game' : 'Pause Game'}</span>
                        </button>
                    )}
                    <div className="text-right">
                        <p className="text-sm font-medium text-gray-800">{user.email}</p>
                        <p className="text-xs text-gray-500">Player</p>
                    </div>
                    <button onClick={onLogout} title="Logout" className="p-2 rounded-full hover:bg-gray-200 text-gray-600">
                        <LogOut size={20} />
                    </button>
                </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
