import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Flag,
  Folder,
  HelpCircle,
  Lightbulb,
  Lock,
  Play,
  Send,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import type { Challenge } from '../types';
import { KaliTerminal } from './KaliTerminal';
import { FilePreviewModal } from './ForensicModals';

interface Props {
  challengeId: string;
  isInstructor?: boolean;
  onBack: () => void;
  onSelectChallenge: (id: string) => void;
  onXpUpdate: (xp: number, level: number) => void;
}

const DIFF_COLORS: Record<string, string> = {
  Beginner: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  Easy: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
  Medium: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  Hard: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
  Expert: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
};

export const StudentWorkspace: React.FC<Props> = ({
  challengeId,
  isInstructor,
  onBack,
  onSelectChallenge,
  onXpUpdate,
}) => {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [loading, setLoading] = useState(true);
  const [flagInput, setFlagInput] = useState('');
  const [objInputs, setObjInputs] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    message: string;
    xpAwarded?: number;
    nextChallenge?: { id: string; title: string } | null;
  } | null>(null);
  const [previewFileId, setPreviewFileId] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [mobileTab, setMobileTab] = useState<'brief' | 'terminal' | 'submit'>('terminal');

  useEffect(() => {
    setLoading(true);
    setFeedback(null);
    setFlagInput('');
    setObjInputs({});
    api
      .startChallenge(challengeId)
      .then((res) => {
        setChallenge(res.challenge);
      })
      .finally(() => setLoading(false));
  }, [challengeId]);

  // Optional countdown timer
  useEffect(() => {
    if (!challenge?.time_limit_minutes || !challenge.progress?.started_at || challenge.progress.status === 'completed') {
      setRemainingSeconds(null);
      return;
    }
    const updateTimer = () => {
      const startMs = new Date(challenge.progress!.started_at!).getTime();
      const total = challenge.time_limit_minutes! * 60;
      const elapsed = Math.floor((Date.now() - startMs) / 1000);
      setRemainingSeconds(Math.max(0, total - elapsed));
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [challenge]);

  const handleUnlockHint = async (hintId: string) => {
    if (!challenge) return;
    try {
      const res = await api.unlockHint(challenge.id, hintId);
      setChallenge((prev) =>
        prev
          ? {
              ...prev,
              hints: prev.hints.map((h) => (h.id === hintId ? { ...h, unlocked: true, content: res.hint.content } : h)),
            }
          : prev
      );
    } catch {}
  };

  const handleSubmitFlag = async (e: React.FormEvent, objectiveId?: string) => {
    e.preventDefault();
    if (!challenge) return;
    const val = objectiveId ? objInputs[objectiveId] || '' : flagInput;
    if (!val.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.submitFlag(challenge.id, val, objectiveId);
      setChallenge(res.challenge);
      if (res.userXp !== undefined) {
        onXpUpdate(res.userXp, res.userLevel);
      }
      setFeedback({
        correct: res.correct,
        message: res.message,
        xpAwarded: res.xpAwarded,
        nextChallenge: res.nextChallenge,
      });
      if (res.correct) {
        if (objectiveId) setObjInputs((prev) => ({ ...prev, [objectiveId]: '' }));
        else setFlagInput('');
      }
    } catch (err: any) {
      setFeedback({ correct: false, message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !challenge) {
    return (
      <div className="p-8 text-center text-slate-400">Loading mission workspace...</div>
    );
  }

  const isCompleted = challenge.progress?.status === 'completed';
  const totalObjectives = challenge.objectives.length;
  const doneObjectives = challenge.objectives.filter((o) => o.completed).length;
  const progressPct = isCompleted
    ? 100
    : totalObjectives > 0
      ? Math.round((doneObjectives / totalObjectives) * 100)
      : 0;

  const firstEvidence = challenge.files[0];
  const firstEvidencePath = firstEvidence
    ? firstEvidence.virtual_folder === '/'
      ? firstEvidence.display_name
      : `${firstEvidence.virtual_folder.slice(1)}/${firstEvidence.display_name}`
    : undefined;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-[1700px] mx-auto px-3 md:px-5 py-3 gap-3">
      {/* Top Mission Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Missions
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base md:text-lg font-bold text-white">{challenge.title}</h2>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${DIFF_COLORS[challenge.difficulty] || ''}`}>
                {challenge.difficulty}
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300 border border-slate-700">
                {challenge.category}
              </span>
              {isCompleted && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Completed
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {remainingSeconds !== null && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-mono font-bold">
              <Clock className="w-3.5 h-3.5" />
              {formatTimer(remainingSeconds)}
            </div>
          )}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-purple-500/15 border border-purple-500/40 text-purple-200 text-xs font-bold">
            <Award className="w-3.5 h-3.5 text-purple-400" />
            +{challenge.xp_reward} XP
          </div>
        </div>
      </div>

      {/* Tablet/Mobile Panel Switcher */}
      <div className="flex lg:hidden bg-slate-900 p-1 rounded-xl border border-slate-800">
        {(['brief', 'terminal', 'submit'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setMobileTab(t)}
            className={`flex-1 py-2 text-xs font-bold rounded-lg capitalize cursor-pointer ${
              mobileTab === t ? 'bg-cyan-600 text-white' : 'text-slate-400'
            }`}
          >
            {t === 'brief' ? 'Mission & Files' : t === 'terminal' ? 'Kali Terminal' : 'Flag Submission'}
          </button>
        ))}
      </div>

      {/* Main 3-Column Responsive Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0">
        {/* LEFT PANEL: Mission Briefing, Story, Evidence, Hints */}
        <div
          className={`lg:col-span-3 bg-slate-900/85 border border-slate-800 rounded-2xl p-4 overflow-y-auto space-y-4 ${
            mobileTab === 'brief' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Story */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-400 mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Mission Briefing
            </div>
            <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 border border-slate-800/80 rounded-xl p-3">
              {challenge.story || challenge.description}
            </p>
          </div>

          {/* Instructions */}
          {challenge.instructions && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
                <Play className="w-3.5 h-3.5" />
                Step-by-Step Guide
              </div>
              <pre className="text-xs text-slate-300 whitespace-pre-wrap font-sans leading-relaxed bg-slate-950/60 border border-slate-800/80 rounded-xl p-3">
                {challenge.instructions}
              </pre>
            </div>
          )}

          {/* Objectives */}
          {challenge.objectives.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-400 mb-1.5">
                <Target className="w-3.5 h-3.5" />
                Objectives ({doneObjectives}/{totalObjectives})
              </div>
              <div className="space-y-2">
                {challenge.objectives.map((obj) => (
                  <div
                    key={obj.id}
                    className={`p-2.5 rounded-xl border text-xs ${
                      obj.completed
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${obj.completed ? 'text-emerald-400' : 'text-slate-600'}`} />
                      <span>{obj.title}</span>
                      {obj.xp_reward > 0 && (
                        <span className="ml-auto text-[10px] text-purple-300">+{obj.xp_reward} XP</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Evidence Files */}
          <div>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-400 mb-1.5">
              <span className="flex items-center gap-1.5">
                <Folder className="w-3.5 h-3.5" />
                Evidence Files ({challenge.files.length})
              </span>
              <span className="text-[10px] text-slate-500 font-mono normal-case">~/challenge/</span>
            </div>
            {challenge.files.length === 0 ? (
              <div className="text-xs text-slate-500 italic bg-slate-950/50 rounded-xl p-3 border border-slate-800">
                Terminal-only mission (no attached files).
              </div>
            ) : (
              <div className="space-y-2">
                {challenge.files.map((f) => (
                  <div
                    key={f.id}
                    className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-cyan-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-semibold text-white truncate">
                            {f.virtual_folder !== '/' ? `${f.virtual_folder}/` : ''}
                            {f.display_name}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {(f.file_size / 1024).toFixed(1)} KB {f.description ? `• ${f.description}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewFileId(f.id)}
                          title="Safe Preview"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {f.allow_download || isInstructor ? (
                          <a
                            href={api.fileDownloadUrl(challenge.id, f.id)}
                            title="Download evidence"
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span title="Downloads disabled by instructor" className="p-1.5 text-slate-600">
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Hints */}
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-yellow-400 mb-1.5">
              <Lightbulb className="w-3.5 h-3.5" />
              Hints ({challenge.hints.length})
            </div>
            {challenge.hints.length === 0 ? (
              <div className="text-xs text-slate-500">No hints configured.</div>
            ) : (
              <div className="space-y-2">
                {challenge.hints.map((h, idx) => (
                  <div key={h.id} className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200">
                        Hint {idx + 1}: {h.title}
                      </span>
                      {!h.unlocked && (
                        <button
                          type="button"
                          onClick={() => handleUnlockHint(h.id)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[11px] font-semibold cursor-pointer"
                        >
                          Reveal {h.xp_cost > 0 ? `(-${h.xp_cost} XP)` : '(Free)'}
                        </button>
                      )}
                    </div>
                    {h.unlocked && h.content && (
                      <p className="mt-2 text-xs text-amber-200/90 leading-relaxed border-t border-slate-800 pt-2">
                        {h.content}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CENTER PANEL: Interactive Kali Terminal */}
        <div
          className={`lg:col-span-6 min-h-[420px] h-full ${
            mobileTab === 'terminal' ? 'block' : 'hidden lg:block'
          }`}
        >
          <KaliTerminal
            challengeId={challenge.id}
            challengeTitle={challenge.title}
            firstEvidenceName={firstEvidencePath}
          />
        </div>

        {/* RIGHT PANEL: Flag Submission, Progress & Quick Hint */}
        <div
          className={`lg:col-span-3 bg-slate-900/85 border border-slate-800 rounded-2xl p-4 overflow-y-auto space-y-4 ${
            mobileTab === 'submit' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Progress */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold mb-2">
              <span className="text-slate-300">Challenge Progress</span>
              <span className="text-cyan-400 font-mono">{progressPct}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-emerald-500 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
              <span>
                Attempts: <strong className="text-slate-200">{challenge.progress?.attempts_used || 0}</strong>
                {challenge.max_attempts ? ` / ${challenge.max_attempts}` : ''}
              </span>
              <span>
                Earned: <strong className="text-emerald-300">{challenge.progress?.xp_earned || 0} XP</strong>
              </span>
            </div>
          </div>

          {/* Q&A / Multi-Objective Submissions if present */}
          {challenge.objectives.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-400">
                <Flag className="w-3.5 h-3.5" />
                Mission Submissions
              </div>
              {challenge.objectives.map((obj) => (
                <form
                  key={obj.id}
                  onSubmit={(e) => handleSubmitFlag(e, obj.id)}
                  className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{obj.title}</span>
                    {obj.completed && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <p className="text-[11px] text-slate-400">{obj.prompt}</p>
                  {!obj.completed && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={objInputs[obj.id] || ''}
                        onChange={(e) => setObjInputs((prev) => ({ ...prev, [obj.id]: e.target.value }))}
                        placeholder={obj.objective_type === 'flag' ? challenge.flag_format : 'Enter answer...'}
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Verify
                      </button>
                    </div>
                  )}
                </form>
              ))}
            </div>
          ) : (
            /* Standard Flag Submission */
            <form
              onSubmit={(e) => handleSubmitFlag(e)}
              className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <Flag className="w-4 h-4" />
                FLAG SUBMISSION
              </div>
              <p className="text-[11px] text-slate-400">
                Format: <code className="text-cyan-300 bg-slate-900 px-1.5 py-0.5 rounded">{challenge.flag_format || 'CYBERQUEST{...}'}</code>
              </p>
              <input
                type="text"
                value={flagInput}
                onChange={(e) => setFlagInput(e.target.value)}
                placeholder="Enter your flag here"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={submitting || !flagInput.trim()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-400 hover:to-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/15 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Checking Flag...' : 'SUBMIT FLAG'}
              </button>
            </form>
          )}

          {/* Feedback / Success Animation */}
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs animate-pop-success space-y-2 ${
                feedback.correct
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-500/50 text-rose-200'
              }`}
            >
              <div className="flex items-start gap-2 font-bold">
                {feedback.correct ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <span>{feedback.message}</span>
              </div>
              {feedback.correct && feedback.nextChallenge && (
                <button
                  type="button"
                  onClick={() => onSelectChallenge(feedback.nextChallenge!.id)}
                  className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer transition"
                >
                  Next Mission: {feedback.nextChallenge.title} →
                </button>
              )}
            </div>
          )}

          {/* Quick Hint Button */}
          {challenge.hints.some((h) => !h.unlocked) && (
            <button
              type="button"
              onClick={() => {
                const locked = challenge.hints.find((h) => !h.unlocked);
                if (locked) handleUnlockHint(locked.id);
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <HelpCircle className="w-4 h-4" />
              Need a Clue? Unlock Next Hint
            </button>
          )}
        </div>
      </div>

      {/* Safe Evidence Preview Modal */}
      {previewFileId && (
        <FilePreviewModal
          challengeId={challenge.id}
          fileId={previewFileId}
          allowDownload={Boolean(challenge.files.find((f) => f.id === previewFileId)?.allow_download)}
          isInstructor={isInstructor}
          onClose={() => setPreviewFileId(null)}
        />
      )}
    </div>
  );
};
