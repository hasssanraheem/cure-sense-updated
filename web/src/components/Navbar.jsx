import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinks = [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'For Practitioners', href: '#practitioners' },
  ];

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
      scrolled ? 'bg-white/95 backdrop-blur shadow-sm border-b border-slate-100' : 'bg-white/80 backdrop-blur border-b border-slate-100'
    }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
              <Activity size={18} className="text-white" />
            </div>
            <span className="text-xl font-bold text-slate-900">CureSense</span>
          </Link>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((l) => (
              <a key={l.label} href={l.href}
                className="text-sm font-medium text-slate-600 hover:text-primary-600 transition-colors">
                {l.label}
              </a>
            ))}
          </div>

          {/* CTA */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                <span className="text-sm text-slate-500">
                  {user.profile?.firstName || user.email}
                </span>
                <Link
                  to={user.role === 'admin' ? '/admin/dashboard' : '/doctor/dashboard'}
                  className="text-sm font-semibold text-primary-600 hover:text-primary-700"
                >
                  Dashboard
                </Link>
                <button onClick={handleLogout}
                  className="btn-outline text-sm px-4 py-2">
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link to="/register" className="text-sm font-semibold text-slate-600 hover:text-primary-600 transition-colors">
                  Register
                </Link>
                <Link to="/login" className="btn-primary text-sm px-5 py-2.5">
                  Login
                </Link>
              </>
            )}
          </div>

          {/* Mobile menu button */}
          <button className="md:hidden p-2 text-slate-600" onClick={() => setOpen(!open)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="md:hidden bg-white border-t border-slate-100 px-4 py-4 space-y-3">
          {navLinks.map((l) => (
            <a key={l.label} href={l.href}
              onClick={() => setOpen(false)}
              className="block text-sm font-medium text-slate-700 hover:text-primary-600 py-2">
              {l.label}
            </a>
          ))}
          {user ? (
            <button onClick={handleLogout} className="btn-outline w-full mt-2 text-sm">
              Sign Out
            </button>
          ) : (
            <Link to="/login" onClick={() => setOpen(false)} className="btn-primary w-full mt-2 text-sm">
              Practitioner Login
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
