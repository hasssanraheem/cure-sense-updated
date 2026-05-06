import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity, Eye, EyeOff, AlertCircle,
  Stethoscope, ShieldCheck, CheckCircle2, ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const ROLES = [
  { id: 'doctor', label: 'Doctor', icon: Stethoscope, desc: 'Clinical portal — requires admin approval' },
  { id: 'admin', label: 'Administrator', icon: ShieldCheck, desc: 'Management portal' },
];

const SPECIALIZATIONS = [
  'General Physician', 'Cardiologist', 'Dermatologist', 'Endocrinologist',
  'ENT Specialist', 'Gastroenterologist', 'General Surgeon', 'Gynecologist',
  'Hematologist', 'Nephrologist', 'Neurologist', 'Oncologist',
  'Ophthalmologist', 'Orthopedic Surgeon', 'Pediatrician', 'Psychiatrist',
  'Pulmonologist', 'Radiologist', 'Rheumatologist', 'Urologist', 'Other',
];

const PAKISTAN_CITIES = [
  'Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad',
  'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Hyderabad',
  'Gujranwala', 'Bahawalpur', 'Sargodha', 'Abbottabad', 'Sukkur',
  'Larkana', 'Sheikhupura', 'Mardan', 'Gujrat', 'Rahim Yar Khan', 'Other',
];

// ── Field components ──────────────────────────────────────────────────────────
function Field({ label, error, children, required }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

function SelectField({ value, onChange, options, placeholder, error }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`input-field appearance-none pr-10 ${!value ? 'text-slate-400' : ''} ${error ? 'border-red-400 focus:ring-red-400' : ''}`}
      >
        <option value="" disabled>{placeholder}</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
    </div>
  );
}

// ── Step indicator ────────────────────────────────────────────────────────────
function StepDots({ total, current }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-6">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className={`rounded-full transition-all duration-200 ${
          i === current ? 'w-6 h-2 bg-primary-600' : i < current ? 'w-2 h-2 bg-primary-300' : 'w-2 h-2 bg-slate-200'
        }`} />
      ))}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState('doctor');
  const [step, setStep] = useState(0); // 0 = account, 1 = doctor details (doctor only)
  const totalSteps = role === 'doctor' ? 2 : 1;

  const [form, setForm] = useState({
    // Account
    firstName: '', lastName: '', email: '',
    password: '', confirmPassword: '',
    // Doctor identity
    pmdcNumber: '', specialization: '', qualification: '',
    experience: '', hospitalName: '', hospitalCity: '', hospitalAddress: '',
  });
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);

  const set = (key, val) => {
    setForm((f) => ({ ...f, [key]: val }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  // ── Validation per step ────────────────────────────────────────────────────
  const validateStep0 = () => {
    const e = {};
    if (!form.firstName.trim()) e.firstName = 'Required';
    if (!form.lastName.trim()) e.lastName = 'Required';
    if (!form.email) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Enter a valid email';
    if (!form.password) e.password = 'Password is required';
    else if (form.password.length < 8) e.password = 'Min. 8 characters';
    if (!form.confirmPassword) e.confirmPassword = 'Required';
    else if (form.password !== form.confirmPassword) e.confirmPassword = 'Passwords do not match';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const validateStep1 = () => {
    const e = {};
    if (!form.pmdcNumber.trim()) e.pmdcNumber = 'PMDC number is required';
    if (!form.specialization) e.specialization = 'Please select a specialization';
    if (!form.qualification.trim()) e.qualification = 'Qualification is required';
    if (!form.hospitalName.trim()) e.hospitalName = 'Hospital name is required';
    if (!form.hospitalCity) e.hospitalCity = 'Please select a city';
    if (form.experience !== '' && (isNaN(form.experience) || Number(form.experience) < 0))
      e.experience = 'Enter a valid number';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handleNext = () => {
    if (validateStep0()) setStep(1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const valid = role === 'doctor' ? validateStep1() : validateStep0();
    if (!valid) return;
    setLoading(true);
    setError('');
    try {
      const profile = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
      };
      if (role === 'doctor') {
        Object.assign(profile, {
          pmdcNumber: form.pmdcNumber.trim(),
          specialization: form.specialization,
          qualification: form.qualification.trim(),
          ...(form.experience !== '' && { experience: Number(form.experience) }),
          hospital: {
            name: form.hospitalName.trim(),
            city: form.hospitalCity,
            address: form.hospitalAddress.trim() || undefined,
          },
        });
      }
      const user = await register({
        email: form.email,
        password: form.password,
        confirmPassword: form.confirmPassword,
        role,
        profile,
      });
      if (role === 'doctor') {
        setDone(true);
      } else {
        navigate('/admin/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Pending approval screen ───────────────────────────────────────────────
  if (done) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-primary-900 to-slate-900 flex items-center justify-center p-4">
        <div className="relative w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-2xl p-10 text-center">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 size={32} className="text-amber-500" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Account Submitted!</h2>
            <p className="text-slate-500 text-sm mb-2">
              Your doctor account has been created and is pending admin verification.
            </p>
            <p className="text-slate-500 text-sm mb-8">
              An administrator will review your PMDC credentials and approve your account. You'll be able to sign in once approved.
            </p>
            <Link to="/login" className="btn-primary text-sm px-8 py-3">
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Form wrapper ──────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-primary-900 to-slate-900 flex items-center justify-center p-4 py-12">
      <div className="absolute top-0 left-0 w-96 h-96 bg-primary-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-lg">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center">
              <Activity size={22} className="text-white" />
            </div>
            <span className="text-2xl font-bold text-white">CureSense</span>
          </Link>
          <p className="text-slate-400 text-sm mt-2">Create your practitioner account</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h1 className="text-2xl font-bold text-slate-900 mb-1">Create account</h1>
          <p className="text-slate-500 text-sm mb-5">Join the CureSense platform</p>

          {/* Role selector — only shown on step 0 */}
          {step === 0 && (
            <div className="grid grid-cols-2 gap-3 mb-6">
              {ROLES.map((r) => (
                <button key={r.id} type="button" onClick={() => setRole(r.id)}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border-2 text-left transition-all duration-200 ${
                    role === r.id ? 'border-primary-600 bg-primary-50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    role === r.id ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}>
                    <r.icon size={16} />
                  </div>
                  <div>
                    <p className={`text-sm font-semibold ${role === r.id ? 'text-primary-700' : 'text-slate-700'}`}>{r.label}</p>
                    <p className="text-xs text-slate-400 leading-tight mt-0.5">{r.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Step indicator for doctor */}
          {role === 'doctor' && totalSteps > 1 && (
            <StepDots total={totalSteps} current={step} />
          )}

          {/* Error banner */}
          {error && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm mb-5">
              <AlertCircle size={16} className="flex-shrink-0" /> {error}
            </div>
          )}

          {/* ── Step 0: Account details ── */}
          {step === 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="First Name" error={errors.firstName} required>
                  <input type="text" value={form.firstName} onChange={(e) => set('firstName', e.target.value)}
                    placeholder="John"
                    className={`input-field ${errors.firstName ? 'border-red-400 focus:ring-red-400' : ''}`} />
                </Field>
                <Field label="Last Name" error={errors.lastName} required>
                  <input type="text" value={form.lastName} onChange={(e) => set('lastName', e.target.value)}
                    placeholder="Smith"
                    className={`input-field ${errors.lastName ? 'border-red-400 focus:ring-red-400' : ''}`} />
                </Field>
              </div>

              <Field label="Email address" error={errors.email} required>
                <input type="email" autoComplete="email" value={form.email}
                  onChange={(e) => set('email', e.target.value)} placeholder="you@hospital.com"
                  className={`input-field ${errors.email ? 'border-red-400 focus:ring-red-400' : ''}`} />
              </Field>

              <Field label="Password" error={errors.password} required>
                <div className="relative">
                  <input type={showPass ? 'text' : 'password'} autoComplete="new-password"
                    value={form.password} onChange={(e) => set('password', e.target.value)}
                    placeholder="Min. 8 characters"
                    className={`input-field pr-11 ${errors.password ? 'border-red-400 focus:ring-red-400' : ''}`} />
                  <button type="button" onClick={() => setShowPass(!showPass)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </Field>

              <Field label="Confirm Password" error={errors.confirmPassword} required>
                <div className="relative">
                  <input type={showConfirm ? 'text' : 'password'} autoComplete="new-password"
                    value={form.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)}
                    placeholder="Re-enter password"
                    className={`input-field pr-11 ${errors.confirmPassword ? 'border-red-400 focus:ring-red-400' : ''}`} />
                  <button type="button" onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </Field>

              {role === 'doctor' ? (
                <button type="button" onClick={handleNext}
                  className="btn-primary w-full py-3.5 mt-2">
                  Continue to Verification →
                </button>
              ) : (
                <form onSubmit={handleSubmit}>
                  <button type="submit" disabled={loading}
                    className="btn-primary w-full py-3.5 disabled:opacity-60 disabled:cursor-not-allowed mt-2">
                    {loading ? (
                      <span className="flex items-center justify-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        Creating account…
                      </span>
                    ) : 'Create Account'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* ── Step 1: Doctor verification ── */}
          {step === 1 && role === 'doctor' && (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 text-sm text-blue-700 mb-2">
                <strong>Identity Verification</strong> — Your details will be reviewed by an admin before account activation.
              </div>

              {/* PMDC */}
              <Field label="PMDC Registration Number" error={errors.pmdcNumber} required>
                <input type="text" value={form.pmdcNumber}
                  onChange={(e) => set('pmdcNumber', e.target.value)}
                  placeholder="e.g. PMDC-12345"
                  className={`input-field ${errors.pmdcNumber ? 'border-red-400 focus:ring-red-400' : ''}`} />
              </Field>

              {/* Specialization */}
              <Field label="Specialization" error={errors.specialization} required>
                <SelectField value={form.specialization} onChange={(v) => set('specialization', v)}
                  options={SPECIALIZATIONS} placeholder="Select specialization"
                  error={errors.specialization} />
              </Field>

              {/* Qualification + Experience */}
              <div className="grid grid-cols-2 gap-3">
                <Field label="Qualification" error={errors.qualification} required>
                  <input type="text" value={form.qualification}
                    onChange={(e) => set('qualification', e.target.value)}
                    placeholder="e.g. MBBS, FCPS"
                    className={`input-field ${errors.qualification ? 'border-red-400 focus:ring-red-400' : ''}`} />
                </Field>
                <Field label="Experience (years)" error={errors.experience}>
                  <input type="number" min="0" max="60" value={form.experience}
                    onChange={(e) => set('experience', e.target.value)}
                    placeholder="e.g. 5"
                    className={`input-field ${errors.experience ? 'border-red-400 focus:ring-red-400' : ''}`} />
                </Field>
              </div>

              {/* Hospital name */}
              <Field label="Current Hospital / Clinic" error={errors.hospitalName} required>
                <input type="text" value={form.hospitalName}
                  onChange={(e) => set('hospitalName', e.target.value)}
                  placeholder="e.g. Aga Khan University Hospital"
                  className={`input-field ${errors.hospitalName ? 'border-red-400 focus:ring-red-400' : ''}`} />
              </Field>

              {/* City */}
              <Field label="City" error={errors.hospitalCity} required>
                <SelectField value={form.hospitalCity} onChange={(v) => set('hospitalCity', v)}
                  options={PAKISTAN_CITIES} placeholder="Select city"
                  error={errors.hospitalCity} />
              </Field>

              {/* Hospital address (optional) */}
              <Field label="Hospital Address (optional)">
                <input type="text" value={form.hospitalAddress}
                  onChange={(e) => set('hospitalAddress', e.target.value)}
                  placeholder="Street address"
                  className="input-field" />
              </Field>

              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => { setStep(0); setError(''); }}
                  className="btn-outline flex-1 py-3.5">
                  ← Back
                </button>
                <button type="submit" disabled={loading}
                  className="btn-primary flex-1 py-3.5 disabled:opacity-60 disabled:cursor-not-allowed">
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      Submitting…
                    </span>
                  ) : 'Submit Registration'}
                </button>
              </div>
            </form>
          )}

          <div className="text-center text-sm text-slate-500 mt-5 border-t border-slate-100 pt-4">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 font-semibold hover:text-primary-700">Sign in</Link>
          </div>
        </div>

        <p className="text-center mt-6">
          <Link to="/" className="text-sm text-slate-400 hover:text-slate-300 transition-colors">
            ← Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}
