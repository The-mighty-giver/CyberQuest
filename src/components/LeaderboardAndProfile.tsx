import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Eye, EyeOff, KeyRound, Medal, Target, Trophy, XCircle } from 'lucide-react';
import { api } from '../api';
import type { Achievement, LeaderboardEntry, User } from '../types';

export const LeaderboardView: React.FC<{ currentUserId: string }> = ({ currentUserId }) => {
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  useEffect(() => {
    api.leaderboard().then((r) => setRows(r.leaderboard));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
          <Trophy className="w-5 h-5 text-amber-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Academy Leaderboard</h1>
          <p className="text-xs text-slate-400">Ranked by earned XP, completed missions, and accuracy</p>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-xs md:text-sm border-collapse">
          <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="py-3 px-4">Rank</th>
              <th className="py-3 px-4">Cadet</th>
              <th className="py-3 px-4">Level</th>
              <th className="py-3 px-4">XP</th>
              <th className="py-3 px-4">Missions</th>
              <th className="py-3 px-4">Success Rate</th>
              <th className="py-3 px-4">Badges</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {rows.map((r) => {
              const isMe = r.id === currentUserId;
              return (
                <tr key={r.id} className={isMe ? 'bg-cyan-500/10' : 'hover:bg-slate-800/30'}>
                  <td className="py-3 px-4 font-bold">
                    {r.rank === 1 ? '🥇 #1' : r.rank === 2 ? '🥈 #2' : r.rank === 3 ? '🥉 #3' : `#${r.rank}`}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-slate-950"
                        style={{ backgroundColor: r.avatar_color }}
                      >
                        {r.display_name.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <div className="font-bold text-white">
                          {r.display_name} {isMe && <span className="text-[10px] text-cyan-400">(You)</span>}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">@{r.username}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-purple-300 font-bold">Lv. {r.level}</td>
                  <td className="py-3 px-4 text-cyan-300 font-mono font-bold">{r.xp} XP</td>
                  <td className="py-3 px-4 text-emerald-300 font-semibold">{r.completedCount}</td>
                  <td className="py-3 px-4">{r.successRate}%</td>
                  <td className="py-3 px-4 text-amber-300 font-semibold">{r.badgeCount}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ProfileView: React.FC<{ user: User }> = () => {
  const [profile, setProfile] = useState<{
    user: User;
    achievements: Achievement[];
    stats: any;
    history: any[];
  } | null>(null);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    api.me().then(setProfile);
  }, []);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPw.length < 6) {
      setPwMsg({ type: 'err', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    setPwSaving(true);
    try {
      const res = await api.changePassword(currentPw, newPw);
      setPwMsg({ type: 'ok', text: res.message || 'Password updated!' });
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err: any) {
      setPwMsg({ type: 'err', text: err.message || 'Failed to update password' });
    } finally {
      setPwSaving(false);
    }
  };

  if (!profile) return <div className="p-8 text-center text-slate-400">Loading profile...</div>;

  const { user, achievements, stats, history } = profile;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-extrabold text-slate-950 shadow-lg"
            style={{ backgroundColor: user.avatar_color }}
          >
            {user.display_name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">{user.display_name}</h1>
            <div className="text-xs font-mono text-slate-400">
              @{user.username} • Role:{' '}
              <span className={user.role === 'ceo' ? 'text-[#EA6AA6] font-bold uppercase' : 'text-cyan-300 uppercase'}>
                {user.role === 'ceo' ? 'CEO' : user.role}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 rounded-xl bg-purple-500/15 border border-purple-500/40 text-center">
            <div className="text-[11px] text-purple-300">Level</div>
            <div className="text-xl font-extrabold text-white">{user.level}</div>
          </div>
          <div className="px-4 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/40 text-center">
            <div className="text-[11px] text-cyan-300">Total XP</div>
            <div className="text-xl font-extrabold text-white">{user.xp}</div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Completed Missions</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{stats.completedChallenges}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Total Submissions</div>
          <div className="text-2xl font-bold text-white mt-1">{stats.totalSubmissions}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Correct Flags</div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">{stats.correctSubmissions}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Success Rate</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{stats.successRate}%</div>
        </div>
      </div>

      {/* Achievements */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Medal className="w-4 h-4 text-amber-400" />
          Achievements &amp; Badges ({achievements.length})
        </div>
        {achievements.length === 0 ? (
          <div className="text-xs text-slate-500">Complete your first challenge to unlock badges!</div>
        ) : (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
            {achievements.map((a) => (
              <div key={a.badge_key} className="p-3.5 rounded-xl bg-slate-950 border border-amber-500/30 flex items-start gap-3">
                <Award className="w-6 h-6 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-white">{a.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{a.description}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Change Password */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <KeyRound className="w-4 h-4 text-[#1E8BFF]" />
          Account Security — Change Password
        </div>
        <form onSubmit={handleChangePassword} className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">Current Password</label>
            <div className="relative">
              <input
                type={showCurrent ? 'text' : 'password'}
                required
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-3 pr-9 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-[#1E8BFF]"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">New Password</label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                required
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full pl-3 pr-9 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-[#1E8BFF]"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                {showNew ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-300 font-semibold mb-1">Confirm New Password</label>
            <input
              type={showNew ? 'text' : 'password'}
              required
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-[#1E8BFF]"
            />
          </div>
          <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
            {pwMsg ? (
              <span className={`text-xs font-semibold ${pwMsg.type === 'ok' ? 'text-[#22B573]' : 'text-[#EA6AA6]'}`}>
                {pwMsg.text}
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">Use a strong password with at least 6 characters.</span>
            )}
            <button
              type="submit"
              disabled={pwSaving}
              className="px-4 py-2 rounded-xl bg-[#1E8BFF] hover:brightness-110 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      {/* Challenge History */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Target className="w-4 h-4 text-cyan-400" />
          Challenge Submission History
        </div>
        {history.length === 0 ? (
          <div className="text-xs text-slate-500">No submissions recorded yet.</div>
        ) : (
          <div className="space-y-2 text-xs">
            {history.map((h) => (
              <div key={h.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-white">{h.challenge_title}</div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {h.submitted_value} • Attempt #{h.attempt_number} • {new Date(h.submitted_at).toLocaleString()}
                  </div>
                </div>
                {h.is_correct ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> +{h.xp_awarded} XP
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 font-bold">
                    <XCircle className="w-3.5 h-3.5" /> Incorrect
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
