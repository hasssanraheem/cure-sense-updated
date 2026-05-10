import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity, Users, ShieldCheck, Bell, LogOut,
  CheckCircle, X, Clock, UserCheck, AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { LoadingState, ErrorState, EmptyState } from '../../components/DashboardStates';
import { fmt } from '../../utils/format';

// ─── Toast ────────────────────────────────────────────────────────────────────

function Toast({ message, type, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg text-sm font-medium
        ${type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}
    >
      {type === 'success' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
      <span>{message}</span>
      <button onClick={onClose} className="ml-1 opacity-70 hover:opacity-100">
        <X size={14} />
      </button>
    </div>
  );
}

// ─── Patients Tab ─────────────────────────────────────────────────────────────

function PatientsTab() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);

  useEffect(() => {
    client.get('/admin/patients')
      .then((r) => setPatients(r.data.patients))
      .catch(() => setError('Failed to load patients. Make sure the backend is running.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState />;
  if (error)   return <ErrorState message={error} />;
  if (!patients.length) return <EmptyState message="No patients registered yet." />;

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-100">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide border-b border-slate-100">
            <th className="text-left px-5 py-3.5 font-semibold">Name</th>
            <th className="text-left px-5 py-3.5 font-semibold">Email</th>
            <th className="text-left px-5 py-3.5 font-semibold">Registered</th>
            <th className="text-left px-5 py-3.5 font-semibold">Sessions</th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-slate-50">
          {patients.map((p) => (
            <tr key={p._id} className="hover:bg-slate-50 transition-colors">
              <td className="px-5 py-4 font-medium text-slate-900">{p.name}</td>
              <td className="px-5 py-4 text-slate-600">{p.email}</td>
              <td className="px-5 py-4 text-slate-500">{fmt(p.registeredAt)}</td>
              <td className="px-5 py-4">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700">
                  {p.totalSessions} {p.totalSessions === 1 ? 'session' : 'sessions'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Doctors Tab ──────────────────────────────────────────────────────────────

function DoctorsTab() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    client.get('/admin/doctors')
      .then((r) => setDoctors(r.data.doctors))
      .catch(() => setError('Failed to load doctors.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState />;
  if (error)   return <ErrorState message={error} />;
  if (!doctors.length) return <EmptyState message="No approved doctors yet." />;

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-100">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide border-b border-slate-100">
            <th className="text-left px-5 py-3.5 font-semibold">Name</th>
            <th className="text-left px-5 py-3.5 font-semibold">Email</th>
            <th className="text-left px-5 py-3.5 font-semibold">Specialisation</th>
            <th className="text-left px-5 py-3.5 font-semibold">PMDC No.</th>
            <th className="text-left px-5 py-3.5 font-semibold">Approved</th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-slate-50">
          {doctors.map((d) => (
            <tr key={d._id} className="hover:bg-slate-50 transition-colors">
              <td className="px-5 py-4 font-medium text-slate-900">{d.name}</td>
              <td className="px-5 py-4 text-slate-600">{d.email}</td>
              <td className="px-5 py-4 text-slate-600">{d.specialization}</td>
              <td className="px-5 py-4 font-mono text-slate-500 text-xs">{d.pmdcNumber}</td>
              <td className="px-5 py-4">
                <span className="inline-flex items-center gap-1.5 text-green-700 text-xs font-medium">
                  <CheckCircle size={13} />
                  {fmt(d.approvedAt)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Decline Modal ────────────────────────────────────────────────────────────

function DeclineModal({ doctor, onConfirm, onCancel, loading }) {
  const [reason, setReason] = useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
            <X size={18} className="text-red-600" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-base">Decline Application</h3>
            <p className="text-xs text-slate-500">{doctor.name} — {doctor.email}</p>
          </div>
        </div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">
          Reason <span className="text-slate-400 font-normal">(optional)</span>
        </label>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. PMDC number could not be verified…"
          rows={3}
          className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-800 resize-none focus:outline-none focus:ring-2 focus:ring-red-300 focus:border-transparent"
        />
        <div className="flex gap-3 mt-5">
          <button
            onClick={onCancel}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(reason)}
            disabled={loading}
            className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 active:scale-95 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? 'Declining…' : 'Decline'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Pending Approvals Tab ────────────────────────────────────────────────────

function PendingTab({ onToast }) {
  const [doctors, setDoctors]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [approving, setApproving] = useState(null);
  const [declining, setDeclining] = useState(null);
  const [declineTarget, setDeclineTarget] = useState(null);

  useEffect(() => {
    client.get('/admin/pending-doctors')
      .then((r) => setDoctors(r.data.doctors))
      .catch(() => setError('Failed to load pending approvals.'))
      .finally(() => setLoading(false));
  }, []);

  const handleApprove = useCallback(async (doctorId) => {
    setApproving(doctorId);
    try {
      await client.patch(`/admin/approve/${doctorId}`);
      setDoctors((prev) => prev.filter((d) => d._id !== doctorId));
      onToast('Doctor approved successfully.', 'success');
    } catch {
      onToast('Failed to approve doctor. Please try again.', 'error');
    } finally {
      setApproving(null);
    }
  }, [onToast]);

  const handleDeclineConfirm = useCallback(async (reason) => {
    if (!declineTarget) return;
    setDeclining(declineTarget._id);
    try {
      await client.patch(`/admin/reject/${declineTarget._id}`, { reason });
      setDoctors((prev) => prev.filter((d) => d._id !== declineTarget._id));
      onToast('Application declined and recorded.', 'success');
      setDeclineTarget(null);
    } catch {
      onToast('Failed to decline application. Please try again.', 'error');
    } finally {
      setDeclining(null);
    }
  }, [declineTarget, onToast]);

  if (loading) return <LoadingState />;
  if (error)   return <ErrorState message={error} />;
  if (!doctors.length) return (
    <EmptyState message="No pending approval requests." />
  );

  return (
    <>
      {declineTarget && (
        <DeclineModal
          doctor={declineTarget}
          onConfirm={handleDeclineConfirm}
          onCancel={() => setDeclineTarget(null)}
          loading={!!declining}
        />
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {doctors.map((d) => (
          <div
            key={d._id}
            className="bg-white border border-slate-100 rounded-2xl p-5 flex flex-col gap-4 hover:border-amber-200 hover:shadow-sm transition-all"
          >
            {/* Header */}
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center flex-shrink-0">
                <UserCheck size={18} className="text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 text-sm leading-snug">{d.name}</p>
                <p className="text-xs text-slate-500 truncate mt-0.5">{d.email}</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-100 flex-shrink-0">
                <Clock size={10} /> Pending
              </span>
            </div>

            {/* Details */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Specialisation</span>
                <span className="font-medium text-slate-700">{d.specialization}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">PMDC No.</span>
                <span className="font-mono text-slate-700">{d.pmdcNumber}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Applied</span>
                <span className="text-slate-700">{fmt(d.registeredAt)}</span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => setDeclineTarget(d)}
                disabled={approving === d._id || declining === d._id}
                className="flex-1 py-2.5 rounded-xl border border-red-200 text-red-600 text-sm font-semibold
                  hover:bg-red-50 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Decline
              </button>
              <button
                onClick={() => handleApprove(d._id)}
                disabled={approving === d._id || declining === d._id}
                className="flex-1 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold
                  hover:bg-teal-700 active:scale-95 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {approving === d._id ? 'Approving…' : 'Approve'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// ─── Rejected Tab ─────────────────────────────────────────────────────────────

function RejectedTab() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    client.get('/admin/rejected-doctors')
      .then((r) => setDoctors(r.data.doctors))
      .catch(() => setError('Failed to load rejected applications.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState />;
  if (error)   return <ErrorState message={error} />;
  if (!doctors.length) return <EmptyState message="No rejected applications." />;

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-100">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 border-b border-slate-100">
          <tr>
            <th className="text-left px-5 py-3.5 font-semibold text-slate-600">Doctor</th>
            <th className="text-left px-5 py-3.5 font-semibold text-slate-600">Specialization</th>
            <th className="text-left px-5 py-3.5 font-semibold text-slate-600">PMDC No.</th>
            <th className="text-left px-5 py-3.5 font-semibold text-slate-600">Rejected On</th>
            <th className="text-left px-5 py-3.5 font-semibold text-slate-600">Reason</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {doctors.map((d) => (
            <tr key={d._id} className="hover:bg-red-50/30 transition-colors">
              <td className="px-5 py-4">
                <p className="font-medium text-slate-900">{d.name}</p>
                <p className="text-xs text-slate-400 mt-0.5">{d.email}</p>
              </td>
              <td className="px-5 py-4 text-slate-600">{d.specialization}</td>
              <td className="px-5 py-4 font-mono text-slate-600">{d.pmdcNumber}</td>
              <td className="px-5 py-4 text-slate-500">{fmt(d.rejectedAt)}</td>
              <td className="px-5 py-4">
                {d.rejectionReason
                  ? <span className="text-slate-600 italic">"{d.rejectionReason}"</span>
                  : <span className="text-slate-300">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

const TABS = [
  { key: 'patients',  label: 'Registered Patients', icon: Users },
  { key: 'doctors',   label: 'Registered Doctors',  icon: ShieldCheck },
  { key: 'pending',   label: 'Pending Approvals',   icon: Clock },
  { key: 'rejected',  label: 'Rejected',             icon: X },
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('patients');
  const [toast, setToast]         = useState(null);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const showToast = useCallback((message, type) => {
    setToast({ message, type });
  }, []);

  const firstName = user?.profile?.firstName || user?.email?.split('@')[0] || 'Admin';

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Top bar */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center">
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
              <LogOut size={15} />
              <span className="hidden sm:block">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page title */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500 mt-1 text-sm">Manage users and approve doctor accounts.</p>
        </div>

        {/* Tab bar */}
        <div className="flex items-center gap-1 bg-white border border-slate-100 rounded-xl p-1 mb-6 w-fit">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
                  ${active
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                  }`}
              >
                <Icon size={15} />
                <span className="hidden sm:block">{tab.label}</span>
                <span className="sm:hidden">{tab.label.split(' ')[1]}</span>
              </button>
            );
          })}
        </div>

        {/* Tab content */}
        {activeTab === 'patients'  && <PatientsTab />}
        {activeTab === 'doctors'   && <DoctorsTab />}
        {activeTab === 'pending'   && <PendingTab onToast={showToast} />}
        {activeTab === 'rejected'  && <RejectedTab />}
      </main>
    </div>
  );
}
