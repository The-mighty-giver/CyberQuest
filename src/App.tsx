import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Compass,
  Crown,
  FileText,
  LogOut,
  Search,
  Shield,
  Terminal,
  Trophy,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { api, getToken, setToken } from './api';
import { CATEGORIES, DIFFICULTIES } from './types';
import type { Challenge, User } from './types';
import { AuthScreen } from './components/AuthScreen';
import { StudentWorkspace } from './components/StudentWorkspace';
import { InstructorStudio } from './components/InstructorStudio';
import { LeaderboardView, ProfileView } from './components/LeaderboardAndProfile';
import { ToolsView } from './components/ToolsView';

type Page = 'missions' | 'workspace' | 'instructor' | 'tools' | 'leaderboard' | 'profile';

const DIFF_BADGE: Record<string, string> = {
  Beginner: 'bg-[#22B573]/15 text-[#22B573] border-[#22B573]/40',
  Easy: 'bg-[#1E8BFF]/15 text-[#1E8BFF] border-[#1E8BFF]/40',
  Medium: 'bg-[#FF8A1F]/15 text-[#FF8A1F] border-[#FF8A1F]/40',
  Hard: 'bg-[#A3195B]/20 text-[#EA6AA6] border-[#EA6AA6]/40',
  Expert: 'bg-[#A3195B]/30 text-[#EA6AA6] border-[#EA6AA6]/60',
};

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [page, setPage] = useState<Page>('missions');
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedDifficulty, setSelectedDifficulty] = useState('ALL');

  const loadMissions = async () => {
    try {
      const res = await api.getChallenges();
      setChallenges(res.challenges);
    } catch {}
  };

  useEffect(() => {
    const tok = getToken();
    if (!tok) {
      setAuthChecking(false);
      return;
    }
    api
      .me()
      .then((res) => {
        setUser(res.user);
        if (res.user.role === 'instructor' || res.user.role === 'ceo') {
          setPage('instructor');
        }
        loadMissions();
      })
      .catch(() => {
        setToken(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  const handleAuthenticated = (u: User) => {
    setUser(u);
    setPage(u.role === 'instructor' || u.role === 'ceo' ? 'instructor' : 'missions');
    loadMissions();
  };

  const confirmLogout = () => {
    setShowLogoutConfirm(false);
    setToken(null);
    setUser(null);
    setActiveChallengeId(null);
    setPage('missions');
  };

  const openChallenge = (id: string) => {
    setActiveChallengeId(id);
    setPage('workspace');
  };

  const filteredChallenges = useMemo(() => {
    return challenges.filter((c) => {
      if (selectedCategory !== 'ALL' && c.category !== selectedCategory) return false;
      if (selectedDifficulty !== 'ALL' && c.difficulty !== selectedDifficulty) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [challenges, selectedCategory, selectedDifficulty, searchQuery]);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#0B1533] text-[#F4F7FC] flex items-center justify-center gap-3 text-sm">
        <img src="/brand/cube-icon.svg" alt="BotTactix" className="w-7 h-7 animate-pulse" />
        Initializing BotTactix CyberQuest...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const completedCount = challenges.filter((c) => c.progress?.status === 'completed').length;
  const isStaff = user.role === 'instructor' || user.role === 'ceo';
  const isCeo = user.role === 'ceo';

  return (
    <div className="min-h-screen bg-[#0B1533] text-[#F4F7FC] flex flex-col">
      {/* Top Navbar */}
      <header className="h-16 border-b border-[#5B6785]/35 bg-[#070E24]/95 backdrop-blur sticky top-0 z-40">
        <div className="max-w-[1700px] mx-auto h-full px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <button
              onClick={() => { setPage('missions'); loadMissions(); }}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <img src="/brand/app-icon-dark.svg" alt="BotTactix" className="w-9 h-9 rounded-xl shadow-md shadow-[#1E8BFF]/20" />
              <div className="text-left">
                <img src="/brand/logo-notags-dark.svg" alt="BotTactix" className="h-4 w-auto" />
                <div className="text-[10px] text-[#1E8BFF] font-bold tracking-wide mt-0.5">CYBERQUEST FORENSICS</div>
              </div>
            </button>

            <nav className="hidden md:flex items-center gap-1">
              <button
                onClick={() => { setPage('missions'); loadMissions(); }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  page === 'missions' || page === 'workspace'
                    ? 'bg-[#1E8BFF]/20 text-[#1E8BFF] border border-[#1E8BFF]/40'
                    : 'text-[#F4F7FC]/80 hover:bg-[#101D42]'
                }`}
              >
                <Compass className="w-4 h-4" />
                Missions
              </button>

              {isStaff && (
                <button
                  onClick={() => setPage('instructor')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                    page === 'instructor'
                      ? isCeo
                        ? 'bg-[#A3195B]/25 text-[#EA6AA6] border border-[#EA6AA6]/40'
                        : 'bg-[#FF8A1F]/20 text-[#FF8A1F] border border-[#FF8A1F]/40'
                      : 'text-[#F4F7FC]/80 hover:bg-[#101D42]'
                  }`}
                >
                  {isCeo ? <Crown className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                  {isCeo ? 'CEO Studio' : 'Instructor Studio'}
                </button>
              )}

              <button
                onClick={() => setPage('tools')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  page === 'tools'
                    ? 'bg-[#1E8BFF]/20 text-[#1E8BFF] border border-[#1E8BFF]/40'
                    : 'text-[#F4F7FC]/80 hover:bg-[#101D42]'
                }`}
              >
                <Wrench className="w-4 h-4" />
                Tools
              </button>

              <button
                onClick={() => setPage('leaderboard')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  page === 'leaderboard'
                    ? 'bg-[#22B573]/20 text-[#22B573] border border-[#22B573]/40'
                    : 'text-[#F4F7FC]/80 hover:bg-[#101D42]'
                }`}
              >
                <Trophy className="w-4 h-4" />
                Leaderboard
              </button>

              <button
                onClick={() => setPage('profile')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                  page === 'profile'
                    ? 'bg-[#A3195B]/25 text-[#EA6AA6] border border-[#EA6AA6]/40'
                    : 'text-[#F4F7FC]/80 hover:bg-[#101D42]'
                }`}
              >
                <UserIcon className="w-4 h-4" />
                Profile
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user.role === 'student' && (
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#101D42] border border-[#5B6785]/40 text-xs">
                <Award className="w-4 h-4 text-[#FF8A1F]" />
                <span className="font-bold text-white">Lv. {user.level}</span>
                <span className="text-[#1E8BFF] font-mono font-bold">{user.xp} XP</span>
              </div>
            )}

            <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-[#101D42] border border-[#5B6785]/40">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold text-slate-950"
                style={{ backgroundColor: user.avatar_color }}
              >
                {user.display_name.slice(0, 1).toUpperCase()}
              </span>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold text-white leading-none">{user.display_name}</div>
                <div className={`text-[10px] font-bold uppercase ${isCeo ? 'text-[#EA6AA6]' : 'text-[#5B6785]'}`}>
                  {isCeo ? 'CEO' : user.role}
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowLogoutConfirm(true)}
              title="Sign Out"
              className="p-2 rounded-xl bg-[#101D42] hover:bg-[#A3195B]/30 border border-[#5B6785]/40 text-[#F4F7FC]/70 hover:text-[#EA6AA6] cursor-pointer transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Nav Strip */}
      <div className="flex md:hidden border-b border-[#5B6785]/35 bg-[#070E24] px-2 py-1.5 gap-1 overflow-x-auto">
        <button
          onClick={() => { setPage('missions'); loadMissions(); }}
          className={`px-3 py-1 rounded-lg text-xs font-semibold ${page === 'missions' ? 'bg-[#1E8BFF] text-white' : 'text-[#F4F7FC]/70'}`}
        >
          Missions
        </button>
        {isStaff && (
          <button
            onClick={() => setPage('instructor')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold ${page === 'instructor' ? 'bg-[#FF8A1F] text-slate-950' : 'text-[#F4F7FC]/70'}`}
          >
            {isCeo ? 'CEO' : 'Instructor'}
          </button>
        )}
        <button
          onClick={() => setPage('tools')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold ${page === 'tools' ? 'bg-[#1E8BFF] text-white' : 'text-[#F4F7FC]/70'}`}
        >
          Tools
        </button>
        <button
          onClick={() => setPage('leaderboard')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold ${page === 'leaderboard' ? 'bg-[#22B573] text-white' : 'text-[#F4F7FC]/70'}`}
        >
          Leaderboard
        </button>
        <button
          onClick={() => setPage('profile')}
          className={`px-3 py-1 rounded-lg text-xs font-semibold ${page === 'profile' ? 'bg-[#A3195B] text-white' : 'text-[#F4F7FC]/70'}`}
        >
          Profile
        </button>
      </div>

      {/* Main Page View */}
      <main className="flex-1">
        {page === 'missions' && (
          <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
            {/* Welcome Banner with BotTactix IsoGrid Pattern */}
            <div className="bt-isogrid-bg border border-[#1E8BFF]/35 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
              <div className="flex items-center gap-4">
                <img src="/brand/cube-icon.svg" alt="BotTactix Cube" className="w-12 h-12 shrink-0 hidden sm:block" />
                <div>
                  <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
                    Digital Forensics &amp; CTF Missions
                  </h1>
                  <p className="text-sm text-[#F4F7FC]/80 mt-1">
                    Choose a mission below to launch your Kali Linux terminal, inspect real evidence files, and capture flags.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="px-4 py-2.5 rounded-xl bg-[#070E24]/90 border border-[#22B573]/40 text-center">
                  <div className="text-[11px] text-[#F4F7FC]/70">Solved</div>
                  <div className="text-lg font-extrabold text-[#22B573]">
                    {completedCount} / {challenges.length}
                  </div>
                </div>
                {isStaff && (
                  <button
                    onClick={() => setPage('instructor')}
                    className="px-4 py-2.5 rounded-xl bg-[#FF8A1F] hover:brightness-110 text-[#0B1533] font-bold text-xs cursor-pointer"
                  >
                    + Open {isCeo ? 'CEO' : 'Instructor'} Builder
                  </button>
                )}
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[220px] relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search missions by title, skill, or category..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              >
                <option value="ALL">All Categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              >
                <option value="ALL">All Difficulties</option>
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            {/* Mission Grid */}
            {filteredChallenges.length === 0 ? (
              <div className="p-12 text-center bg-slate-900/50 border border-slate-800 rounded-2xl text-slate-400 text-sm">
                No missions match your filter.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredChallenges.map((ch) => {
                  const done = ch.progress?.status === 'completed';
                  return (
                    <div
                      key={ch.id}
                      className={`p-5 rounded-2xl border flex flex-col justify-between transition ${
                        done
                          ? 'bg-emerald-950/15 border-emerald-500/40'
                          : 'bg-slate-900/85 border-slate-800 hover:border-cyan-500/50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-800 text-cyan-300 border border-slate-700">
                            {ch.category}
                          </span>
                          <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${DIFF_BADGE[ch.difficulty] || ''}`}>
                            {ch.difficulty}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-white flex items-center gap-2">
                          {ch.title}
                          {done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                          {ch.description}
                        </p>
                      </div>

                      <div className="mt-5 pt-3.5 border-t border-slate-800/80 flex items-center justify-between">
                        <div className="flex items-center gap-3 text-xs text-slate-300">
                          <span className="inline-flex items-center gap-1 font-bold text-purple-300">
                            <Award className="w-3.5 h-3.5" />
                            {ch.xp_reward} XP
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <FileText className="w-3.5 h-3.5" />
                            {ch.files.length} file{ch.files.length === 1 ? '' : 's'}
                          </span>
                        </div>
                        <button
                          onClick={() => openChallenge(ch.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                            done
                              ? 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                              : 'bg-cyan-600 hover:bg-cyan-500 text-white'
                          }`}
                        >
                          <Terminal className="w-3.5 h-3.5" />
                          {done ? 'Revisit' : 'Investigate'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {page === 'workspace' && activeChallengeId && (
          <StudentWorkspace
            challengeId={activeChallengeId}
            isInstructor={isStaff}
            onBack={() => { setPage('missions'); loadMissions(); }}
            onSelectChallenge={(nextId) => setActiveChallengeId(nextId)}
            onXpUpdate={(xp, level) => setUser((u) => (u ? { ...u, xp, level } : u))}
          />
        )}

        {page === 'instructor' && isStaff && (
          <InstructorStudio userRole={user.role} onPreviewChallenge={openChallenge} />
        )}

        {page === 'tools' && <ToolsView />}
        {page === 'leaderboard' && <LeaderboardView currentUserId={user.id} />}
        {page === 'profile' && <ProfileView user={user} />}
      </main>

      {/* Sign Out Warning Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#0B1533] border border-[#FF8A1F]/50 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FF8A1F]/20 border border-[#FF8A1F]/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-[#FF8A1F]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Sign Out Warning</h3>
                <p className="text-xs text-[#F4F7FC]/75 mt-0.5">
                  Are you sure you want to sign out of your BotTactix CyberQuest session?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="px-4 py-2 rounded-xl bg-[#101D42] hover:bg-[#192c61] border border-[#5B6785]/40 text-xs font-bold text-[#F4F7FC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmLogout}
                className="px-4 py-2 rounded-xl bg-[#A3195B] hover:brightness-110 text-xs font-bold text-white cursor-pointer"
              >
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
