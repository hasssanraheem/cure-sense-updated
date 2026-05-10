import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Brain, ClipboardList, BarChart3, ShieldCheck,
  Play, ChevronRight, CheckCircle2, Stethoscope,
  Users, Activity, ArrowRight, Lock, FileText, Cpu, X,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';

const features = [
  {
    icon: Brain,
    color: 'bg-violet-100 text-violet-600',
    title: 'AI-Assisted Diagnostics',
    desc: 'Intelligent analysis of patient symptoms and history to surface clinical insights that support evidence-based decision-making.',
  },
  {
    icon: ClipboardList,
    color: 'bg-cyan-100 text-cyan-700',
    title: 'Patient Management',
    desc: 'Centralized patient records, visit history, and clinical notes — all in one secure, organized workspace.',
  },
  {
    icon: BarChart3,
    color: 'bg-teal-100 text-teal-700',
    title: 'Clinical Analytics',
    desc: 'Data-driven insights across patient cohorts to identify trends and continuously improve care quality.',
  },
  {
    icon: ShieldCheck,
    color: 'bg-green-100 text-green-700',
    title: 'Secure & Compliant',
    desc: 'Role-based access control, end-to-end encryption, and comprehensive audit trails for sensitive health data.',
  },
];

const steps = [
  { num: '01', title: 'Input Patient Data',   desc: 'Enter symptoms, vitals, and clinical history through an intuitive guided interface.' },
  { num: '02', title: 'AI Analyzes',          desc: 'The platform processes inputs against a clinical knowledge base to generate structured insights.' },
  { num: '03', title: 'Review Insights',      desc: 'Clinicians review AI-generated findings alongside supporting evidence and reasoning.' },
  { num: '04', title: 'Take Action',          desc: 'Make informed decisions and document outcomes — all within the platform.' },
];

const pillars = [
  { icon: Cpu,      title: 'AI-Powered',       desc: 'Machine learning models trained on clinical data to assist diagnosis.' },
  { icon: Lock,     title: 'Secure by Design', desc: 'Your patient data is encrypted at rest and in transit.' },
  { icon: FileText, title: 'Structured Records', desc: 'Organized, searchable patient histories always at your fingertips.' },
];

const trustBadges = ['HIPAA-Aligned', 'End-to-End Encrypted', 'Role-Based Access', 'Full Audit Trails'];

function VideoModal({ onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl bg-white rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 z-10 text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-full p-1.5 transition-colors"
        >
          <X size={16} />
        </button>
        <div className="aspect-video bg-gradient-to-br from-cyan-50 to-teal-50 flex flex-col items-center justify-center gap-4">
          <div className="w-16 h-16 bg-primary-600 rounded-full flex items-center justify-center shadow-lg">
            <Activity size={28} className="text-white" />
          </div>
          <p className="text-slate-400 text-sm">Demo video coming soon</p>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const [showVideo, setShowVideo] = useState(false);

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-cyan-50/60 to-teal-50 pt-28 pb-24">
        {/* Soft decorative blobs */}
        <div className="absolute -top-40 -right-40 w-[600px] h-[600px] bg-teal-100/50 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-96 h-96 bg-cyan-100/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary-50/30 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          {/* Badge */}
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-xs font-semibold tracking-wide mb-8">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
            AI-Powered Clinical Intelligence
          </span>

          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold text-slate-900 leading-tight tracking-tight mb-6">
            Smarter Diagnoses,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary-600 to-teal-500">
              Better Outcomes
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-lg sm:text-xl text-slate-500 leading-relaxed mb-10">
            An intelligent healthcare platform that empowers clinicians with AI-assisted
            diagnostics, streamlined patient management, and actionable clinical insights.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/register" className="btn-primary text-base px-8 py-3.5">
              Get Started <ChevronRight size={18} />
            </Link>
            <button
              onClick={() => setShowVideo(true)}
              className="inline-flex items-center gap-2.5 px-8 py-3.5 text-base font-semibold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all duration-200"
            >
              <Play size={16} className="fill-slate-600" /> Watch Demo
            </button>
          </div>

          <div className="mt-14 flex flex-wrap items-center justify-center gap-6 text-sm text-slate-400">
            {trustBadges.map((b) => (
              <span key={b} className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-teal-500" /> {b}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Three pillars ─────────────────────────────────────────────────── */}
      <section className="bg-primary-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
          {pillars.map((p) => (
            <div key={p.title} className="flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
                <p.icon size={22} className="text-white" />
              </div>
              <p className="text-lg font-bold text-white">{p.title}</p>
              <p className="text-sm text-primary-100 max-w-xs">{p.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────────────────── */}
      <section id="features" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="text-sm font-semibold text-primary-600 uppercase tracking-widest">Platform Features</span>
            <h2 className="mt-3 text-4xl font-extrabold text-slate-900">Everything clinicians need</h2>
            <p className="mt-4 max-w-xl mx-auto text-slate-500">
              Built for the modern healthcare environment — powerful, intuitive, and secure.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f) => (
              <div key={f.title} className="card hover:shadow-md hover:border-slate-200 transition-all duration-200">
                <div className={`w-12 h-12 rounded-xl ${f.color} flex items-center justify-center mb-5`}>
                  <f.icon size={22} />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works ──────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="text-sm font-semibold text-primary-600 uppercase tracking-widest">Workflow</span>
            <h2 className="mt-3 text-4xl font-extrabold text-slate-900">How it works</h2>
            <p className="mt-4 max-w-xl mx-auto text-slate-500">
              From patient intake to clinical decision — CureSense streamlines every step of the diagnostic journey.
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <div className="space-y-8">
              {steps.map((s) => (
                <div key={s.num} className="flex gap-5">
                  <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center font-bold text-sm shadow-sm">
                    {s.num}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 mb-1">{s.title}</h3>
                    <p className="text-sm text-slate-500 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Video placeholder */}
            <div
              className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-cyan-50 to-teal-100 aspect-video shadow-lg border border-teal-100 cursor-pointer group"
              onClick={() => setShowVideo(true)}
            >
              <div className="absolute inset-0 opacity-30"
                style={{ backgroundImage: 'linear-gradient(#0891b2 1px,transparent 1px),linear-gradient(90deg,#0891b2 1px,transparent 1px)', backgroundSize: '40px 40px' }} />
              <div className="absolute inset-4 flex flex-col gap-3 opacity-30">
                <div className="h-6 bg-teal-400/40 rounded-lg w-2/3" />
                <div className="h-3 bg-teal-300/30 rounded w-full" />
                <div className="h-3 bg-teal-300/30 rounded w-4/5" />
                <div className="flex gap-3 mt-2">
                  <div className="h-16 bg-primary-400/40 rounded-xl flex-1" />
                  <div className="h-16 bg-teal-400/30 rounded-xl flex-1" />
                  <div className="h-16 bg-cyan-400/30 rounded-xl flex-1" />
                </div>
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-200 border border-teal-100">
                  <Play size={24} className="text-primary-600 fill-primary-600 ml-1" />
                </div>
                <span className="text-slate-600 text-sm font-medium">Watch how CureSense works</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── For Practitioners ─────────────────────────────────────────────── */}
      <section id="practitioners" className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="text-sm font-semibold text-primary-600 uppercase tracking-widest">For Practitioners</span>
            <h2 className="mt-3 text-4xl font-extrabold text-slate-900">Built for your role</h2>
            <p className="mt-4 max-w-xl mx-auto text-slate-500">
              Whether you're a clinician at the bedside or an administrator managing the system,
              CureSense has tools designed specifically for you.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Doctors */}
            <div className="rounded-2xl border border-primary-100 bg-gradient-to-br from-cyan-50 to-teal-50 p-8 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-primary-600 flex items-center justify-center mb-5 shadow-sm">
                <Stethoscope size={22} className="text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Doctors</h3>
              <ul className="space-y-2.5 mb-6">
                {[
                  'AI-assisted differential diagnosis support',
                  'Complete patient history at your fingertips',
                  'Evidence-based clinical recommendations',
                  'Appointment and follow-up management',
                  'Secure and structured clinical notes',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 size={15} className="text-primary-600 mt-0.5 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link to="/register" className="btn-primary text-sm inline-flex">
                Register as Doctor <ArrowRight size={15} />
              </Link>
            </div>

            {/* Administrators */}
            <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-cyan-50/30 p-8 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-slate-700 flex items-center justify-center mb-5 shadow-sm">
                <Users size={22} className="text-white" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Administrators</h3>
              <ul className="space-y-2.5 mb-6">
                {[
                  'User management and role assignment',
                  'Doctor account verification and approval',
                  'System-wide audit logs and activity history',
                  'Access control and permission management',
                  'Configuration and compliance oversight',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 size={15} className="text-slate-500 mt-0.5 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link to="/login" className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-800 text-white text-sm font-semibold rounded-xl hover:bg-slate-900 transition-colors">
                Admin Sign In <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats strip ───────────────────────────────────────────────────── */}
      <section className="bg-slate-50 border-y border-slate-100 py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { value: 'AI',     label: 'Symptom Analysis' },
            { value: '100%',   label: 'Encrypted Data' },
            { value: 'PMDC',   label: 'Verified Doctors' },
            { value: '24/7',   label: 'Platform Uptime' },
          ].map((s) => (
            <div key={s.label}>
              <p className="text-3xl font-extrabold text-primary-600 mb-1">{s.value}</p>
              <p className="text-sm text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────────── */}
      <section className="py-20 bg-gradient-to-br from-primary-600 to-primary-800 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10"
          style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '30px 30px' }} />
        <div className="absolute -top-20 -right-20 w-64 h-64 bg-white/10 rounded-full blur-2xl" />
        <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-teal-300/10 rounded-full blur-2xl" />

        <div className="relative max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-4xl font-extrabold text-white mb-4">
            Ready to transform your practice?
          </h2>
          <p className="text-primary-100 mb-8 text-lg">
            Join healthcare professionals using CureSense to deliver smarter, more confident care.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/register"
              className="inline-flex items-center gap-2 px-8 py-4 bg-white text-primary-700 font-bold rounded-xl hover:bg-primary-50 transition-colors text-base shadow-lg">
              Create Account <ChevronRight size={18} />
            </Link>
            <Link to="/login"
              className="inline-flex items-center gap-2 px-8 py-4 border-2 border-white/40 text-white font-bold rounded-xl hover:bg-white/10 transition-colors text-base">
              Sign In
            </Link>
          </div>
        </div>
      </section>

      <Footer />
      {showVideo && <VideoModal onClose={() => setShowVideo(false)} />}
    </div>
  );
}
