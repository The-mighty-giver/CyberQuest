import React, { useEffect, useRef, useState } from 'react';
import { Terminal as TerminalIcon, RotateCcw, BookOpen, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { TerminalUiAction } from '../types';
import { HexEditModal, WiresharkModal } from './ForensicModals';

interface TerminalLine {
  id: number;
  type: 'prompt' | 'stdout' | 'stderr' | 'info';
  cwd?: string;
  text: string;
}

interface Props {
  challengeId: string;
  challengeTitle: string;
  firstEvidenceName?: string;
}

const QUICK_TOOLS = [
  { label: 'ls -la', cmd: 'ls -la', runNow: true },
  { label: 'file', cmd: 'file ', runNow: false },
  { label: 'exiftool', cmd: 'exiftool ', runNow: false },
  { label: 'strings', cmd: 'strings ', runNow: false },
  { label: 'xxd', cmd: 'xxd ', runNow: false },
  { label: 'binwalk', cmd: 'binwalk ', runNow: false },
  { label: 'wireshark', cmd: 'wireshark ', runNow: false },
  { label: 'tshark', cmd: 'tshark -r ', runNow: false },
  { label: 'mmls', cmd: 'mmls ', runNow: false },
  { label: 'volatility', cmd: 'volatility -f ', runNow: false },
  { label: 'analyze-logs', cmd: 'analyze-logs ', runNow: false },
  { label: 'help', cmd: 'help', runNow: true },
];

function displayCwd(cwd: string) {
  if (cwd === '/home/student') return '~';
  if (cwd.startsWith('/home/student/')) return '~/' + cwd.slice('/home/student/'.length);
  return cwd;
}

export const KaliTerminal: React.FC<Props> = ({ challengeId, challengeTitle, firstEvidenceName }) => {
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [input, setInput] = useState('');
  const [cwd, setCwd] = useState('/home/student/challenge');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [busy, setBusy] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [uiAction, setUiAction] = useState<TerminalUiAction | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lineIdRef = useRef(1);

  const nextId = () => lineIdRef.current++;

  useEffect(() => {
    setLines([
      {
        id: nextId(),
        type: 'info',
        text: `CyberQuest Kali Forensics Terminal v2.0 — Mission: "${challengeTitle}"`,
      },
      {
        id: nextId(),
        type: 'info',
        text: `Type \`ls -la\` to inspect evidence in /home/student/challenge, or \`help\` for all forensic tools.`,
      },
    ]);
    setCwd('/home/student/challenge');
    setInput('');
    setCmdHistory([]);
    setHistoryIdx(-1);
  }, [challengeId, challengeTitle]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines]);

  const runCommand = async (rawCmd: string) => {
    const trimmed = rawCmd.trim();
    const curCwd = cwd;
    setLines((prev) => [...prev, { id: nextId(), type: 'prompt', cwd: curCwd, text: rawCmd }]);
    setInput('');
    if (!trimmed) return;

    setCmdHistory((prev) => [...prev, trimmed]);
    setHistoryIdx(-1);
    setBusy(true);

    try {
      const res = await api.runTerminal(challengeId, trimmed);
      if (res.clearScreen) {
        setLines([]);
      } else {
        const appended: TerminalLine[] = [];
        if (res.stdout) appended.push({ id: nextId(), type: 'stdout', text: res.stdout });
        if (res.stderr) appended.push({ id: nextId(), type: 'stderr', text: res.stderr });
        if (appended.length) setLines((prev) => [...prev, ...appended]);
      }
      if (res.cwd) setCwd(res.cwd);
      if (res.uiAction) setUiAction(res.uiAction);
    } catch (err: any) {
      setLines((prev) => [...prev, { id: nextId(), type: 'stderr', text: err.message || 'Command execution error' }]);
    } finally {
      setBusy(false);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  };

  const handleKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!busy) await runCommand(input);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx = historyIdx === -1 ? cmdHistory.length - 1 : Math.max(0, historyIdx - 1);
      setHistoryIdx(nextIdx);
      setInput(cmdHistory[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx === -1) return;
      if (historyIdx >= cmdHistory.length - 1) {
        setHistoryIdx(-1);
        setInput('');
      } else {
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setInput(cmdHistory[nextIdx]);
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setLines([]);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      try {
        const { suggestions } = await api.autocomplete(challengeId, input);
        if (suggestions.length === 1) {
          const parts = input.split(/\s+/);
          parts[parts.length - 1] = suggestions[0];
          setInput(parts.join(' ') + (suggestions[0].endsWith('/') ? '' : ' '));
        } else if (suggestions.length > 1) {
          setLines((prev) => [
            ...prev,
            { id: nextId(), type: 'info', text: suggestions.join('   ') },
          ]);
        }
      } catch {}
    }
  };

  const handleResetVfs = async () => {
    const res = await api.resetTerminal(challengeId);
    setCwd(res.cwd);
    setLines((prev) => [...prev, { id: nextId(), type: 'info', text: res.message }]);
  };

  const handleQuickTool = (tool: typeof QUICK_TOOLS[number]) => {
    if (tool.runNow) {
      runCommand(tool.cmd);
    } else {
      const suggestion = firstEvidenceName ? `${tool.cmd}${firstEvidenceName}` : tool.cmd;
      setInput(suggestion);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#070b13] border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
      {/* Kali Top Window Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#0f172a] border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 mr-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#A3195B]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF8A1F]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#22B573]" />
          </div>
          <img src="/brand/cube-icon.svg" alt="BotTactix" className="w-4 h-4" />
          <TerminalIcon className="w-4 h-4 text-[#1E8BFF]" />
          <span className="text-xs font-mono font-semibold text-[#F4F7FC]">
            student@bottactix: {displayCwd(cwd)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
              showGuide
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Forensics Cheat Sheet
          </button>
          <button
            type="button"
            onClick={handleResetVfs}
            title="Reset virtual filesystem"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset VFS
          </button>
        </div>
      </div>

      {/* Quick Beginner Command Chips */}
      <div className="flex items-center gap-1.5 px-3 py-2 bg-[#0b1120] border-b border-slate-800/80 overflow-x-auto">
        <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        {QUICK_TOOLS.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => handleQuickTool(t)}
            className="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-cyan-950/70 border border-slate-700 hover:border-cyan-500/50 text-[11px] font-mono text-cyan-300 whitespace-nowrap cursor-pointer transition"
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Collapsible Cheat Sheet */}
      {showGuide && (
        <div className="p-3 bg-slate-900/95 border-b border-cyan-500/30 text-[11px] text-slate-300 grid sm:grid-cols-2 gap-2">
          <div>
            <span className="font-bold text-cyan-300">Files &amp; Metadata:</span>{' '}
            <code>file</code>, <code>exiftool</code>, <code>pdfinfo</code>, <code>identify</code>, <code>strings</code>, <code>binwalk -e</code>
          </div>
          <div>
            <span className="font-bold text-amber-300">Hex &amp; Hashing:</span>{' '}
            <code>xxd</code>, <code>hexdump -C</code>, <code>hexedit</code>, <code>sha256sum</code>, <code>hashid</code>
          </div>
          <div>
            <span className="font-bold text-emerald-300">Network PCAP:</span>{' '}
            <code>wireshark file.pcap</code>, <code>tshark -r file.pcap</code>, <code>tcpdump -r file.pcap -A</code>, <code>networkminer</code>
          </div>
          <div>
            <span className="font-bold text-purple-300">Disk, Logs &amp; Memory:</span>{' '}
            <code>mmls</code>, <code>fls -o 64</code>, <code>icat -o 64</code>, <code>analyze-logs</code>, <code>volatility -f mem pslist</code>
          </div>
        </div>
      )}

      {/* Terminal Output Area */}
      <div
        onClick={() => inputRef.current?.focus()}
        className="flex-1 p-4 overflow-y-auto font-mono text-[13px] leading-relaxed cursor-text space-y-2 bg-[#060911]"
      >
        {lines.map((line) => {
          if (line.type === 'prompt') {
            return (
              <div key={line.id} className="select-text">
                <div className="text-sky-400 text-xs">
                  ┌──(<span className="text-emerald-400 font-bold">student㉿cyberquest</span>)-[
                  <span className="text-white font-semibold">{displayCwd(line.cwd || '/home/student/challenge')}</span>]
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sky-400 text-xs">└─$</span>
                  <span className="text-slate-100 font-semibold">{line.text}</span>
                </div>
              </div>
            );
          }
          if (line.type === 'stderr') {
            return (
              <pre key={line.id} className="text-rose-400 whitespace-pre-wrap break-words font-mono text-[12.5px]">
                {line.text}
              </pre>
            );
          }
          if (line.type === 'info') {
            return (
              <div key={line.id} className="text-cyan-300/90 text-xs">
                {line.text}
              </div>
            );
          }
          return (
            <pre key={line.id} className="text-slate-200 whitespace-pre-wrap break-words font-mono text-[12.5px]">
              {line.text}
            </pre>
          );
        })}

        {/* Active Kali Prompt Input */}
        <div className="pt-1">
          <div className="text-sky-400 text-xs">
            ┌──(<span className="text-emerald-400 font-bold">student㉿cyberquest</span>)-[
            <span className="text-white font-semibold">{displayCwd(cwd)}</span>]
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-sky-400 text-xs">└─$</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={busy}
              autoFocus
              spellCheck={false}
              autoCapitalize="none"
              autoComplete="off"
              placeholder={busy ? 'Running forensic tool...' : 'Type a Linux or forensics command...'}
              className="flex-1 bg-transparent text-slate-100 font-mono text-[13px] focus:outline-none placeholder:text-slate-600"
            />
          </div>
        </div>
        <div ref={bottomRef} />
      </div>

      {/* Interactive Tool Modals */}
      {uiAction?.type === 'wireshark' && (
        <WiresharkModal
          filename={uiAction.filename}
          packets={uiAction.packets || []}
          streams={uiAction.streams || {}}
          onClose={() => setUiAction(null)}
        />
      )}
      {uiAction?.type === 'hexedit' && (
        <HexEditModal
          filename={uiAction.filename}
          totalSize={uiAction.totalSize || 0}
          dataBase64={uiAction.dataBase64 || ''}
          onClose={() => setUiAction(null)}
        />
      )}
    </div>
  );
};
