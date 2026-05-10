import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity, Users, ClipboardList, Bell, LogOut, Stethoscope,
  ChevronLeft, CheckCircle, AlertCircle, Send, FileText,
  Clock, Calendar, User, MessageSquare, BookOpen, BadgeCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { LoadingState, ErrorState, EmptyState } from '../../components/DashboardStates';
import { fmt } from '../../utils/format';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function excerpt(text, len = 130) {
  if (!text) return 'No summary available.';
  return text.length <= len ? text : text.slice(0, len).trimEnd() + '…';
}

// ─── SessionDetailPanel ───────────────────────────────────────────────────────

function ChatMessage({ role, content, timestamp }) {
  const isPatient = role === 'patient';
  return (
    <div className={`flex gap-2.5 ${isPatient ? 'justify-end' : 'justify-start'}`}>
      {!isPatient && (
        <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0 mt-0.5">
          <Stethoscope size={13} className="text-primary-600" />
        </div>
      )}
      <div className={`max-w-[75%] ${isPatient ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
        <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
          isPatient
            ? 'bg-primary-600 text-white rounded-br-md'
            : 'bg-white border border-slate-100 text-slate-700 rounded-bl-md'
        }`}>
          {content}
        </div>
        {timestamp && (
          <span className="text-[10px] text-slate-400 px-1">
            {fmt(timestamp)}
          </span>
        )}
      </div>
      {isPatient && (
        <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5">
          <User size={13} className="text-slate-500" />
        </div>
      )}
    </div>
  );
}

function SessionDetailPanel({ session, patientName, onBack, onPrescriptionSent }) {
  const [tab, setTab]             = useState('chat');
  const [detail, setDetail]       = useState(null);
  const [detailLoading, setDL]    = useState(true);
  const [detailError, setDE]      = useState(null);
  const [showForm, setShowForm]   = useState(false);
  const [prescText, setPrescText] = useState('');
  const [prescInstr, setPrescInstr] = useState('');
  const [sending, setSending]     = useState(false);
  const [sent, setSent]           = useState(!!session.hasPrescription);
  const [sendError, setSendError] = useState(null);
  const chatEndRef                = useRef(null);

  useEffect(() => {
    client.get(`/sessions/${session.sessionId}/detail`)
      .then((r) => {
        setDetail(r.data.session);
        if (r.data.session.prescription?.prescriptionText) setSent(true);
      })
      .catch(() => setDE('Could not load session transcript.'))
      .finally(() => setDL(false));
  }, [session.sessionId]);

  useEffect(() => {
    if (tab === 'chat' && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [tab, detail]);

  const handleSend = async () => {
    if (!prescText.trim()) return;
    setSending(true);
    setSendError(null);
    try {
      await client.post('/prescription/send', {
        sessionId:        session.sessionId,
        prescriptionText: prescText.trim(),
        instructions:     prescInstr.trim(),
      });
      setSent(true);
      if (onPrescriptionSent) onPrescriptionSent(session.sessionId);
    } catch (err) {
      setSendError(err.response?.data?.error || 'Failed to send prescription. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const summary = detail?.summary ?? session.summary;
  const log     = detail?.conversationLog ?? [];
  const TABS = [
    { key: 'chat',    label: 'Chat',    icon: MessageSquare },
    { key: 'summary', label: 'Summary', icon: BookOpen },
    { key: 'rx',      label: 'Prescription', icon: FileText },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Back bar */}
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-4 self-start transition-colors"
      >
        <ChevronLeft size={16} /> Back
      </button>

      {/* Meta header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{patientName}</h2>
          <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
            <span className="flex items-center gap-1"><Calendar size={11} /> {fmt(session.sharedAt)}</span>
            {session.turnCount != null && (
              <span className="flex items-center gap-1"><Clock size={11} /> {session.turnCount} exchanges</span>
            )}
          </div>
        </div>
        {sent
          ? <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-100"><CheckCircle size={11} /> Prescription Sent</span>
          : <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-100"><Clock size={11} /> Awaiting Rx</span>
        }
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1 mb-4 w-fit">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Icon size={12} /> {label}
          </button>
        ))}
      </div>

      {/* ── Chat tab ── */}
      {tab === 'chat' && (
        <div className="flex-1 overflow-y-auto bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-3 max-h-[60vh]">
          {detailLoading && <p className="text-xs text-slate-400 text-center py-8">Loading transcript…</p>}
          {detailError  && <p className="text-xs text-red-400 text-center py-8">{detailError}</p>}
          {!detailLoading && !detailError && log.length === 0 && (
            <p className="text-xs text-slate-400 text-center py-8">No conversation messages recorded.</p>
          )}
          {log.map((msg, i) => (
            <ChatMessage key={i} role={msg.role} content={msg.content} timestamp={msg.timestamp} />
          ))}
          <div ref={chatEndRef} />
        </div>
      )}

      {/* ── Summary tab ── */}
      {tab === 'summary' && (
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Clinical Summary</p>
          {detailLoading
            ? <p className="text-xs text-slate-400">Loading…</p>
            : <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-wrap">
                {summary || 'No clinical summary was generated for this session.'}
              </p>
          }
        </div>
      )}

      {/* ── Prescription tab ── */}
      {tab === 'rx' && (
        <div>
          {sent ? (
            <div className="bg-green-50 border border-green-100 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-green-700 font-semibold mb-2">
                <CheckCircle size={16} /> Prescription Sent
              </div>
              {detail?.prescription && (
                <div className="space-y-3 mt-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Medications</p>
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">{detail.prescription.prescriptionText}</p>
                  </div>
                  {detail.prescription.instructions && (
                    <div>
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Patient Instructions</p>
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{detail.prescription.instructions}</p>
                    </div>
                  )}
                  <p className="text-xs text-slate-400">Sent on {fmt(detail.prescription.sentAt)}</p>
                </div>
              )}
            </div>
          ) : showForm ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wide">
                  Medications &amp; Dosage
                </label>
                <textarea
                  value={prescText}
                  onChange={(e) => setPrescText(e.target.value)}
                  rows={5}
                  placeholder="e.g. Paracetamol 500mg — twice daily for 5 days&#10;Amoxicillin 250mg — three times daily for 7 days"
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-800
                    placeholder:text-slate-400 focus:outline-none focus:border-primary-500 focus:ring-1
                    focus:ring-primary-500 resize-none transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wide">
                  Patient Instructions
                </label>
                <textarea
                  value={prescInstr}
                  onChange={(e) => setPrescInstr(e.target.value)}
                  rows={3}
                  placeholder="Diet, activity restrictions, follow-up date, warnings…"
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-800
                    placeholder:text-slate-400 focus:outline-none focus:border-primary-500 focus:ring-1
                    focus:ring-primary-500 resize-none transition-colors"
                />
              </div>
              {sendError && (
                <p className="text-xs text-red-500 flex items-center gap-1.5">
                  <AlertCircle size={13} /> {sendError}
                </p>
              )}
              <div className="flex items-center gap-3">
                <button
                  onClick={handleSend}
                  disabled={sending || !prescText.trim()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white
                    text-sm font-semibold hover:bg-primary-700 active:scale-95 transition-all
                    disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Send size={14} />
                  {sending ? 'Sending…' : 'Send to Patient'}
                </button>
                <button
                  onClick={() => { setShowForm(false); setSendError(null); }}
                  className="px-5 py-2.5 rounded-xl text-slate-500 text-sm font-medium hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-6 flex flex-col items-center gap-3 text-center">
              <div className="w-12 h-12 bg-primary-50 rounded-2xl flex items-center justify-center">
                <FileText size={22} className="text-primary-600" />
              </div>
              <p className="text-sm text-slate-600">Review the chat and summary, then write a prescription for this patient.</p>
              <button
                onClick={() => setShowForm(true)}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary-600 text-white
                  text-sm font-semibold hover:bg-primary-700 active:scale-95 transition-all mt-1"
              >
                <FileText size={14} /> Write Prescription
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Pending Reviews ──────────────────────────────────────────────────────────

function PendingReviews() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    client.get('/sessions/pending')
      .then((r) => setSessions(r.data.sessions))
      .catch(() => setError('Failed to load pending sessions. Check your connection.'))
      .finally(() => setLoading(false));
  }, []);

  const handlePrescriptionSent = useCallback((sessionId) => {
    setTimeout(() => {
      setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
      setSelected(null);
    }, 1400);
  }, []);

  if (loading) return <LoadingState label="Loading pending reviews…" />;
  if (error)   return <ErrorState message={error} />;

  if (selected) {
    return (
      <SessionDetailPanel
        session={selected}
        patientName={selected.patientName}
        onBack={() => setSelected(null)}
        onPrescriptionSent={handlePrescriptionSent}
      />
    );
  }

  if (!sessions.length) {
    return (
      <EmptyState message="No pending sessions — all caught up." />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500 font-medium">
        {sessions.length} session{sessions.length !== 1 ? 's' : ''} awaiting review
      </p>
      {sessions.map((s) => (
        <button
          key={s.sessionId}
          onClick={() => setSelected(s)}
          className="w-full text-left bg-white border border-slate-100 rounded-2xl p-5
            hover:border-primary-200 hover:shadow-sm transition-all group"
        >
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-primary-50 flex items-center justify-center flex-shrink-0">
                <User size={14} className="text-primary-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">{s.patientName}</p>
                <p className="text-xs text-slate-400 mt-0.5">{fmt(s.sharedAt)}</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs
              font-medium bg-amber-50 text-amber-700 border border-amber-100 flex-shrink-0">
              <Clock size={10} /> Pending
            </span>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed pl-10">
            {excerpt(s.summary)}
          </p>
        </button>
      ))}
    </div>
  );
}

// ─── My Patients ──────────────────────────────────────────────────────────────

function PatientSessions({ patient, onBack }) {
  const [sessions, setSessions]       = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [selectedSession, setSession] = useState(null);

  useEffect(() => {
    client.get(`/patients/${patient._id}/sessions`)
      .then((r) => setSessions(r.data.sessions))
      .catch(() => setError('Failed to load sessions for this patient.'))
      .finally(() => setLoading(false));
  }, [patient._id]);

  if (selectedSession) {
    return (
      <SessionDetailPanel
        session={selectedSession}
        patientName={patient.name}
        onBack={() => setSession(null)}
        onPrescriptionSent={null}
      />
    );
  }

  return (
    <div>
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-5 transition-colors"
      >
        <ChevronLeft size={16} /> All Patients
      </button>

      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center flex-shrink-0">
          <User size={17} className="text-primary-600" />
        </div>
        <div>
          <h2 className="font-bold text-slate-900">{patient.name || patient.email}</h2>
          <p className="text-xs text-slate-500">{patient.email}</p>
        </div>
      </div>

      {loading && <LoadingState label="Loading sessions…" />}
      {error   && <ErrorState message={error} />}
      {!loading && !error && !sessions.length && (
        <EmptyState message="This patient has no shared sessions yet." />
      )}

      {!loading && !error && sessions.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs text-slate-500 font-medium">
            {sessions.length} shared session{sessions.length !== 1 ? 's' : ''}
          </p>
          {sessions.map((s) => (
            <button
              key={s.sessionId}
              onClick={() => setSession(s)}
              className="w-full text-left bg-white border border-slate-100 rounded-2xl p-5
                hover:border-primary-200 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500">{fmt(s.sharedAt)}</span>
                {s.hasPrescription ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs
                    font-medium bg-green-50 text-green-700 border border-green-100">
                    <CheckCircle size={10} /> Prescription Sent
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs
                    font-medium bg-amber-50 text-amber-700 border border-amber-100">
                    <Clock size={10} /> Awaiting Prescription
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {excerpt(s.summary)}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MyPatients() {
  const [patients, setPatients]         = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [selectedPatient, setPatient]   = useState(null);

  useEffect(() => {
    client.get('/admin/patients')
      .then((r) => setPatients(r.data.patients))
      .catch(() => setError('Failed to load patient list.'))
      .finally(() => setLoading(false));
  }, []);

  if (selectedPatient) {
    return (
      <PatientSessions
        patient={selectedPatient}
        onBack={() => setPatient(null)}
      />
    );
  }

  if (loading) return <LoadingState label="Loading patients…" />;
  if (error)   return <ErrorState message={error} />;
  if (!patients.length) return <EmptyState message="No registered patients yet." />;

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500 font-medium">
        {patients.length} registered patient{patients.length !== 1 ? 's' : ''}
      </p>
      {patients.map((p) => (
        <button
          key={p._id}
          onClick={() => setPatient(p)}
          className="w-full text-left bg-white border border-slate-100 rounded-2xl p-5
            hover:border-primary-200 hover:shadow-sm transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 group-hover:bg-primary-50 transition-colors">
              <User size={15} className="text-slate-400 group-hover:text-primary-600 transition-colors" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{p.name || '—'}</p>
              <p className="text-xs text-slate-500 truncate">{p.email}</p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs
              font-medium bg-slate-100 text-slate-600 flex-shrink-0">
              {p.totalSessions} session{p.totalSessions !== 1 ? 's' : ''}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}

// ─── Completed Cases ──────────────────────────────────────────────────────────

function CompletedCases() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    client.get('/sessions/completed')
      .then((r) => setSessions(r.data.sessions))
      .catch(() => setError('Failed to load completed cases.'))
      .finally(() => setLoading(false));
  }, []);

  if (selected) {
    return (
      <SessionDetailPanel
        session={selected}
        patientName={selected.patientName}
        onBack={() => setSelected(null)}
        onPrescriptionSent={null}
      />
    );
  }

  if (loading) return <LoadingState label="Loading completed cases…" />;
  if (error)   return <ErrorState message={error} />;
  if (!sessions.length) return <EmptyState message="No completed cases yet." />;

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500 font-medium">
        {sessions.length} completed case{sessions.length !== 1 ? 's' : ''}
      </p>
      {sessions.map((s) => (
        <button
          key={s.sessionId}
          onClick={() => setSelected(s)}
          className="w-full text-left bg-white border border-slate-100 rounded-2xl p-5
            hover:border-green-200 hover:shadow-sm transition-all group"
        >
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center flex-shrink-0">
                <User size={14} className="text-green-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">{s.patientName}</p>
                <p className="text-xs text-slate-400 mt-0.5">Shared {fmt(s.sharedAt)}</p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1 flex-shrink-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs
                font-medium bg-green-50 text-green-700 border border-green-100">
                <CheckCircle size={10} /> Prescription Sent
              </span>
              <span className="text-[10px] text-slate-400">{fmt(s.prescribedAt)}</span>
            </div>
          </div>

          {/* Prescription preview */}
          <div className="mt-3 pl-10">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Prescribed</p>
            <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
              {s.prescriptionText}
            </p>
          </div>

          {/* Summary preview */}
          {s.summary && (
            <p className="text-xs text-slate-400 leading-relaxed mt-2 pl-10 line-clamp-1">
              {excerpt(s.summary)}
            </p>
          )}
        </button>
      ))}
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

const NAV = [
  { key: 'pending',   label: 'Pending Reviews',  icon: ClipboardList },
  { key: 'completed', label: 'Completed Cases',   icon: BadgeCheck },
  { key: 'patients',  label: 'My Patients',       icon: Users },
];

export default function DoctorDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState('pending');

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const firstName = user?.profile?.firstName || user?.email?.split('@')[0] || 'Doctor';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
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
              <span className="hidden sm:block text-sm font-medium text-slate-700">
                Dr. {firstName}
              </span>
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

      <div className="flex flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 gap-6">
        {/* Sidebar — desktop */}
        <aside className="hidden md:flex flex-col w-52 flex-shrink-0">
          <nav className="bg-white border border-slate-100 rounded-2xl p-2 sticky top-24 space-y-1">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setSection(item.key)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
                    ${active
                      ? 'bg-primary-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                >
                  <Icon size={16} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Mobile tab bar */}
        <div className="md:hidden w-full mb-4 absolute left-0 right-0 px-4" style={{ top: '4rem' }}>
          {/* intentionally empty — rendered inline below */}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Mobile tabs */}
          <div className="flex md:hidden items-center gap-1 bg-white border border-slate-100 rounded-xl p-1 mb-5 w-fit">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setSection(item.key)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all
                    ${active
                      ? 'bg-primary-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                >
                  <Icon size={14} />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Section heading */}
          <div className="mb-5">
            <h1 className="text-xl font-bold text-slate-900">
              {section === 'pending'   ? 'Pending Reviews'
               : section === 'completed' ? 'Completed Cases'
               : 'My Patients'}
            </h1>
            <p className="text-slate-500 text-sm mt-0.5">
              {section === 'pending'
                ? 'Patient sessions shared with you, awaiting a prescription.'
                : section === 'completed'
                ? 'All sessions where you have sent a prescription.'
                : 'All registered patients and their shared session history.'}
            </p>
          </div>

          {/* Section content */}
          {section === 'pending'   && <PendingReviews  key="pending" />}
          {section === 'completed' && <CompletedCases  key="completed" />}
          {section === 'patients'  && <MyPatients      key="patients" />}
        </div>
      </div>
    </div>
  );
}
