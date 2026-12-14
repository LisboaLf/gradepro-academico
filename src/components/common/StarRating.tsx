import React from 'react';
import { Star } from 'lucide-react';
import type { DifficultyLevel } from '../../types';

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  1: '1 ★ — Muito Fácil',
  2: '2 ★ — Fácil',
  3: '3 ★ — Moderada',
  4: '4 ★ — Difícil',
  5: '5 ★ — Muito Difícil',
};

export function getDifficultyBadgeColors(difficulty: number): string {
  if (difficulty <= 2) {
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
  if (difficulty === 3) {
    return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
  }
  if (difficulty === 4) {
    return 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30';
  }
  return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
}

function getStarActiveColor(value: DifficultyLevel): string {
  if (value <= 2) return 'text-emerald-500 fill-emerald-500';
  if (value === 3) return 'text-amber-500 fill-amber-500';
  if (value === 4) return 'text-orange-500 fill-orange-500';
  return 'text-rose-500 fill-rose-500';
}

interface StarRatingProps {
  value: DifficultyLevel;
  onChange?: (next: DifficultyLevel) => void;
  size?: 'xs' | 'sm' | 'md';
  readOnly?: boolean;
  showLabel?: boolean;
}

export const StarRating: React.FC<StarRatingProps> = ({
  value,
  onChange,
  size = 'sm',
  readOnly = false,
  showLabel = false,
}) => {
  const levels: DifficultyLevel[] = [1, 2, 3, 4, 5];
  const iconCls =
    size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4.5 h-4.5';
  const activeColor = getStarActiveColor(value);

  return (
    <div
      className="inline-flex items-center gap-1.5"
      title={DIFFICULTY_LABELS[value]}
    >
      <div className="inline-flex items-center gap-0.5">
        {levels.map((lvl) => {
          const filled = lvl <= value;
          return (
            <button
              key={lvl}
              type="button"
              disabled={readOnly}
              onClick={(e) => {
                e.stopPropagation();
                if (!readOnly) onChange?.(lvl);
              }}
              aria-label={DIFFICULTY_LABELS[lvl]}
              title={DIFFICULTY_LABELS[lvl]}
              className={`p-0.5 rounded transition-transform ${
                readOnly
                  ? 'cursor-default'
                  : 'cursor-pointer hover:scale-110 focus:outline-none'
              }`}
            >
              <Star
                className={`${iconCls} transition-colors ${
                  filled
                    ? activeColor
                    : 'text-zinc-300 dark:text-zinc-700 fill-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>
      {showLabel && (
        <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
          {DIFFICULTY_LABELS[value]}
        </span>
      )}
    </div>
  );
};
