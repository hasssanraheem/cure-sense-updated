import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity, Users, ClipboardList, BarChart3,
  Bell, LogOut, Stethoscope, ChevronRight, Brain,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const statCards = [
  { label: 'Patients Today', value: '—', icon: Users, color: 'text-blue-600 bg-blue-50' },
  { label: 'Pending Reviews', value: '—', icon: ClipboardList, color: 'text-amber-600 bg-amber-50' },
  { label: 'AI Diagnoses Run', value: '—', icon: Brain, color: 'text-violet-600 bg-violet-50' },
  { label: 'Avg. Accuracy', value: '—', icon: BarChart3, color: 'text-teal-600 bg-teal-50' },
];

const quickLinks = [
  { label: 'New Patient Consultation', desc: 'Start an AI-assisted diagnostic session', icon: Brain },
  { label: 'Patient Records', desc: 'Search and manage your patient list', icon: Users },
  { label: 'Appointment Schedule', desc: 'View today\'s and upcoming appointments', icon: ClipboardList },
  { label: 'Clinical Analytics', desc: 'Review outcome data and trends', icon: BarChart3 },
];

export default function DoctorDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const firstName = user?.profile?.firstName || user?.email?.split('@')[0] || 'Doctor';

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
              <Activity size={17} className="text-white" />
            </div>
            <span className="font-bold text-slate-900">CureSense</span>
            <span className="hidden sm:block text-xs text-slate-400 border-l border-slate-200 pl-3 ml-1">
              Doctor Portal
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100">
              <Bell size={18} />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                <Stethoscope size={15} className="text-primary-600" />
              </div>
              <span className="hidden sm:block text-sm font-medium text-slate-700">Dr. {firstName}</span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-red-600 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors"
            >
              <LogOut size={15} /> <span className="hidden sm:block">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Good day, Dr. {firstName}</h1>
          <p className="text-slate-500 mt-1 text-sm">Here's your clinical overview for today.</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {statCards.map((s) => (
            <div key={s.label} className="bg-white rounded-2xl border border-slate-100 p-5 flex items-center gap-4">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${s.color}`}>
                <s.icon size={20} />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900">{s.value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Quick links */}
        <div className="mb-8">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {quickLinks.map((l) => (
              <button
                key={l.label}
                className="flex items-center gap-4 bg-white border border-slate-100 rounded-2xl p-5 text-left hover:border-primary-200 hover:shadow-sm transition-all group"
              >
                <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center flex-shrink-0 group-hover:bg-primary-100 transition-colors">
                  <l.icon size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 text-sm">{l.label}</p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">{l.desc}</p>
                </div>
                <ChevronRight size={16} className="text-slate-300 group-hover:text-primary-400 flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Coming soon notice */}
        <div className="bg-primary-50 border border-primary-100 rounded-2xl p-6 text-center">
          <Brain size={32} className="text-primary-400 mx-auto mb-3" />
          <h3 className="font-bold text-primary-900 mb-1">Full Dashboard Coming Soon</h3>
          <p className="text-sm text-primary-700">
            Patient records, AI diagnostic sessions, and clinical analytics are being integrated.
          </p>
        </div>
      </main>
    </div>
  );
}
