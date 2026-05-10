import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Eye, EyeOff, AlertCircle, Stethoscope, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLES = [
  { id: 'doctor', label: 'Doctor', icon: Stethoscope, desc: 'Clinical portal' },
  { id: 'admin', label: 'Administrator', icon: ShieldCheck, desc: 'Management portal' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState('doctor');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  const validate = () => {
    const e = {};
    if (!email) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Enter a valid email';
    if (!password) e.password = 'Password is required';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError('');
    try {
      const user = await login(email, password);
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'doctor') navigate('/doctor/dashboard');
      else setError('This portal is for doctors and administrators only.');
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors) {
        const fieldErrors = Object.values(data.errors).flat().join(' · ');
        setError(`Validation: ${fieldErrors}`);
      } else {
        setError(data?.message || 'Invalid credentials. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* ── Left panel — branding ── */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-3/5 bg-gradient-to-br from-slate-900 via-primary-900 to-slate-900 flex-col justify-between p-12 relative overflow-hidden">
        {/* Decorative blobs */}
        <div className="absolute top-0 left-0 w-96 h-96 bg-primary-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Logo */}
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="w-11 h-11 bg-primary-600 rounded-xl flex items-center justify-center">
              <Activity size={24} className="text-white" />
            </div>
            <span className="text-2xl font-bold text-white">CureSense</span>
          </Link>
        </div>

        {/* Hero text */}
        <div className="relative z-10">
          <h1 className="text-5xl font-extrabold text-white leading-tight mb-5">
            AI-powered<br />clinical intelligence<br />for healthcare
          </h1>
          <p className="text-slate-400 text-lg leading-relaxed max-w-md">
            Access patient records, AI-generated diagnoses, and clinical insights — all in one secure platform built for modern healthcare professionals.
          </p>

          {/* Feature pills */}
          <div className="flex flex-wrap gap-3 mt-8">
            {['Symptom Analysis', 'Medical Imaging', 'EHR Management', 'Smart Diagnostics'].map((f) => (
              <span key={f} className="px-4 py-2 bg-white/10 text-white/80 text-sm rounded-full border border-white/10">
                {f}
              </span>
            ))}
          </div>
        </div>

        {/* Bottom note */}
        <p className="relative z-10 text-slate-500 text-xs">
          This system is for authorized healthcare professionals only. All activity is monitored.
        </p>
      </div>

      {/* ── Right panel — form ── */}
      <div className="w-full lg:w-1/2 xl:w-2/5 flex items-center justify-center bg-white px-8 py-12">
        <div className="w-full max-w-md">
          {/* Mobile logo (shown only below lg) */}
          <div className="flex items-center gap-2 mb-10 lg:hidden">
            <div className="w-9 h-9 bg-primary-600 rounded-xl flex items-center justify-center">
              <Activity size={20} className="text-white" />
            </div>
            <span className="text-xl font-bold text-slate-900">CureSense</span>
          </div>

          <h2 className="text-3xl font-bold text-slate-900 mb-1">Welcome back</h2>
          <p className="text-slate-500 mb-8">Sign in to access your dashboard</p>

          {/* Role selector */}
          <div className="grid grid-cols-2 gap-3 mb-7">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRole(r.id)}
                className={`flex items-center gap-3 p-4 rounded-xl border-2 text-left transition-all duration-200 ${
                  role === r.id
                    ? 'border-primary-600 bg-primary-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  role === r.id ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-500'
                }`}>
                  <r.icon size={17} />
                </div>
                <div>
                  <p className={`text-sm font-semibold ${role === r.id ? 'text-primary-700' : 'text-slate-700'}`}>
                    {r.label}
                  </p>
                  <p className="text-xs text-slate-400">{r.desc}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Error banner */}
          {error && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm mb-5">
              <AlertCircle size={16} className="flex-shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Email address</label>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setErrors((p) => ({ ...p, email: '' })); }}
                placeholder="you@hospital.com"
                className={`input-field ${errors.email ? 'border-red-400 focus:ring-red-400' : ''}`}
              />
              {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs text-primary-600 hover:text-primary-700 font-medium">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setErrors((p) => ({ ...p, password: '' })); }}
                  placeholder="••••••••"
                  className={`input-field pr-11 ${errors.password ? 'border-red-400 focus:ring-red-400' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-md"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Signing in…
                </span>
              ) : 'Sign In'}
            </button>
          </form>

          {role === 'doctor' ? (
            <p className="text-center text-sm text-slate-500 mt-6">
              Don't have an account?{' '}
              <Link to="/register" className="text-primary-600 font-semibold hover:text-primary-700">
                Register
              </Link>
            </p>
          ) : (
            <p className="text-center text-sm text-slate-400 mt-6">
              Administrator accounts are provisioned by your system administrator.
            </p>
          )}

          <p className="text-center text-xs text-slate-400 mt-6 pt-6 border-t border-slate-100">
            Authorized healthcare professionals only.
          </p>
        </div>
      </div>
    </div>
  );
}
