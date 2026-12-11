import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Crown,
  Download,
  Edit3,
  Eye,
  Flag,
  FolderPlus,
  Lightbulb,
  Lock,
  Plus,
  Save,
  Shield,
  Target,
  Trash2,
  Unlock,
  UploadCloud,
  Users,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import { CATEGORIES, CHALLENGE_TYPES, DIFFICULTIES } from '../types';
import type { Challenge, ChallengeFile, ChallengeFlag, ChallengeHint, ChallengeObjective, UserRole } from '../types';
import { FilePreviewModal } from './ForensicModals';

interface Props {
  userRole?: UserRole;
  onPreviewChallenge: (challengeId: string) => void;
}

const emptyChallenge = (): Partial<Challenge> & {
  flags: ChallengeFlag[];
  hints: ChallengeHint[];
  objectives: ChallengeObjective[];
} => ({
  title: '',
  description: '',
  story: '',
  instructions: '',
  category: 'Digital Forensics',
  difficulty: 'Beginner',
  challenge_type: 'file-based',
  xp_reward: 100,
  time_limit_minutes: null,
  max_attempts: null,
  flag_format: 'CYBERQUEST{...}',
  partial_credit: false,
  is_published: true,
  flags: [{ label: 'Main Flag', flag_value: 'CYBERQUEST{}', case_sensitive: true, normalize_whitespace: true }],
  hints: [],
  objectives: [],
  files: [],
});

export const InstructorStudio: React.FC<Props> = ({ userRole, onPreviewChallenge }) => {
  const [tab, setTab] = useState<'challenges' | 'analytics'>('challenges');
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [editing, setEditing] = useState<ReturnType<typeof emptyChallenge> | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Evidence uploader state
  const [uploadFolder, setUploadFolder] = useState('/');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadAllowDl, setUploadAllowDl] = useState(true);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewFile, setPreviewFile] = useState<{ challengeId: string; fileId: string; allowDownload: boolean } | null>(null);
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [folderEditValue, setFolderEditValue] = useState('/');

  // Analytics state
  const [analytics, setAnalytics] = useState<{ students: any[]; recentSubmissions: any[]; activityLogs: any[] } | null>(null);
  const [xpTargetStudent, setXpTargetStudent] = useState<any | null>(null);
  const [xpAmount, setXpAmount] = useState(50);
  const [xpReason, setXpReason] = useState('');
  const [xpNotice, setXpNotice] = useState<string | null>(null);

  const loadChallenges = async () => {
    const res = await api.getChallenges('instructor');
    setChallenges(res.challenges);
  };

  const loadAnalytics = async () => {
    const res = await api.getAnalytics();
    setAnalytics(res);
  };

  useEffect(() => {
    loadChallenges();
    loadAnalytics();
  }, []);

  const openEditor = async (chId?: string) => {
    setStatusMsg(null);
    if (!chId) {
      setEditing(emptyChallenge());
      return;
    }
    const res = await api.getChallenge(chId, 'instructor');
    setEditing({
      ...res.challenge,
      flags: res.challenge.flags || [],
      hints: res.challenge.hints || [],
      objectives: res.challenge.objectives || [],
      files: res.challenge.files || [],
    });
  };

  const handleSaveChallenge = async (e?: React.FormEvent): Promise<string | null> => {
    if (e) e.preventDefault();
    if (!editing) return null;
    if (!editing.title?.trim()) {
      setStatusMsg({ type: 'err', text: 'Challenge title is required.' });
      return null;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      const payload = {
        title: editing.title,
        description: editing.description,
        story: editing.story,
        instructions: editing.instructions,
        category: editing.category,
        difficulty: editing.difficulty,
        challenge_type: editing.challenge_type,
        xp_reward: Number(editing.xp_reward) || 100,
        time_limit_minutes: editing.time_limit_minutes ? Number(editing.time_limit_minutes) : null,
        max_attempts: editing.max_attempts ? Number(editing.max_attempts) : null,
        flag_format: editing.flag_format || 'CYBERQUEST{...}',
        partial_credit: Boolean(editing.partial_credit),
        is_published: Boolean(editing.is_published),
        flags: editing.flags,
        hints: editing.hints,
        objectives: editing.objectives,
      };

      const res = editing.id
        ? await api.updateChallenge(editing.id, payload)
        : await api.createChallenge(payload);

      setEditing({
        ...res.challenge,
        flags: res.challenge.flags || [],
        hints: res.challenge.hints || [],
        objectives: res.challenge.objectives || [],
        files: res.challenge.files || [],
      });
      await loadChallenges();
      setStatusMsg({ type: 'ok', text: `Challenge "${res.challenge.title}" saved successfully!` });
      return res.challenge.id;
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Failed to save challenge' });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleFilesUpload = async (fileList: FileList | File[]) => {
    if (!editing || !fileList || fileList.length === 0) return;
    let targetId = editing.id;
    if (!targetId) {
      // Auto-create draft challenge if instructor drops files before saving
      if (!editing.title?.trim()) {
        setStatusMsg({ type: 'err', text: 'Enter a Challenge Title before uploading evidence files.' });
        return;
      }
      const createdId = await handleSaveChallenge();
      if (!createdId) return;
      targetId = createdId;
    }

    setUploading(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      Array.from(fileList).forEach((f) => fd.append('files', f));
      fd.append('virtual_folder', uploadFolder || '/');
      fd.append('description', uploadDesc);
      fd.append('allow_download', String(uploadAllowDl));

      const res = await api.uploadFiles(targetId, fd);
      setEditing((prev) => (prev ? { ...prev, files: [...(prev.files || []), ...res.files] } : prev));
      await loadChallenges();
      setUploadDesc('');
      setStatusMsg({ type: 'ok', text: `Uploaded ${res.files.length} evidence file(s) into virtual folder ${uploadFolder}!` });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Upload failed' });
    } finally {
      setUploading(false);
    }
  };

  const handleToggleDownload = async (file: ChallengeFile) => {
    if (!editing?.id) return;
    const res = await api.updateFile(editing.id, file.id, { allow_download: !file.allow_download });
    setEditing((prev) =>
      prev ? { ...prev, files: (prev.files || []).map((f) => (f.id === file.id ? res.file : f)) } : prev
    );
  };

  const handleSaveRename = async (file: ChallengeFile) => {
    if (!editing?.id) return;
    const res = await api.updateFile(editing.id, file.id, {
      display_name: renameValue.trim() || file.display_name,
      virtual_folder: folderEditValue.trim() || '/',
    });
    setEditing((prev) =>
      prev ? { ...prev, files: (prev.files || []).map((f) => (f.id === file.id ? res.file : f)) } : prev
    );
    setRenamingFileId(null);
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!editing?.id) return;
    await api.deleteFile(editing.id, fileId);
    setEditing((prev) => (prev ? { ...prev, files: (prev.files || []).filter((f) => f.id !== fileId) } : prev));
    await loadChallenges();
  };

  const handleDeleteChallenge = async (ch: Challenge) => {
    if (!confirm(`Delete challenge "${ch.title}" and all its uploaded evidence files?`)) return;
    await api.deleteChallenge(ch.id);
    if (editing?.id === ch.id) setEditing(null);
    await loadChallenges();
  };

  const handleTogglePublish = async (ch: Challenge) => {
    await api.updateChallenge(ch.id, { is_published: !ch.is_published });
    await loadChallenges();
  };

  const handleAwardXp = async (studentId: string, amount: number, reason = '') => {
    try {
      const res = await api.awardStudentXp(studentId, amount, reason);
      setXpNotice(`Added ${amount >= 0 ? '+' : ''}${amount} XP to ${res.student.display_name} (now ${res.student.xp} XP, Lv. ${res.student.level})`);
      setXpTargetStudent(null);
      setXpReason('');
      await loadAnalytics();
    } catch (err: any) {
      setXpNotice(err.message || 'Failed to update XP');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-1 ${userRole === 'ceo' ? 'text-[#EA6AA6]' : 'text-amber-400'}`}>
            {userRole === 'ceo' ? <Crown className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
            {userRole === 'ceo' ? 'CEO Command Studio' : 'Instructor Command Studio'}
          </div>
          <h1 className="text-2xl font-bold text-white">Challenge Builder &amp; Student Monitor</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab('challenges')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
              tab === 'challenges' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Challenges &amp; Builder ({challenges.length})
          </button>
          <button
            onClick={() => { setTab('analytics'); loadAnalytics(); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
              tab === 'analytics' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Student Progress &amp; Logs
          </button>
          <button
            onClick={() => { setTab('challenges'); openEditor(); }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold shadow-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Challenge
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Total Challenges</div>
          <div className="text-2xl font-bold text-white mt-1">{challenges.length}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Published Missions</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {challenges.filter((c) => c.is_published).length}
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Active Students</div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">{analytics?.students.length || 0}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Total Flag Submissions</div>
          <div className="text-2xl font-bold text-purple-400 mt-1">{analytics?.recentSubmissions.length || 0}</div>
        </div>
      </div>

      {tab === 'challenges' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Challenge List Sidebar */}
          <div className={`${editing ? 'lg:col-span-4' : 'lg:col-span-12'} space-y-2.5`}>
            {challenges.map((ch) => (
              <div
                key={ch.id}
                className={`p-4 rounded-2xl border transition ${
                  editing?.id === ch.id
                    ? 'bg-slate-900 border-cyan-500/60 shadow-lg shadow-cyan-500/10'
                    : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-sm text-white">{ch.title}</h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          ch.is_published
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {ch.is_published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      {ch.category} • {ch.difficulty} • {ch.xp_reward} XP • {ch.files.length} file(s)
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleTogglePublish(ch)}
                      title={ch.is_published ? 'Unpublish' : 'Publish'}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    >
                      {ch.is_published ? <Unlock className="w-3.5 h-3.5 text-emerald-400" /> : <Lock className="w-3.5 h-3.5 text-amber-400" />}
                    </button>
                    <button
                      onClick={() => onPreviewChallenge(ch.id)}
                      title="Test in Student Terminal"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => openEditor(ch.id)}
                      title="Edit Challenge & Files"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteChallenge(ch)}
                      title="Delete Challenge"
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Challenge Builder Form */}
          {editing && (
            <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h2 className="text-lg font-bold text-white">
                  {editing.id ? `Editing: ${editing.title}` : 'Create New Challenge'}
                </h2>
                <div className="flex items-center gap-2">
                  {editing.id && (
                    <button
                      type="button"
                      onClick={() => onPreviewChallenge(editing.id!)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold cursor-pointer"
                    >
                      Test in Terminal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>

              {statusMsg && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold ${
                    statusMsg.type === 'ok'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {statusMsg.text}
                </div>
              )}

              <form onSubmit={handleSaveChallenge} className="space-y-5">
                {/* Basic Info */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Challenge Title *</label>
                    <input
                      type="text"
                      required
                      value={editing.title || ''}
                      onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                      placeholder="e.g. The Suspicious USB Photo"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                    <select
                      value={editing.category}
                      onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Difficulty</label>
                    <select
                      value={editing.difficulty}
                      onChange={(e) => setEditing({ ...editing, difficulty: e.target.value as any })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    >
                      {DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Challenge Style</label>
                    <select
                      value={editing.challenge_type}
                      onChange={(e) => setEditing({ ...editing, challenge_type: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    >
                      {CHALLENGE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">XP Reward</label>
                    <input
                      type="number"
                      min={10}
                      step={10}
                      value={editing.xp_reward ?? 100}
                      onChange={(e) => setEditing({ ...editing, xp_reward: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Time Limit (minutes, optional)</label>
                    <input
                      type="number"
                      min={1}
                      value={editing.time_limit_minutes ?? ''}
                      onChange={(e) => setEditing({ ...editing, time_limit_minutes: e.target.value ? Number(e.target.value) : null })}
                      placeholder="Unlimited"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Max Attempts (optional)</label>
                    <input
                      type="number"
                      min={1}
                      value={editing.max_attempts ?? ''}
                      onChange={(e) => setEditing({ ...editing, max_attempts: e.target.value ? Number(e.target.value) : null })}
                      placeholder="Unlimited"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Flag Format Hint</label>
                    <input
                      type="text"
                      value={editing.flag_format || ''}
                      onChange={(e) => setEditing({ ...editing, flag_format: e.target.value })}
                      placeholder="CYBERQUEST{...}"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono text-cyan-300"
                    />
                  </div>

                  <div className="flex items-center gap-5 pt-5">
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editing.is_published)}
                        onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })}
                      />
                      Published to Students
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editing.partial_credit)}
                        onChange={(e) => setEditing({ ...editing, partial_credit: e.target.checked })}
                      />
                      Enable Partial Credit
                    </label>
                  </div>
                </div>

                {/* Narrative & Instructions */}
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Short Description</label>
                    <input
                      type="text"
                      value={editing.description || ''}
                      onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                      placeholder="One-line summary shown on the mission card"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Story / Scenario</label>
                    <textarea
                      rows={3}
                      value={editing.story || ''}
                      onChange={(e) => setEditing({ ...editing, story: e.target.value })}
                      placeholder="Set the detective story for students..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Challenge Instructions</label>
                    <textarea
                      rows={3}
                      value={editing.instructions || ''}
                      onChange={(e) => setEditing({ ...editing, instructions: e.target.value })}
                      placeholder="Step-by-step instructions or suggested tools..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                    />
                  </div>
                </div>

                {/* Flags Section */}
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                      <Flag className="w-4 h-4" />
                      Accepted Flags (Backend-Protected)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          flags: [
                            ...editing.flags,
                            { label: `Flag ${editing.flags.length + 1}`, flag_value: '', case_sensitive: true, normalize_whitespace: true },
                          ],
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold cursor-pointer"
                    >
                      + Add Flag
                    </button>
                  </div>

                  {editing.flags.map((fl, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 grid sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={fl.label}
                        onChange={(e) => {
                          const next = [...editing.flags];
                          next[idx] = { ...fl, label: e.target.value };
                          setEditing({ ...editing, flags: next });
                        }}
                        placeholder="Label"
                        className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={fl.flag_value}
                        onChange={(e) => {
                          const next = [...editing.flags];
                          next[idx] = { ...fl, flag_value: e.target.value };
                          setEditing({ ...editing, flags: next });
                        }}
                        placeholder="CYBERQUEST{secret_flag}"
                        className="sm:col-span-5 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-emerald-300"
                      />
                      <div className="sm:col-span-3 flex flex-wrap gap-2 text-[11px] text-slate-300">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fl.case_sensitive}
                            onChange={(e) => {
                              const next = [...editing.flags];
                              next[idx] = { ...fl, case_sensitive: e.target.checked };
                              setEditing({ ...editing, flags: next });
                            }}
                          />
                          Case
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={fl.normalize_whitespace}
                            onChange={(e) => {
                              const next = [...editing.flags];
                              next[idx] = { ...fl, normalize_whitespace: e.target.checked };
                              setEditing({ ...editing, flags: next });
                            }}
                          />
                          Trim WS
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({ ...editing, flags: editing.flags.filter((_, i) => i !== idx) })
                        }
                        className="sm:col-span-1 text-rose-400 hover:text-rose-300 justify-self-end cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Objectives / Q&A Section */}
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-400">
                      <Target className="w-4 h-4" />
                      Multi-Stage / Q&amp;A Objectives (Optional)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          objectives: [
                            ...editing.objectives,
                            {
                              id: '',
                              tempId: `tmp_${Date.now()}`,
                              title: `Stage ${editing.objectives.length + 1}`,
                              prompt: '',
                              objective_type: 'question',
                              expected_answer: '',
                              case_sensitive: false,
                              xp_reward: 50,
                            },
                          ],
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-300 text-xs font-semibold cursor-pointer"
                    >
                      + Add Objective / Question
                    </button>
                  </div>
                  {editing.objectives.map((obj, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                      <div className="grid sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={obj.title}
                          onChange={(e) => {
                            const next = [...editing.objectives];
                            next[idx] = { ...obj, title: e.target.value };
                            setEditing({ ...editing, objectives: next });
                          }}
                          placeholder="Objective title"
                          className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                        />
                        <select
                          value={obj.objective_type}
                          onChange={(e) => {
                            const next = [...editing.objectives];
                            next[idx] = { ...obj, objective_type: e.target.value as any };
                            setEditing({ ...editing, objectives: next });
                          }}
                          className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                        >
                          <option value="question">Q&amp;A Question</option>
                          <option value="flag">Stage Flag</option>
                        </select>
                        <input
                          type="text"
                          value={obj.expected_answer || ''}
                          onChange={(e) => {
                            const next = [...editing.objectives];
                            next[idx] = { ...obj, expected_answer: e.target.value };
                            setEditing({ ...editing, objectives: next });
                          }}
                          placeholder="Expected answer or flag"
                          className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-cyan-300"
                        />
                        <input
                          type="number"
                          value={obj.xp_reward}
                          onChange={(e) => {
                            const next = [...editing.objectives];
                            next[idx] = { ...obj, xp_reward: Number(e.target.value) };
                            setEditing({ ...editing, objectives: next });
                          }}
                          placeholder="XP"
                          className="sm:col-span-1 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({ ...editing, objectives: editing.objectives.filter((_, i) => i !== idx) })
                          }
                          className="sm:col-span-1 text-rose-400 justify-self-end cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={obj.prompt}
                        onChange={(e) => {
                          const next = [...editing.objectives];
                          next[idx] = { ...obj, prompt: e.target.value };
                          setEditing({ ...editing, objectives: next });
                        }}
                        placeholder="Question prompt shown to student..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
                      />
                    </div>
                  ))}
                </div>

                {/* Hints Section */}
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                      <Lightbulb className="w-4 h-4" />
                      Hints ({editing.hints.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          hints: [...editing.hints, { id: '', title: `Hint ${editing.hints.length + 1}`, content: '', xp_cost: 0 }],
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-semibold cursor-pointer"
                    >
                      + Add Hint
                    </button>
                  </div>
                  {editing.hints.map((h, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={h.title}
                          onChange={(e) => {
                            const next = [...editing.hints];
                            next[idx] = { ...h, title: e.target.value };
                            setEditing({ ...editing, hints: next });
                          }}
                          placeholder="Hint Title"
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                        />
                        <input
                          type="number"
                          min={0}
                          value={h.xp_cost}
                          onChange={(e) => {
                            const next = [...editing.hints];
                            next[idx] = { ...h, xp_cost: Number(e.target.value) };
                            setEditing({ ...editing, hints: next });
                          }}
                          placeholder="XP Cost"
                          className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({ ...editing, hints: editing.hints.filter((_, i) => i !== idx) })
                          }
                          className="text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={h.content || ''}
                        onChange={(e) => {
                          const next = [...editing.hints];
                          next[idx] = { ...h, content: e.target.value };
                          setEditing({ ...editing, hints: next });
                        }}
                        placeholder="Helpful clue for beginners..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving Challenge...' : editing.id ? 'Save Challenge Changes' : 'Create & Publish Challenge'}
                </button>
              </form>

              {/* EVIDENCE FILE UPLOADER (Drag & Drop + Virtual Folder + Permissions) */}
              <div className="p-4 rounded-2xl bg-slate-950/90 border border-cyan-500/30 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-400">
                      <UploadCloud className="w-4 h-4" />
                      Challenge Evidence Files (Virtual FS: /home/student/challenge)
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Supports JPG, PNG, PDF, TXT, DOCX, ZIP, PCAP, PCAPNG, LOG, BIN, EXE (static only), RAW, DMP (up to 25 MB).
                    </p>
                  </div>
                </div>

                {/* Upload Controls */}
                <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Virtual Folder</label>
                    <div className="flex items-center gap-1.5">
                      <FolderPlus className="w-3.5 h-3.5 text-amber-400" />
                      <input
                        type="text"
                        value={uploadFolder}
                        onChange={(e) => setUploadFolder(e.target.value)}
                        placeholder="/ or /logs"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">File Description</label>
                    <input
                      type="text"
                      value={uploadDesc}
                      onChange={(e) => setUploadDesc(e.target.value)}
                      placeholder="e.g. Captured router traffic"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={uploadAllowDl}
                        onChange={(e) => setUploadAllowDl(e.target.checked)}
                      />
                      Allow Student Download
                    </label>
                  </div>
                </div>

                {/* Drag & Drop Zone */}
                <label
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    if (e.dataTransfer.files?.length) handleFilesUpload(e.dataTransfer.files);
                  }}
                  className={`flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed transition cursor-pointer ${
                    dragOver
                      ? 'border-cyan-400 bg-cyan-500/10'
                      : 'border-slate-700 hover:border-cyan-500/60 bg-slate-900/50'
                  }`}
                >
                  <UploadCloud className="w-8 h-8 text-cyan-400 mb-2" />
                  <span className="text-xs font-bold text-white">
                    {uploading ? 'Uploading & hashing evidence...' : 'Drag & Drop evidence files here, or click to browse'}
                  </span>
                  <span className="text-[11px] text-slate-400 mt-1">
                    Files are stored safely (never executed) and instantly mounted in the student terminal
                  </span>
                  <input
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) handleFilesUpload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>

                {/* Uploaded Files Table */}
                {(editing.files || []).length > 0 && (
                  <div className="space-y-2">
                    {(editing.files || []).map((f) => (
                      <div
                        key={f.id}
                        className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        {renamingFileId === f.id ? (
                          <div className="flex flex-wrap items-center gap-2 flex-1">
                            <input
                              type="text"
                              value={folderEditValue}
                              onChange={(e) => setFolderEditValue(e.target.value)}
                              className="w-28 px-2 py-1 rounded bg-slate-950 border border-slate-700 font-mono text-amber-300"
                              placeholder="/folder"
                            />
                            <input
                              type="text"
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              className="flex-1 min-w-[140px] px-2 py-1 rounded bg-slate-950 border border-slate-700 font-mono text-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveRename(f)}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingFileId(null)}
                              className="px-2 py-1 rounded bg-slate-700 text-slate-200 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-white">
                                /home/student/challenge{f.virtual_folder === '/' ? '' : f.virtual_folder}/{f.display_name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {(f.file_size / 1024).toFixed(1)} KB • {f.description || 'No description'} • SHA256:{' '}
                                <span className="font-mono">{f.sha256_hash.slice(0, 12)}...</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleToggleDownload(f)}
                                title="Toggle student download permission"
                                className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer flex items-center gap-1 ${
                                  f.allow_download
                                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                                }`}
                              >
                                <Download className="w-3 h-3" />
                                {f.allow_download ? 'DL On' : 'DL Off'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewFile({ challengeId: editing.id!, fileId: f.id, allowDownload: f.allow_download })
                                }
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                                title="Preview file"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingFileId(f.id);
                                  setRenameValue(f.display_name);
                                  setFolderEditValue(f.virtual_folder);
                                }}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 cursor-pointer"
                                title="Rename / Move virtual folder"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFile(f.id)}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-rose-400 cursor-pointer"
                                title="Remove file"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STUDENT PROGRESS & AUDIT MONITOR */}
      {tab === 'analytics' && analytics && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Users className="w-4 h-4 text-cyan-400" />
                Student Progress Overview
              </div>
              {xpNotice && (
                <div className="text-xs px-3 py-1 rounded-lg bg-[#22B573]/15 border border-[#22B573]/40 text-[#22B573] font-semibold">
                  {xpNotice}
                </div>
              )}
            </div>
            {analytics.students.length === 0 ? (
              <div className="text-xs text-slate-400 py-4">No students registered yet. Students can sign up from the login screen.</div>
            ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-3">Student</th>
                  <th className="py-2 px-3">Level</th>
                  <th className="py-2 px-3">XP</th>
                  <th className="py-2 px-3">Completed</th>
                  <th className="py-2 px-3">In Progress</th>
                  <th className="py-2 px-3">Submissions</th>
                  <th className="py-2 px-3">Success Rate</th>
                  <th className="py-2 px-3">Award XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {analytics.students.map((s) => {
                  const rate = s.total_submissions > 0 ? Math.round((s.correct_submissions / s.total_submissions) * 100) : 0;
                  return (
                    <tr key={s.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-semibold text-white">
                        {s.display_name} <span className="text-slate-400 font-mono">(@{s.username})</span>
                      </td>
                      <td className="py-2.5 px-3 text-purple-300 font-bold">Lv. {s.level}</td>
                      <td className="py-2.5 px-3 text-cyan-300 font-mono font-bold">{s.xp} XP</td>
                      <td className="py-2.5 px-3 text-emerald-300">{s.completed_count}</td>
                      <td className="py-2.5 px-3 text-amber-300">{s.in_progress_count}</td>
                      <td className="py-2.5 px-3">{s.total_submissions}</td>
                      <td className="py-2.5 px-3">{rate}%</td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAwardXp(s.id, 50, 'Instructor bonus')}
                            className="px-2 py-1 rounded-lg bg-[#22B573]/15 hover:bg-[#22B573]/30 border border-[#22B573]/40 text-[#22B573] font-bold cursor-pointer"
                          >
                            +50
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAwardXp(s.id, 100, 'Instructor bonus')}
                            className="px-2 py-1 rounded-lg bg-[#1E8BFF]/15 hover:bg-[#1E8BFF]/30 border border-[#1E8BFF]/40 text-[#1E8BFF] font-bold cursor-pointer"
                          >
                            +100
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setXpTargetStudent(s);
                              setXpAmount(50);
                              setXpReason('');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FF8A1F]/15 hover:bg-[#FF8A1F]/30 border border-[#FF8A1F]/40 text-[#FF8A1F] font-bold cursor-pointer"
                          >
                            <Award className="w-3 h-3" />
                            Custom
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            )}
          </div>

          {xpTargetStudent && (
            <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-[#0B1533] border border-[#1E8BFF]/40 rounded-2xl p-5 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">
                    Award XP to {xpTargetStudent.display_name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setXpTargetStudent(null)}
                    className="text-slate-400 hover:text-white text-xs cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">XP Amount (use negative to deduct)</label>
                    <input
                      type="number"
                      value={xpAmount}
                      onChange={(e) => setXpAmount(parseInt(e.target.value, 10) || 0)}
                      className="w-full px-3 py-2 rounded-xl bg-[#070E24] border border-slate-700 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Reason (optional)</label>
                    <input
                      type="text"
                      value={xpReason}
                      onChange={(e) => setXpReason(e.target.value)}
                      placeholder="e.g. Excellent investigation write-up"
                      className="w-full px-3 py-2 rounded-xl bg-[#070E24] border border-slate-700 text-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setXpTargetStudent(null)}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAwardXp(xpTargetStudent.id, xpAmount, xpReason)}
                    className="px-4 py-2 rounded-xl bg-[#22B573] hover:brightness-110 text-[#0B1533] text-xs font-bold cursor-pointer"
                  >
                    Apply XP
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 max-h-96 overflow-auto">
              <div className="flex items-center gap-2 text-sm font-bold text-white mb-3">
                <Flag className="w-4 h-4 text-emerald-400" />
                Recent Flag Submissions
              </div>
              <div className="space-y-2 text-xs">
                {analytics.recentSubmissions.map((sub) => (
                  <div key={sub.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {sub.username} → {sub.challenge_title}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 truncate">
                        Submitted: <span className="text-slate-200">{sub.submitted_value}</span> (Attempt #{sub.attempt_number})
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {sub.is_correct ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> +{sub.xp_awarded} XP
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                          <XCircle className="w-3.5 h-3.5" /> Incorrect
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 max-h-96 overflow-auto">
              <div className="flex items-center gap-2 text-sm font-bold text-white mb-3">
                <Activity className="w-4 h-4 text-amber-400" />
                Security &amp; Terminal Audit Log
              </div>
              <div className="space-y-2 text-xs">
                {analytics.activityLogs.map((log) => (
                  <div key={log.id} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-bold text-cyan-300">[{log.action_type}] @{log.username}</span>
                      <span>{new Date(log.created_at).toLocaleString()}</span>
                    </div>
                    <div className="text-slate-200 mt-0.5">{log.details}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {previewFile && (
        <FilePreviewModal
          challengeId={previewFile.challengeId}
          fileId={previewFile.fileId}
          allowDownload={previewFile.allowDownload}
          isInstructor
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
};
