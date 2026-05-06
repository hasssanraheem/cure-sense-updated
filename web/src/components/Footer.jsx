import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, Shield, Heart } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                <Activity size={18} className="text-white" />
              </div>
              <span className="text-xl font-bold text-white">CureSense</span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              An AI-powered clinical intelligence platform designed to support healthcare
              professionals with smarter diagnostics and streamlined patient management.
            </p>
            <div className="flex items-center gap-1.5 mt-4 text-xs text-slate-500">
              <Shield size={13} />
              <span>HIPAA-aligned &amp; Secure</span>
            </div>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Platform</h4>
            <ul className="space-y-2.5 text-sm">
              <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
              <li><a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a></li>
              <li><a href="#practitioners" className="hover:text-white transition-colors">For Practitioners</a></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Login</Link></li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-4">Legal</h4>
            <ul className="space-y-2.5 text-sm">
              <li><span className="cursor-default">Privacy Policy</span></li>
              <li><span className="cursor-default">Terms of Service</span></li>
              <li><span className="cursor-default">Data Security</span></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 mt-10 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} CureSense. All rights reserved.</p>
          <p className="flex items-center gap-1">
            Built with <Heart size={11} className="text-red-400 fill-red-400 mx-0.5" /> for better healthcare
          </p>
        </div>
      </div>
    </footer>
  );
}
