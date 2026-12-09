import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Loader2,
  X,
} from 'lucide-react';
import { synth } from '../audio/synth';
import { UiScript } from '../data/scriptFilter';
import { useUiScript, useUiText } from '../data/uiScript';
import {
  buildT12ManualPlan,
  downloadT12ManualPdf,
  downloadT12ManualSinglePagePng,
  renderT12ManualPageToCanvas,
  T12_A4_H,
  T12_A4_W,
} from '../utils/t12ManualPdf';

export interface T12ManualModalProps {
  open: boolean;
  onClose: () => void;
}

export const T12ManualModal: React.FC<T12ManualModalProps> = ({ open, onClose }) => {
  const t = useUiText();
  const appScript = useUiScript();

  const [pdfScript, setPdfScript] = useState<UiScript>(appScript === 'trad' ? 'trad' : 'simp');
  const [pageIdx, setPageIdx] = useState<number>(0);
  const [exporting, setExporting] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [justDownloaded, setJustDownloaded] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const plan = useMemo(() => buildT12ManualPlan(pdfScript), [pdfScript]);
  const safePageIdx = Math.max(0, Math.min(plan.length - 1, pageIdx));
  const activeSpec = plan[safePageIdx];

  // Sync default script when modal opens
  useEffect(() => {
    if (open) {
      setPdfScript(appScript === 'trad' ? 'trad' : 'simp');
      setJustDownloaded(false);
    }
  }, [open, appScript]);

  // Render active A4 page cleanly to the preview canvas whenever page/script/open changes
  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    // Wait briefly for web fonts if still loading, then draw crisp 0.72x preview
    const draw = () => {
      if (!canvasRef.current) return;
      renderT12ManualPageToCanvas(canvasRef.current, safePageIdx, {
        script: pdfScript,
        scale: 0.72,
      });
    };
    draw();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(draw).catch(() => {});
    }
  }, [open, safePageIdx, pdfScript]);

  // Keyboard shortcuts (Escape / Left / Right)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPageIdx((p) => Math.max(0, p - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPageIdx((p) => Math.min(plan.length - 1, p + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, plan.length]);

  if (!open) return null;

  const handleDownloadPdf = async () => {
    if (exporting) return;
    synth.playClick();
    setExporting(true);
    setJustDownloaded(false);
    setProgress({ done: 0, total: plan.length });
    try {
      await downloadT12ManualPdf({
        script: pdfScript,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      setJustDownloaded(true);
      window.setTimeout(() => setJustDownloaded(false), 3200);
    } finally {
      setExporting(false);
      setProgress(null);
    }
  };

  const handleDownloadPng = () => {
    synth.playClick();
    downloadT12ManualSinglePagePng(safePageIdx, pdfScript);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#0e1116]/90 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('平移流 T12 完整使用說明書與 PDF 下載')}
    >
      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-[var(--dojo-border)] bg-[var(--dojo-surface)] text-[var(--dojo-text)] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] flex items-center justify-center text-[var(--dojo-ochre)] shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-[var(--dojo-text-bright)] truncate">
              {t('平移流 T12 · 完整使用說明書與 338 字根總表（A4 可列印版）')}
            </h2>
            <p className="text-[11px] font-mono-tabular text-[var(--dojo-text-muted)]">
              {t(`共 ${plan.length} 頁 A4 直式排版 · 含左右手平移畫布、手勢教學、彩墨拆字、全部 338 字根、140 高頻二簡與 7 天課表`)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Script switch for exported PDF */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface-inset)] border border-[var(--dojo-border)]">
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setPdfScript('simp');
              }}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pdfScript === 'simp'
                  ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-ochre)] font-semibold'
                  : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
              }`}
            >
              简体中文 PDF
            </button>
            <button
              type="button"
              onClick={() => {
                synth.playClick();
                setPdfScript('trad');
              }}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pdfScript === 'trad'
                  ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-ochre)] font-semibold'
                  : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)]'
              }`}
            >
              繁體中文 PDF
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-2)] text-[var(--dojo-text)] hover:border-[var(--dojo-ochre)] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{t('導出本頁 PNG')}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exporting}
            className="inline-flex items-center gap-2 px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg bg-[var(--dojo-ochre)] text-[#0b1017] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-70"
          >
            {exporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="font-mono-tabular">
                  {t(`正在生成第 ${progress?.done ?? 1} / ${progress?.total ?? plan.length} 頁…`)}
                </span>
              </>
            ) : justDownloaded ? (
              <>
                <Check className="w-4 h-4" />
                <span>{t('PDF 已開始下載')}</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>{t(`一鍵下載完整 PDF（${plan.length} 頁）`)}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              synth.playClick();
              onClose();
            }}
            aria-label={t('關閉說明書預覽')}
            className="p-2 rounded-lg border border-[var(--dojo-border)] bg-[var(--dojo-surface-inset)] text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text-bright)] hover:border-[var(--dojo-ochre)] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Body: Left TOC + Right A4 Live Preview */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Table of Contents Sidebar */}
        <aside className="lg:w-72 border-b lg:border-b-0 lg:border-r border-[var(--dojo-border)] bg-[var(--dojo-surface)]/95 overflow-x-auto lg:overflow-y-auto shrink-0">
          <div className="p-3 sm:p-4">
            <div className="hidden lg:flex items-center justify-between text-[11px] font-mono-tabular text-[var(--dojo-text-muted)] pb-2 mb-2 border-b border-[var(--dojo-border)]">
              <span>{t('全書目次導航')}</span>
              <span>{plan.length} {t('頁 A4')}</span>
            </div>

            <nav className="flex lg:flex-col gap-1.5">
              {plan.map((p) => {
                const active = p.index === safePageIdx;
                return (
                  <button
                    key={p.index}
                    type="button"
                    onClick={() => {
                      synth.playClick();
                      setPageIdx(p.index);
                    }}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors whitespace-nowrap lg:whitespace-normal shrink-0 cursor-pointer border ${
                      active
                        ? 'border-[var(--dojo-ochre)] bg-[var(--dojo-ochre-wash)]/70 text-[var(--dojo-text-bright)]'
                        : 'border-transparent hover:bg-[var(--dojo-surface-2)]/70 text-[var(--dojo-text-sub)]'
                    }`}
                  >
                    <span
                      className={`font-mono-tabular text-xs font-bold shrink-0 ${
                        active ? 'text-[var(--dojo-ochre)]' : 'text-[var(--dojo-text-muted)]'
                      }`}
                    >
                      {String(p.pageNum).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{p.shortNavTitle}</div>
                      <div className="hidden lg:block text-[10px] text-[var(--dojo-text-muted)] truncate mt-0.5">
                        {p.chapterTag}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main A4 Page Preview Stage */}
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#181b21]">
          {/* Page navigation strip */}
          <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-white/10 bg-[#14171c] text-xs text-white/80 shrink-0">
            <div className="truncate font-medium">
              <span className="font-mono-tabular text-[var(--dojo-ochre)] font-bold mr-2">
                P.{String(activeSpec?.pageNum ?? 1).padStart(2, '0')}
              </span>
              <span>{activeSpec?.title}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setPageIdx((p) => Math.max(0, p - 1));
                }}
                disabled={safePageIdx <= 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-35 whitespace-nowrap cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>{t('上一頁')}</span>
              </button>
              <span className="font-mono-tabular text-white/70 px-1">
                {safePageIdx + 1} / {plan.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  synth.playClick();
                  setPageIdx((p) => Math.min(plan.length - 1, p + 1));
                }}
                disabled={safePageIdx >= plan.length - 1}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-35 whitespace-nowrap cursor-pointer"
              >
                <span>{t('下一頁')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Scrollable A4 Canvas Sheet */}
          <div className="flex-1 overflow-auto p-4 sm:p-6 flex justify-center items-start">
            <div
              className="bg-white shadow-2xl rounded-sm overflow-hidden shrink-0"
              style={{
                width: 'min(100%, 820px)',
                aspectRatio: `${T12_A4_W} / ${T12_A4_H}`,
              }}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-full block"
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
