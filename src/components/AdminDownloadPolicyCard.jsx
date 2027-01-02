import { useEffect, useState } from 'react';
import { ShieldCheck, Clock, Download, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  subscribeDownloadPolicy,
  saveDownloadPolicy,
  formatCountdown,
  formatDeadlineDate,
} from '../utils/downloadLockPolicy';

export default function AdminDownloadPolicyCard() {
  const [policy, setPolicy] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [defaultLimit, setDefaultLimit] = useState(3);
  const [maxOpens, setMaxOpens] = useState(3);
  const [lockHours, setLockHours] = useState(24);
  const [customDateTime, setCustomDateTime] = useState('');

  useEffect(() => {
    const unsub = subscribeDownloadPolicy((next) => {
      setPolicy(next);
      setDefaultLimit(next.defaultLimit);
      setMaxOpens(next.maxOpens);
      setLockHours(next.lockHours);
      if (next.timerUntilMs) {
        const d = new Date(next.timerUntilMs);
        const pad = (n) => String(n).padStart(2, '0');
        setCustomDateTime(
          `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
        );
      } else {
        setCustomDateTime('');
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const flash = (msg) => {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const applyPatch = async (patch, label) => {
    setSaving(true);
    try {
      await saveDownloadPolicy(patch);
      flash(label || 'Download policy updated!');
    } finally {
      setSaving(false);
    }
  };

  const remainingMs = policy?.timerUntilMs ? Math.max(0, policy.timerUntilMs - nowMs) : 0;

  return (
    <div className="bg-[#FFFBF4] border border-[#E2D4BC] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#6B3E16] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#1F140A]">
              Print &amp; Download Policy (Site Timer &amp; 24h Lock)
            </h3>
            <p className="text-[11px] text-[#7C654E]">
              Controls the Worship-style Print &amp; Download modal across all posts &amp; files
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() =>
            applyPatch(
              { enabled: policy?.enabled === false },
              policy?.enabled === false ? 'Downloads enabled!' : 'Downloads paused!'
            )
          }
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
            policy?.enabled !== false
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
              : 'bg-rose-600 hover:bg-rose-700 text-white'
          }`}
        >
          {policy?.enabled !== false ? '● Downloads ON' : '○ Downloads Paused'}
        </button>
      </div>

      {/* Timer quick presets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#DFC8A2] bg-white p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6B4423]">
              <Clock className="w-3.5 h-3.5" /> Admin Site Timer
            </span>
            <span className="text-xs font-extrabold text-[#1F140A] tabular-nums">
              {policy?.timerUntilMs
                ? remainingMs > 0
                  ? formatCountdown(remainingMs)
                  : 'Expired'
                : 'No Limit'}
            </span>
          </div>
          {policy?.timerUntilMs > 0 && (
            <div className="text-[11px] text-[#7C654E]">
              Until {formatDeadlineDate(policy.timerUntilMs)}
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: '+1h', ms: 3600e3 },
              { label: '+6h', ms: 6 * 3600e3 },
              { label: '+12h', ms: 12 * 3600e3 },
              { label: '+24h', ms: 24 * 3600e3 },
              { label: '+7d', ms: 7 * 86400e3 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={saving}
                onClick={() =>
                  applyPatch({ timerUntilMs: Date.now() + p.ms }, `Timer set to ${p.label}`)
                }
                className="px-2.5 py-1 rounded-lg bg-[#FAF1E1] hover:bg-[#F2E2C4] border border-[#D4C0A1] text-[11px] font-bold text-[#3D2411] cursor-pointer"
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              disabled={saving}
              onClick={() => applyPatch({ timerUntilMs: 0 }, 'Timer cleared (no limit)')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Clear
            </button>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <input
              type="datetime-local"
              value={customDateTime}
              onChange={(e) => setCustomDateTime(e.target.value)}
              className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
            />
            <button
              type="button"
              disabled={saving || !customDateTime}
              onClick={() => {
                const ms = new Date(customDateTime).getTime();
                if (Number.isFinite(ms) && ms > 0) {
                  applyPatch({ timerUntilMs: ms }, 'Custom site timer saved!');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-[#6B3E16] hover:bg-[#522E0F] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              Set
            </button>
          </div>
        </div>

        {/* Limits & Lock Settings */}
        <div className="rounded-xl border border-[#DFC8A2] bg-white p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#6B4423]">
            <Download className="w-3.5 h-3.5" /> Quota &amp; Lock File Settings
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="block text-[10px] font-bold text-[#7C654E] uppercase">
              Site Limit
              <input
                type="number"
                min={0}
                max={999}
                value={defaultLimit}
                onChange={(e) => setDefaultLimit(Number(e.target.value))}
                className="mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-[#1F140A]"
              />
            </label>
            <label className="block text-[10px] font-bold text-[#7C654E] uppercase">
              Max Opens
              <input
                type="number"
                min={1}
                max={50}
                value={maxOpens}
                onChange={(e) => setMaxOpens(Number(e.target.value))}
                className="mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-[#1F140A]"
              />
            </label>
            <label className="block text-[10px] font-bold text-[#7C654E] uppercase">
              Lock Hours
              <input
                type="number"
                min={1}
                max={720}
                value={lockHours}
                onChange={(e) => setLockHours(Number(e.target.value))}
                className="mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-[#1F140A]"
              />
            </label>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            {savedMsg ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" /> {savedMsg}
              </span>
            ) : (
              <span className="text-[11px] text-[#7C654E]">
                PDF button is automatically Admin-only
              </span>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                applyPatch(
                  { defaultLimit, maxOpens, lockHours },
                  'Quota & lock settings saved!'
                )
              }
              className="px-3.5 py-1.5 rounded-lg bg-[#6B3E16] hover:bg-[#522E0F] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              Save Policy
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
