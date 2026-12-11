import React, { useState } from 'react';
import { ExternalLink, Wrench, Sparkles, ArrowRightLeft, Copy, Check } from 'lucide-react';

export const ToolsView: React.FC = () => {
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [mode, setMode] = useState<
    'b64d' | 'b64e' | 'hexd' | 'hexe' | 'urld' | 'urle' | 'rot13' | 'caesar_all' | 'bind' | 'bine' | 'reverse' | 'sha256'
  >('b64d');
  const [copied, setCopied] = useState(false);
  const [embedCyberChef, setEmbedCyberChef] = useState(false);

  const runTransform = async (selectedMode = mode, text = input) => {
    setMode(selectedMode);
    try {
      if (!text) {
        setOutput('');
        return;
      }
      switch (selectedMode) {
        case 'b64d': {
          const clean = text.trim().replace(/\s+/g, '');
          const bin = atob(clean);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          setOutput(new TextDecoder('utf-8', { fatal: false }).decode(bytes));
          break;
        }
        case 'b64e': {
          const bytes = new TextEncoder().encode(text);
          let bin = '';
          bytes.forEach((b) => (bin += String.fromCharCode(b)));
          setOutput(btoa(bin));
          break;
        }
        case 'hexd': {
          const hex = text.replace(/[^0-9a-fA-F]/g, '');
          const bytes = new Uint8Array(Math.floor(hex.length / 2));
          for (let i = 0; i < bytes.length; i++) {
            bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
          }
          setOutput(new TextDecoder('utf-8', { fatal: false }).decode(bytes));
          break;
        }
        case 'hexe': {
          const bytes = new TextEncoder().encode(text);
          setOutput(Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join(' '));
          break;
        }
        case 'urld':
          setOutput(decodeURIComponent(text));
          break;
        case 'urle':
          setOutput(encodeURIComponent(text));
          break;
        case 'rot13':
          setOutput(
            text.replace(/[a-zA-Z]/g, (c) => {
              const base = c <= 'Z' ? 65 : 97;
              return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
            })
          );
          break;
        case 'caesar_all': {
          const lines: string[] = [];
          for (let shift = 1; shift <= 25; shift++) {
            const shifted = text.replace(/[a-zA-Z]/g, (c) => {
              const base = c <= 'Z' ? 65 : 97;
              return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26) + base);
            });
            lines.push(`+${String(shift).padStart(2, '0')}: ${shifted}`);
          }
          setOutput(lines.join('\n'));
          break;
        }
        case 'bind': {
          const bits = text.trim().split(/\s+/);
          setOutput(
            bits.map((b) => String.fromCharCode(parseInt(b, 2))).join('')
          );
          break;
        }
        case 'bine': {
          const bytes = new TextEncoder().encode(text);
          setOutput(Array.from(bytes).map((b) => b.toString(2).padStart(8, '0')).join(' '));
          break;
        }
        case 'reverse':
          setOutput(text.split('').reverse().join(''));
          break;
        case 'sha256': {
          const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
          setOutput(Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join(''));
          break;
        }
      }
    } catch (err: any) {
      setOutput(`Decode error: ${err.message || 'Invalid input for selected format'}`);
    }
  };

  const copyOut = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1E8BFF]/20 border border-[#1E8BFF]/40 flex items-center justify-center">
            <Wrench className="w-5 h-5 text-[#1E8BFF]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Forensics &amp; Crypto Tools</h1>
            <p className="text-xs text-[#F4F7FC]/70">
              External CTF toolkits (CyberChef &amp; dCode.fr) plus an instant offline cipher &amp; decoder workbench
            </p>
          </div>
        </div>
      </div>

      {/* External Tool Cards: CyberChef & dCode.fr */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* CyberChef Card */}
        <div className="bg-[#070E24]/90 border border-[#1E8BFF]/40 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#1E8BFF]/20 text-[#1E8BFF] border border-[#1E8BFF]/40">
                Data &amp; Encoding Swiss Army Knife
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">CyberChef</h2>
            <p className="text-xs text-[#F4F7FC]/75 mt-1.5 leading-relaxed">
              The Cyber Swiss Army Knife by GCHQ — build drag-and-drop "recipes" for Base64, XOR, AES, Magic byte
              detection, Gunzip, Hex, URL decoding, and regex extraction.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://gchq.github.io/CyberChef/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E8BFF] hover:brightness-110 text-white text-xs font-bold transition"
            >
              <ExternalLink className="w-4 h-4" />
              Open CyberChef
            </a>
            <button
              type="button"
              onClick={() => setEmbedCyberChef((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#101D42] hover:bg-[#192c61] border border-[#5B6785]/50 text-[#F4F7FC] text-xs font-bold cursor-pointer transition"
            >
              {embedCyberChef ? 'Hide Embedded View' : 'Embed CyberChef Here'}
            </button>
          </div>
        </div>

        {/* dCode.fr Card */}
        <div className="bg-[#070E24]/90 border border-[#FF8A1F]/40 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FF8A1F]/20 text-[#FF8A1F] border border-[#FF8A1F]/40">
                Cipher &amp; Puzzle Solver
              </span>
            </div>
            <h2 className="text-xl font-bold text-white">dCode.fr</h2>
            <p className="text-xs text-[#F4F7FC]/75 mt-1.5 leading-relaxed">
              Specialized cipher identifier and solver for Caesar, Vigenere, Morse code, Braille, Pigpen, substitution
              ciphers, Rail Fence, Atbash, and classic CTF puzzles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="https://www.dcode.fr/en"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF8A1F] hover:brightness-110 text-[#0B1533] text-xs font-bold transition"
            >
              <ExternalLink className="w-4 h-4" />
              Open dCode.fr
            </a>
            <a
              href="https://www.dcode.fr/cipher-identifier"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#101D42] hover:bg-[#192c61] border border-[#5B6785]/50 text-[#F4F7FC] text-xs font-bold transition"
            >
              <Sparkles className="w-4 h-4 text-[#FF8A1F]" />
              Cipher Identifier
            </a>
          </div>
        </div>
      </div>

      {/* Optional Embedded CyberChef Panel */}
      {embedCyberChef && (
        <div className="bg-[#070E24] border border-[#1E8BFF]/40 rounded-2xl overflow-hidden shadow-2xl">
          <div className="px-4 py-2 bg-[#101D42] border-b border-[#5B6785]/35 flex items-center justify-between text-xs">
            <span className="font-bold text-white">CyberChef Live Frame</span>
            <span className="text-[#F4F7FC]/65">
              If blank due to offline/browser framing policies, use &ldquo;Open CyberChef&rdquo; above.
            </span>
          </div>
          <iframe
            src="https://gchq.github.io/CyberChef/"
            title="CyberChef"
            className="w-full h-[640px] bg-white"
          />
        </div>
      )}

      {/* Built-in Offline Quick Decoder Workbench */}
      <div className="bg-[#070E24]/95 border border-[#22B573]/40 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-[#22B573]" />
            <h3 className="text-sm font-bold text-white">Built-in Quick Decoder (Works Offline)</h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['b64d', 'Base64 Decode'],
                ['b64e', 'Base64 Encode'],
                ['hexd', 'Hex → Text'],
                ['hexe', 'Text → Hex'],
                ['urld', 'URL Decode'],
                ['rot13', 'ROT13'],
                ['caesar_all', 'Caesar Brute (1–25)'],
                ['bind', 'Binary → Text'],
                ['bine', 'Text → Binary'],
                ['reverse', 'Reverse'],
                ['sha256', 'SHA-256 Hash'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => runTransform(k, input)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                  mode === k
                    ? 'bg-[#22B573] text-[#0B1533]'
                    : 'bg-[#101D42] text-[#F4F7FC]/80 hover:bg-[#192c61] border border-[#5B6785]/35'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#F4F7FC]/75 mb-1.5">Input</label>
            <textarea
              rows={6}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                runTransform(mode, e.target.value);
              }}
              placeholder="Paste encoded text, hex bytes, binary, or cipher text..."
              className="w-full p-3 rounded-xl bg-[#0B1533] border border-[#5B6785]/45 text-xs font-mono text-white focus:outline-none focus:border-[#22B573]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#F4F7FC]/75">Output</label>
              <button
                type="button"
                onClick={copyOut}
                className="inline-flex items-center gap-1 text-[11px] text-[#22B573] hover:underline cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <textarea
              rows={6}
              readOnly
              value={output}
              placeholder="Decoded result will appear here..."
              className="w-full p-3 rounded-xl bg-[#060B1D] border border-[#5B6785]/45 text-xs font-mono text-[#22B573] focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
