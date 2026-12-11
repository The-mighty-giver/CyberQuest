import React, { useState } from 'react';
import { Terminal, Lock, Eye, EyeOff } from 'lucide-react';
import { api, setToken } from '../api';
import type { User } from '../types';

interface Props {
  onAuthenticated: (user: User) => void;
}

export const AuthScreen: React.FC<Props> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login(username, password)
          : await api.register(username, password, displayName || username);
      setToken(res.token);
      onAuthenticated(res.user);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bt-circuit-bg text-[#F4F7FC] flex items-center justify-center p-4 relative overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, rgba(30,139,255,0.18), transparent 45%), radial-gradient(circle at 80% 80%, rgba(163,25,91,0.18), transparent 45%)',
        }}
      />

      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-6 relative z-10">
        {/* Left Hero */}
        <div className="bg-[#0B1533]/92 border border-[#5B6785]/40 rounded-2xl p-7 flex flex-col justify-between backdrop-blur shadow-2xl">
          <div>
            <div className="mb-4">
              <img
                src="/brand/logo-dark.svg"
                alt="BotTactix"
                className="h-14 w-auto object-contain"
              />
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1E8BFF]/15 border border-[#1E8BFF]/40 text-[#1E8BFF] text-xs font-bold mb-4">
              <img src="/brand/cube-icon.svg" alt="" className="w-4 h-4" />
              CyberQuest CTF &amp; Digital Forensics Lab
            </div>

            <p className="text-[#F4F7FC]/85 text-sm leading-relaxed mb-5">
              Investigate real digital evidence inside a safe, browser-based Kali Linux virtual terminal. Built for kids,
              teens, youth, and instructors.
            </p>

            {/* BotTactix Divisions */}
            <div className="grid grid-cols-3 gap-2 mb-5">
              <div className="bg-[#070E24]/80 border border-[#FF8A1F]/40 rounded-xl p-2 flex items-center justify-center">
                <img src="/brand/division-kids.svg" alt="BotTactix Kids" className="h-6 w-auto" />
              </div>
              <div className="bg-[#070E24]/80 border border-[#22B573]/40 rounded-xl p-2 flex items-center justify-center">
                <img src="/brand/division-teens.svg" alt="BotTactix Teens" className="h-6 w-auto" />
              </div>
              <div className="bg-[#070E24]/80 border border-[#EA6AA6]/40 rounded-xl p-2 flex items-center justify-center">
                <img src="/brand/division-youth.svg" alt="BotTactix Youth" className="h-6 w-auto" />
              </div>
            </div>

            <div className="space-y-2.5 text-xs text-[#F4F7FC]/90">
              <div className="flex items-start gap-2.5 bg-[#070E24]/75 border border-[#5B6785]/35 rounded-xl p-3">
                <Terminal className="w-4 h-4 text-[#22B573] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">25+ Real Forensic Tools</div>
                  <div className="text-[#F4F7FC]/65">exiftool, strings, xxd, binwalk, tshark, Wireshark GUI, volatility, fls, icat</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 bg-[#070E24]/75 border border-[#5B6785]/35 rounded-xl p-3">
                <Lock className="w-4 h-4 text-[#FF8A1F] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white">Zero-Risk Evidence Sandbox</div>
                  <div className="text-[#F4F7FC]/65">Uploaded binaries &amp; scripts are never executed — pure virtual static analysis</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="bg-[#0B1533]/95 border border-[#5B6785]/40 rounded-2xl p-7 backdrop-blur flex flex-col justify-center shadow-2xl">
          <div className="flex items-center gap-3 mb-5">
            <img src="/brand/app-icon-dark.svg" alt="BotTactix Icon" className="w-10 h-10 rounded-xl shadow" />
            <div>
              <h2 className="text-lg font-bold text-white leading-tight">Mission Control Access</h2>
              <p className="text-xs text-[#F4F7FC]/65">Sign in to launch your forensics terminal</p>
            </div>
          </div>

          <div className="flex bg-[#070E24] p-1 rounded-xl border border-[#5B6785]/35 mb-6">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition cursor-pointer ${
                mode === 'login' ? 'bg-[#1E8BFF] text-white shadow' : 'text-[#F4F7FC]/60 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition cursor-pointer ${
                mode === 'register' ? 'bg-[#1E8BFF] text-white shadow' : 'text-[#F4F7FC]/60 hover:text-white'
              }`}
            >
              Student Sign Up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#F4F7FC]/80 mb-1.5">Username or Full Name</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username or full name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#070E24] border border-[#5B6785]/50 text-sm text-white focus:outline-none focus:border-[#1E8BFF]"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-[#F4F7FC]/80 mb-1.5">Display Name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Alex Rivera"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070E24] border border-[#5B6785]/50 text-sm text-white focus:outline-none focus:border-[#1E8BFF]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#F4F7FC]/80 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#070E24] border border-[#5B6785]/50 text-sm text-white focus:outline-none focus:border-[#1E8BFF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#F4F7FC]/60 hover:text-white cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#A3195B]/20 border border-[#EA6AA6]/50 text-[#EA6AA6] text-xs">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1E8BFF] to-[#0F6FDB] hover:brightness-110 text-white font-bold text-sm shadow-lg shadow-[#1E8BFF]/25 transition cursor-pointer disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : mode === 'login' ? 'Launch BotTactix CyberQuest' : 'Create Student Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
