import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Download,
  Eye,
  EyeOff,
  Printer,
  X,
} from 'lucide-react';
import {
  buildSymbolPalaceChamber,
  MUSCLE_SUPER_CLUSTERS,
} from '../data/symbolPalace';
import { ScriptMode } from '../data/scriptFilter';
import { useUiText } from '../data/uiScript';
import { synth } from '../audio/synth';
import { SymbolPalaceSvg } from './SymbolPalaceSvg';
import { PrintableTopologySheets } from './PrintableTopologySheets';
import {
  buildSymbolPalacePrintDataUrl,
  exportSymbolPalacePosterPng,
} from '../utils/symbolPalaceExport';

interface SymbolPalaceAtlasModalProps {
  open: boolean;
  activeKey: string;
  scriptMode: ScriptMode;
  isWash: boolean;
  onClose: () => void;
  onSelectKey: (key: string) => void;
}

export const SymbolPalaceAtlasModal: React.FC<SymbolPalaceAtlasModalProps> = ({
  open,
  activeKey,
  scriptMode,
  isWash,
  onClose,
  onSelectKey,
}) => {
  const t = useUiText();
  const [showCodes, setShowCodes] = useState<boolean>(false);
  const [showFingerVector, setShowFingerVector] = useState<boolean>(false);
  const [printUrls, setPrintUrls] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    const clearPrint = () => setPrintUrls([]);
    window.addEventListener('afterprint', clearPrint);
    return () => window.removeEventListener('afterprint', clearPrint);
  }, []);

  const chambersByKey = useMemo(() => {
    const map: Record<string, ReturnType<typeof buildSymbolPalaceChamber>> = {};
    for (const c of MUSCLE_SUPER_CLUSTERS) {
      for (const k of c.keys) {
        map[k] = buildSymbolPalaceChamber(k, scriptMode);
      }
    }
    return map;
  }, [scriptMode]);

  const handleExportPng = useCallback(() => {
    synth.playClick();
    exportSymbolPalacePosterPng({
      scriptMode,
      isWash,
      showCodes,
      showFingerVector,
    });
    setNotice(t('已匯出 3508×2480 高清焦形記憶宮殿總圖 PNG'));
    window.setTimeout(() => setNotice(null), 3200);
  }, [isWash, scriptMode, showCodes, showFingerVector, t]);

  const handlePrint = useCallback(() => {
    synth.playClick();
    // Always generate a crisp Xuan-paper print sheet so paper prints stay ink-friendly & razor sharp
    const url = buildSymbolPalacePrintDataUrl({
      scriptMode,
      isWash: true,
      showCodes,
      showFingerVector,
    });
    setPrintUrls([url]);
    window.setTimeout(() => {
      window.print();
    }, 120);
  }, [scriptMode, showCodes, showFingerVector]);

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex flex-col bg-[var(--dojo-bg)]/96 backdrop-blur-md overflow-hidden wash-enter"
        role="dialog"
        aria-modal="true"
        aria-label={t('二十焦形記憶宮殿總圖')}
      >
        {/* Top Bar */}
        <header className="shrink-0 h-14 px-4 sm:px-6 border-b border-[var(--dojo-border)] bg-[var(--dojo-header)] flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-3">
            <h2 className="font-display text-sm sm:text-base font-bold text-[var(--dojo-text-bright)] truncate">
              {t('二十焦形記憶宮殿總圖')}
            </h2>
            <span className="hidden lg:inline text-xs text-[var(--dojo-text-muted)] truncate">
              {t('20 標準拓撲符號主軸 · 四大肌肉集群 · 字根依字頻由起筆排布 · 點擊任意宮位即刻巡航')}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setShowCodes((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                showCodes
                  ? 'bg-[var(--dojo-pine-wash)] border-[var(--dojo-pine)]/45 text-[var(--dojo-pine-text)]'
                  : 'bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
              }`}
            >
              {showCodes ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{t('顯示編碼')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setShowFingerVector((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                showFingerVector
                  ? 'bg-[var(--dojo-ochre-wash)] border-[var(--dojo-ochre)]/45 text-[var(--dojo-ochre)]'
                  : 'bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] border-[var(--dojo-border)] text-[var(--dojo-text-sub)]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('指法矢量')}</span>
            </button>

            <button
              type="button"
              onClick={handleExportPng}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('匯出高清 PNG')}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--dojo-pine)]/45 bg-[var(--dojo-pine-wash)] hover:bg-[var(--dojo-pine)]/25 text-[var(--dojo-pine-text)] transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('列印 A4 圖譜')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                synth.playClick();
                onClose();
              }}
              aria-label={t('關閉總圖')}
              className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--dojo-surface)] hover:bg-[var(--dojo-surface-2)] border border-[var(--dojo-border)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {notice && (
          <div className="shrink-0 px-6 py-1.5 text-xs text-center bg-[var(--dojo-pine-wash)] text-[var(--dojo-pine-text)] border-b border-[var(--dojo-pine)]/25">
            {notice}
          </div>
        )}

        {/* Scrollable 4-Cluster Atlas Canvas */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5">
          <div className="max-w-7xl mx-auto space-y-6">
            {/* Compact Frequency & Reading Legend */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-[var(--dojo-border)] bg-[var(--dojo-surface)]/75 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 text-[var(--dojo-text-bright)] font-medium">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: isWash ? '#1D2926' : '#EEF6F2' }}
                  />
                  {t('高頻起勢（符號起點）')}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--dojo-text-sub)]">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: isWash ? '#237A6E' : '#7ED2C6' }}
                  />
                  {t('中頻行筆')}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--dojo-text-sub)]">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: isWash ? '#8B6854' : '#B99F84' }}
                  />
                  {t('低頻收尾')}
                </span>
              </div>
              <span className="text-[var(--dojo-text-muted)]">
                {t('帶圓環者為該鍵最高頻首根 · 點擊任意焦形宮即刻進入巡航')}
              </span>
            </div>

            {/* 4 Muscle-Memory Super-Clusters */}
            {MUSCLE_SUPER_CLUSTERS.map((cluster) => {
              const accent = isWash ? cluster.washAccentHex : cluster.accentHex;
              return (
                <section key={cluster.id} className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b border-[var(--dojo-border)]">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: accent }}
                      />
                      <h3 className="font-display text-sm sm:text-base font-bold text-[var(--dojo-text-bright)]">
                        {t(`集群 ${cluster.order} · ${cluster.title}`)}
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--dojo-text-sub)]">
                      {t(cluster.mantra)}
                    </p>
                  </div>

                  <div
                    className={`grid gap-3 ${
                      cluster.keys.length === 6
                        ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
                        : cluster.keys.length === 4
                          ? 'grid-cols-2 sm:grid-cols-4'
                          : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
                    }`}
                  >
                    {cluster.keys.map((k) => {
                      const model = chambersByKey[k];
                      const isCurrent = activeKey.toLowerCase() === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            synth.playClick();
                            onSelectKey(k);
                            onClose();
                          }}
                          className={`group text-left rounded-xl border p-2.5 flex flex-col transition-all cursor-pointer ${
                            isCurrent
                              ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/55 shadow-md'
                              : 'border-[var(--dojo-border)] bg-[var(--dojo-surface)] hover:border-[var(--dojo-border-strong)] hover:bg-[var(--dojo-surface-2)]/70'
                          }`}
                        >
                          {/* Card Top Header */}
                          <div className="flex items-center justify-between gap-1 pb-1.5 border-b border-[var(--dojo-border)]/70">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="font-mono-tabular text-sm font-bold uppercase"
                                style={{ color: accent }}
                              >
                                {k}
                              </span>
                              <span className="font-display text-sm font-bold text-[var(--dojo-text-bright)] truncate">
                                {model.spec.symbol} {t(model.spec.name)}
                              </span>
                            </div>
                            <span className="font-mono-tabular text-[10px] text-[var(--dojo-text-muted)] shrink-0">
                              {model.steps.length}{t('根')}
                            </span>
                          </div>

                          {/* Crisp Square Symbol Palace Preview */}
                          <div className="relative aspect-square w-full my-1">
                            <SymbolPalaceSvg
                              model={model}
                              isWash={isWash}
                              showFingerVector={showFingerVector}
                              showCodes={showCodes}
                              compact
                            />
                          </div>

                          {/* Card Footer: Finger Route + Muscle Cue */}
                          <div className="pt-1 border-t border-[var(--dojo-border)]/60 flex flex-col gap-0.5">
                            <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[var(--dojo-text-muted)]">
                              <span>{t(model.spec.fingerRoute)}</span>
                              <span className="opacity-0 group-hover:opacity-100 text-[var(--dojo-pine-text)] transition-opacity">
                                {t('巡航 →')}
                              </span>
                            </div>
                            <p className="text-[11px] text-[var(--dojo-text-sub)] leading-snug truncate">
                              {t(model.spec.muscleCue)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>

      <PrintableTopologySheets urls={printUrls} />
    </>
  );
};
