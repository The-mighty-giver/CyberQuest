import React, { useMemo, useState } from 'react';
import { X, Search, Network, Binary, Eye, Download, ShieldAlert } from 'lucide-react';
import type { WiresharkPacket } from '../types';
import { api } from '../api';

// ---- WIRESHARK SIMULATED GUI MODAL ----
export const WiresharkModal: React.FC<{
  filename: string;
  packets: WiresharkPacket[];
  streams: Record<number, string>;
  onClose: () => void;
}> = ({ filename, packets, streams, onClose }) => {
  const [filter, setFilter] = useState('');
  const [selectedNo, setSelectedNo] = useState<number>(packets[0]?.no || 1);
  const [showStreamId, setShowStreamId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return packets;
    return packets.filter(
      (p) =>
        p.protocol.toLowerCase().includes(f) ||
        p.src.toLowerCase().includes(f) ||
        p.dst.toLowerCase().includes(f) ||
        p.info.toLowerCase().includes(f) ||
        p.payloadText.toLowerCase().includes(f)
    );
  }, [packets, filter]);

  const selected = useMemo(
    () => filtered.find((p) => p.no === selectedNo) || filtered[0] || null,
    [filtered, selectedNo]
  );

  const protoColor = (proto: string) => {
    switch (proto) {
      case 'HTTP': return 'bg-emerald-950/60 text-emerald-200 border-emerald-800/40';
      case 'DNS': return 'bg-sky-950/60 text-sky-200 border-sky-800/40';
      case 'TCP': return 'bg-violet-950/50 text-violet-200 border-violet-800/40';
      case 'ARP': return 'bg-amber-950/50 text-amber-200 border-amber-800/40';
      case 'ICMP': return 'bg-pink-950/50 text-pink-200 border-pink-800/40';
      default: return 'bg-slate-900 text-slate-200 border-slate-800';
    }
  };

  const formatHexRows = (hexStr: string) => {
    const rows: string[] = [];
    for (let i = 0; i < hexStr.length; i += 32) {
      const chunk = hexStr.slice(i, i + 32);
      const addr = (i / 2).toString(16).padStart(4, '0');
      const bytes = chunk.match(/.{1,2}/g) || [];
      const hexPart = bytes.join(' ').padEnd(47, ' ');
      const asciiPart = bytes
        .map((b) => {
          const code = parseInt(b, 16);
          return code >= 0x20 && code <= 0x7e ? String.fromCharCode(code) : '.';
        })
        .join('');
      rows.push(`${addr}   ${hexPart}   ${asciiPart}`);
    }
    return rows.join('\n');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 md:p-6">
      <div className="w-full max-w-6xl h-[88vh] bg-[#0e1525] border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Title bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#131d33] border-b border-slate-700">
          <div className="flex items-center gap-2.5">
            <Network className="w-5 h-5 text-cyan-400" />
            <span className="font-bold text-sm text-white">Wireshark Packet Analyzer — {filename}</span>
            <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              {filtered.length} / {packets.length} packets
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Display Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 bg-[#0b111e] border-b border-slate-800">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Apply a display filter... (e.g. http, dns, tcp, 10.0.0.50, flag)"
            className="flex-1 min-w-[200px] bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono text-emerald-300 focus:outline-none focus:border-cyan-500"
          />
          {selected && selected.tcpStream !== null && streams[selected.tcpStream] && (
            <button
              onClick={() => setShowStreamId(selected.tcpStream!)}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer transition"
            >
              Follow TCP Stream ({selected.tcpStream})
            </button>
          )}
        </div>

        {/* 3-pane Wireshark Layout */}
        <div className="flex-1 grid grid-rows-3 min-h-0 divide-y divide-slate-800">
          {/* Pane 1: Packet List */}
          <div className="overflow-auto">
            <table className="w-full text-left font-mono text-xs border-collapse">
              <thead className="sticky top-0 bg-slate-900 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-1.5 px-3 w-14">No.</th>
                  <th className="py-1.5 px-3 w-24">Time</th>
                  <th className="py-1.5 px-3 w-36">Source</th>
                  <th className="py-1.5 px-3 w-36">Destination</th>
                  <th className="py-1.5 px-3 w-20">Proto</th>
                  <th className="py-1.5 px-3 w-16">Len</th>
                  <th className="py-1.5 px-3">Info</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const active = selected?.no === p.no;
                  return (
                    <tr
                      key={p.no}
                      onClick={() => setSelectedNo(p.no)}
                      className={`cursor-pointer border-b border-slate-800/40 ${
                        active ? 'ring-1 ring-inset ring-cyan-400 bg-cyan-900/40 text-white' : protoColor(p.protocol)
                      }`}
                    >
                      <td className="py-1 px-3">{p.no}</td>
                      <td className="py-1 px-3">{p.time.toFixed(6)}</td>
                      <td className="py-1 px-3">{p.src}</td>
                      <td className="py-1 px-3">{p.dst}</td>
                      <td className="py-1 px-3 font-bold">{p.protocol}</td>
                      <td className="py-1 px-3">{p.length}</td>
                      <td className="py-1 px-3 truncate max-w-md">{p.info}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pane 2: Packet Details Tree */}
          <div className="overflow-auto p-3 bg-[#090e1a] font-mono text-xs text-slate-300 space-y-2">
            {selected ? (
              <>
                <div className="text-cyan-300 font-semibold">
                  Frame {selected.no}: {selected.length} bytes on wire ({selected.length * 8} bits)
                </div>
                {Object.entries(selected.layers).map(([layerName, layerVal]) => (
                  <details key={layerName} open className="bg-slate-900/70 border border-slate-800 rounded-lg p-2">
                    <summary className="cursor-pointer font-semibold text-amber-300 uppercase text-[11px]">
                      {layerName} Layer
                    </summary>
                    <pre className="mt-1.5 text-[11px] text-slate-300 whitespace-pre-wrap break-all pl-3">
                      {JSON.stringify(layerVal, null, 2)}
                    </pre>
                  </details>
                ))}
              </>
            ) : (
              <div className="text-slate-500">Select a packet above to inspect layers.</div>
            )}
          </div>

          {/* Pane 3: Packet Bytes */}
          <div className="overflow-auto p-3 bg-[#060a12] font-mono text-xs text-emerald-300/90">
            {selected ? <pre>{formatHexRows(selected.payloadHex)}</pre> : null}
          </div>
        </div>
      </div>

      {/* Follow TCP Stream Sub-modal */}
      {showStreamId !== null && (
        <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-emerald-500/40 rounded-2xl overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800">
              <span className="font-bold text-sm text-emerald-300">Follow TCP Stream (Stream #{showStreamId})</span>
              <button
                onClick={() => setShowStreamId(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-100 max-h-[60vh] overflow-auto whitespace-pre-wrap bg-[#070b12]">
              {streams[showStreamId]}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};

// ---- HEXEDIT INTERACTIVE INSPECTOR MODAL ----
export const HexEditModal: React.FC<{
  filename: string;
  totalSize: number;
  dataBase64: string;
  onClose: () => void;
}> = ({ filename, totalSize, dataBase64, onClose }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const bytes = useMemo(() => {
    const bin = atob(dataBase64 || '');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }, [dataBase64]);

  const rows = useMemo(() => {
    const list: { offset: number; hex: string[]; ascii: string; matches: boolean }[] = [];
    const q = searchTerm.trim().toLowerCase();
    for (let i = 0; i < bytes.length; i += 16) {
      const slice = bytes.subarray(i, i + 16);
      const hex = Array.from(slice).map((b) => b.toString(16).padStart(2, '0'));
      const ascii = Array.from(slice)
        .map((b) => (b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.'))
        .join('');
      const matches = q ? ascii.toLowerCase().includes(q) || hex.join(' ').includes(q) : false;
      list.push({ offset: i, hex, ascii, matches });
    }
    return list;
  }, [bytes, searchTerm]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl h-[82vh] bg-[#0b101d] border border-slate-700 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 bg-[#131b2e] border-b border-slate-700">
          <div className="flex items-center gap-2.5">
            <Binary className="w-5 h-5 text-amber-400" />
            <span className="font-bold text-sm text-white">HexEdit Read-Only Inspector — {filename}</span>
            <span className="text-xs text-slate-400">({totalSize} bytes total)</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-950 border-b border-slate-800">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Highlight ASCII or hex bytes (e.g. CYBERQUEST, ff d8, Exif)..."
            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono text-amber-200 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex-1 overflow-auto p-4 font-mono text-xs space-y-0.5 bg-[#060911]">
          {rows.map((r) => (
            <div
              key={r.offset}
              className={`flex gap-4 px-2 py-0.5 rounded ${
                r.matches ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40' : 'text-slate-300 hover:bg-slate-900/60'
              }`}
            >
              <span className="text-cyan-400 w-20 shrink-0">{r.offset.toString(16).padStart(8, '0')}</span>
              <span className="flex-1 tracking-wider">{r.hex.join(' ').padEnd(47, ' ')}</span>
              <span className="text-emerald-300 w-44 shrink-0 border-l border-slate-800 pl-3">{r.ascii}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---- SAFE EVIDENCE FILE PREVIEW MODAL ----
export const FilePreviewModal: React.FC<{
  challengeId: string;
  fileId: string;
  allowDownload: boolean;
  isInstructor?: boolean;
  onClose: () => void;
}> = ({ challengeId, fileId, allowDownload, isInstructor, onClose }) => {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');

  React.useEffect(() => {
    api
      .previewFile(challengeId, fileId)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [challengeId, fileId]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[85vh] bg-slate-900 border border-slate-700 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-cyan-400" />
            <span className="font-bold text-sm text-white">{data?.display_name || 'Evidence Preview'}</span>
          </div>
          <div className="flex items-center gap-2">
            {(allowDownload || isInstructor) && (
              <a
                href={api.fileDownloadUrl(challengeId, fileId)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-auto space-y-4">
          {error && <div className="text-rose-400 text-sm">{error}</div>}
          {!data && !error && <div className="text-slate-400 text-sm">Inspecting file safely...</div>}
          {data && (
            <>
              <div className="grid sm:grid-cols-2 gap-3 text-xs bg-slate-950 border border-slate-800 rounded-xl p-3">
                <div>
                  <span className="text-slate-400">Detected Type:</span>{' '}
                  <span className="text-cyan-300 font-mono">{data.detected_type}</span>
                </div>
                <div>
                  <span className="text-slate-400">Size:</span>{' '}
                  <span className="text-white font-mono">{data.file_size} bytes</span>
                </div>
                <div className="sm:col-span-2 break-all">
                  <span className="text-slate-400">SHA-256:</span>{' '}
                  <span className="text-emerald-300 font-mono">{data.sha256_hash}</span>
                </div>
              </div>

              {data.short_type === 'PE/EXE' && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  Executable files are quarantined as inert static-analysis evidence and are never executed.
                </div>
              )}

              {data.is_image && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex justify-center">
                  <img
                    src={api.fileRawUrl(challengeId, fileId)}
                    alt={data.display_name}
                    className="max-h-72 rounded-lg border border-slate-800 object-contain"
                  />
                </div>
              )}

              {data.is_text && data.text_preview !== null && (
                <div>
                  <div className="text-xs font-semibold text-slate-400 mb-1.5">Text Content Preview:</div>
                  <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 max-h-64 overflow-auto whitespace-pre-wrap">
                    {data.text_preview}
                  </pre>
                </div>
              )}

              <div>
                <div className="text-xs font-semibold text-slate-400 mb-1.5">First 512 Bytes (Hex Dump):</div>
                <pre className="p-3 rounded-xl bg-[#060911] border border-slate-800 text-[11px] font-mono text-emerald-300 max-h-64 overflow-auto">
                  {data.hex_preview}
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
