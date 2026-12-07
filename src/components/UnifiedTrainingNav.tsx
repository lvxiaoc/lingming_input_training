import React from 'react';
import { Home } from 'lucide-react';
import { useUiText } from '../data/uiScript';
import { synth } from '../audio/synth';

export type TrainingShellMode =
  | 'reflex'
  | 'palace_walk'
  | 'topology_muscle'
  | 'palm_gesture'
  | 'hand_3d'
  | 'decomposition';

export interface UnifiedTrainingNavProps {
  activeMode: TrainingShellMode;
  onBackToHome: () => void;
  onSelectMode: (mode: TrainingShellMode) => void;
}

const TRAINING_MODES: Array<{
  id: TrainingShellMode;
  label: string;
  tip: string;
}> = [
  {
    id: 'reflex',
    label: '宮殿反射',
    tip: '第一步 · 記憶宮殿反射（Alice 分離鍵盤與擊鍵雲圖）',
  },
  {
    id: 'palace_walk',
    label: '宮殿巡航',
    tip: '第一步 · 記憶宮殿巡航（基本雲圖、焦形符號宮與萬象變根）',
  },
  {
    id: 'topology_muscle',
    label: '焦點肌肉',
    tip: '第二步 · 拓撲焦點肌肉訓練（20 鍵隨速收斂與擴張）',
  },
  {
    id: 'palm_gesture',
    label: '靈手仿動',
    tip: '第二步 · 半透明雙手掌勢訓練（以手掌動態模仿取代字根尋鍵）',
  },
  {
    id: 'hand_3d',
    label: '3D 掌影',
    tip: '3D 建模掌影實驗室（共焦延伸視角、5 種觀察角度與 5 種手部視覺呈現）',
  },
  {
    id: 'decomposition',
    label: '拆字訓練',
    tip: '第三步 · 拆字四則、查字拆碼與通理自測',
  },
];

/**
 * Unified top-left navigation & training-mode switcher shared across all core training views.
 * Keeps `返回首頁` and the 4 core training lenses anchored in the exact same position
 * so switching modes feels calm, immediate, and spatially consistent.
 */
export const UnifiedTrainingNav: React.FC<UnifiedTrainingNavProps> = ({
  activeMode,
  onBackToHome,
  onSelectMode,
}) => {
  const t = useUiText();

  return (
    <div className="flex items-center gap-2 min-w-0 shrink-0">
      <button
        type="button"
        onClick={() => {
          synth.playClick();
          onBackToHome();
        }}
        title={t('返回主頁選單')}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--dojo-border-strong)] bg-[var(--dojo-surface)]/90 hover:bg-[var(--dojo-surface-2)] text-[var(--dojo-text)] hover:text-[var(--dojo-text-bright)] transition-colors whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-xs"
      >
        <Home className="w-3.5 h-3.5 shrink-0 text-[var(--dojo-text-sub)]" />
        <span>{t('返回首頁')}</span>
      </button>

      <nav
        aria-label={t('切換核心訓練模式')}
        className="inline-flex items-center p-0.5 rounded-lg bg-[var(--dojo-surface-inset)]/90 border border-[var(--dojo-border)] backdrop-blur-xs shrink-0"
      >
        {TRAINING_MODES.map((item) => {
          const isActive = item.id === activeMode;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              title={t(item.tip)}
              onClick={() => {
                if (isActive) return;
                synth.playClick();
                onSelectMode(item.id);
              }}
              className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[var(--dojo-surface-2)] text-[var(--dojo-text-bright)] font-semibold shadow-xs'
                  : 'text-[var(--dojo-text-sub)] hover:text-[var(--dojo-text)] font-medium'
              }`}
            >
              {t(item.label)}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
