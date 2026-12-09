import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileJson,
  Moon,
  Sun,
  Trash2,
  Upload,
  Vibrate,
  X,
} from 'lucide-react';
import { exportSaveJson, validateAndParseImport } from '../utils/storage.js';
import { haptics } from '../utils/haptics.js';

export function SettingsModal({
  save,
  onClose,
  onToggleTheme,
  onToggleHaptics,
  onImportSave,
  onResetSave,
}) {
  const isDark = save.settings.theme === 'dark';
  const fileInputRef = useRef(null);

  const [copied, setCopied] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'error', text: string }
  const [confirmReset, setConfirmReset] = useState(false);

  const trackedCountries = Object.keys(save.mastery || {}).length;
  let totalGames = 0;
  for (const byCont of Object.values(save.records || {})) {
    for (const rec of Object.values(byCont || {})) {
      totalGames += rec.gamesPlayed || 0;
    }
  }

  const handleDownloadExport = () => {
    haptics.tap();
    const json = exportSaveJson(save);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `geoquiz-backup-${dateStr}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setFeedback({ type: 'ok', text: `Exported backup (${totalGames} rounds, ${trackedCountries} countries).` });
  };

  const handleCopyExport = async () => {
    haptics.tap();
    const json = exportSaveJson(save);
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setFeedback({ type: 'ok', text: 'Backup JSON copied to clipboard.' });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setFeedback({ type: 'error', text: 'Clipboard unavailable. Use Download JSON instead.' });
    }
  };

  const applyImportText = (raw) => {
    const parsed = validateAndParseImport(raw);
    if (!parsed.ok) {
      haptics.wrong();
      setFeedback({ type: 'error', text: parsed.error });
      return;
    }
    haptics.correct();
    onImportSave(parsed.data);
    setShowPaste(false);
    setPasteText('');
    setFeedback({ type: 'ok', text: 'Progress restored successfully!' });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      applyImportText(String(reader.result || ''));
    };
    reader.onerror = () => {
      setFeedback({ type: 'error', text: 'Could not read selected file.' });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleReset = () => {
    if (!confirmReset) {
      haptics.tap();
      setConfirmReset(true);
      return;
    }
    haptics.wrong();
    onResetSave();
    setConfirmReset(false);
    setFeedback({ type: 'ok', text: 'All records and mastery cleared.' });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[420px] max-h-[88dvh] overflow-y-auto rounded-3xl border border-slate-200 dark:border-white/[0.1] bg-[#F3F5FA] dark:bg-[#0E1424] p-4 shadow-2xl animate-fade-up safe-bottom">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 dark:border-white/[0.08]">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Settings & Backup</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {totalGames} rounds · {trackedCountries} countries tracked
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onClose();
            }}
            aria-label="Close settings"
            className="bento-btn w-9 h-9 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Toast */}
        {feedback && (
          <div
            className={`mb-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-400/30'
                : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:border-rose-400/30'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="space-y-3">
          {/* Preferences Bento Card */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] divide-y divide-slate-100 dark:divide-white/[0.06]">
            {/* Theme Row */}
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                onToggleTheme();
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-amber-300 flex items-center justify-center">
                  {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Appearance
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isDark ? 'OLED Dark Mode' : 'Crisp Light Mode'}
                  </div>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/[0.07] text-xs font-semibold text-slate-700 dark:text-slate-200">
                {isDark ? 'Dark' : 'Light'}
              </span>
            </button>

            {/* Haptics Row */}
            <button
              type="button"
              onClick={() => {
                onToggleHaptics();
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 flex items-center justify-center">
                  <Vibrate className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Haptic Feedback
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Android touch vibration pulses
                  </div>
                </div>
              </div>
              <div
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  save.settings.haptics ? 'bg-indigo-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    save.settings.haptics ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </button>
          </div>

          {/* Export / Import Progress (PWA -> Capacitor APK Migration) */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#141B2D] p-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-400 flex items-center justify-center shrink-0">
                <FileJson className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  Transfer Progress (JSON)
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Move records between PWA and Capacitor APK
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadExport}
                className="bento-btn h-11 px-3 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Export JSON</span>
              </button>

              <button
                type="button"
                onClick={handleCopyExport}
                className="bento-btn h-11 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied!' : 'Copy JSON'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  fileInputRef.current?.click();
                }}
                className="bento-btn h-11 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                <span>Import File</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  haptics.tap();
                  setShowPaste((v) => !v);
                }}
                className="bento-btn h-11 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <span>{showPaste ? 'Hide Paste' : 'Paste JSON'}</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />

            {showPaste && (
              <div className="space-y-2 pt-1">
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={4}
                  placeholder='Paste your exported {"app":"GeoQuiz",...} backup JSON here'
                  className="w-full rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F1A] p-2.5 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 select-text"
                />
                <button
                  type="button"
                  onClick={() => applyImportText(pasteText)}
                  disabled={!pasteText.trim()}
                  className="bento-btn w-full h-10 rounded-xl bg-emerald-600 disabled:opacity-40 text-white text-xs font-bold"
                >
                  Restore Pasted Backup
                </button>
              </div>
            )}
          </div>

          {/* Danger Zone: Reset */}
          <button
            type="button"
            onClick={handleReset}
            className={`bento-btn w-full h-11 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 ${
              confirmReset
                ? 'bg-rose-600 text-white border-rose-500'
                : 'border-rose-200 dark:border-rose-500/25 bg-rose-50/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300'
            }`}
          >
            <Trash2 className="w-4 h-4" />
            <span>{confirmReset ? 'Tap Again to Permanently Reset' : 'Reset All Records'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
