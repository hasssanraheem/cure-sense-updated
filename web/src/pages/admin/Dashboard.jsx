import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity, Users, ShieldCheck, BarChart3,
  Bell, LogOut, Settings, ChevronRight,
  AlertTriangle, Database,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const statCards = [
  { label: 'Total Users', value: '—', icon: Users, color: 'text-blue-600 bg-blue-50' },
  { label: 'Active Doctors', value: '—', icon: ShieldCheck, color: 'text-green-600 bg-green-50' },
  { label: 'Pending Approvals', value: '—', icon: AlertTriangle, color: 'text-amber-600 bg-amber-50' },
  { label: 'System Health', value: '—', icon: Database, color: 'text-teal-600 bg-teal-50' },
];

const quickLinks = [
  { label: 'User Management', desc: 'Add, edit, or deactivate user accounts', icon: Users },
  { label: 'Audit Logs', desc: 'View all system activity and access history', icon: ShieldCheck },
  { label: 'Analytics', desc: 'Platform usage and performance reports', icon: BarChart3 },
  { label: 'System Settings', desc: 'Configure platform-wide settings', icon: Settings },
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const firstName = user?.profile?.firstName || user?.email?.split('@')[0] || 'Admin';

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
              Admin Portal
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100">
              <Bell size={18} />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center">
                <ShieldCheck size={15} className="text-teal-600" />
              </div>
              <span className="hidden sm:block text-sm font-medium text-slate-700">{firstName}</span>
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

      {/* Main */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Welcome, {firstName}</h1>
          <p className="text-slate-500 mt-1 text-sm">Platform administration and oversight dashboard.</p>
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
          <h2 className="text-lg font-bold text-slate-900 mb-4">Administration</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {quickLinks.map((l) => (
              <button
                key={l.label}
                className="flex items-center gap-4 bg-white border border-slate-100 rounded-2xl p-5 text-left hover:border-teal-200 hover:shadow-sm transition-all group"
              >
                <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center flex-shrink-0 group-hover:bg-teal-100 transition-colors">
                  <l.icon size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 text-sm">{l.label}</p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">{l.desc}</p>
                </div>
                <ChevronRight size={16} className="text-slate-300 group-hover:text-teal-400 flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Coming soon */}
        <div className="bg-teal-50 border border-teal-100 rounded-2xl p-6 text-center">
          <Settings size={32} className="text-teal-400 mx-auto mb-3" />
          <h3 className="font-bold text-teal-900 mb-1">Full Admin Panel Coming Soon</h3>
          <p className="text-sm text-teal-700">
            User management, audit logs, and platform analytics are being built out.
          </p>
        </div>
      </main>
    </div>
  );
}
