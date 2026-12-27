/**
 * One number per day for the colour charts on the Progress tab: how much of the day's worship and goals got done.
 * It averages the five prayers and the day's scheduled goals; a day with nothing logged has no score (shown grey,
 * not red), so days before the app was installed don't count against anyone.
 */
export interface ScoreInput {
  prayers: number;
  goalsDone: number;
  goalsScheduled: number;
  /** A sister's period day: prayers are left out of the score. */
  excused?: boolean;
}

export function dayScore(d: ScoreInput): number | null {
  if (d.excused) {
    if (d.goalsDone <= 0) return null;
    return d.goalsScheduled > 0 ? Math.min(d.goalsDone, d.goalsScheduled) / d.goalsScheduled : 1;
  }
  if (d.prayers <= 0 && d.goalsDone <= 0) return null;
  const parts = [Math.min(5, d.prayers) / 5];
  if (d.goalsScheduled > 0) parts.push(Math.min(d.goalsDone, d.goalsScheduled) / d.goalsScheduled);
  return parts.reduce((a, b) => a + b, 0) / parts.length;
}

/** 0 = nothing logged; 1 (under a quarter) … 5 (everything done). */
export type ScoreLevel = 0 | 1 | 2 | 3 | 4 | 5;

export function scoreLevel(score: number | null): ScoreLevel {
  if (score == null || score <= 0) return 0;
  if (score >= 0.999) return 5;
  if (score >= 0.75) return 4;
  if (score >= 0.5) return 3;
  if (score >= 0.25) return 2;
  return 1;
}

/** Red → orange → yellow → light green → green; level 0 uses the theme's empty-cell colour. */
export const SCORE_COLORS: Record<Exclude<ScoreLevel, 0>, string> = {
  1: '#E35D5B',
  2: '#EE8A3C',
  3: '#E3BA3A',
  4: '#8CC665',
  5: '#2E9E5B',
};

/** Average of the days that have a score (null when none has). */
export function averageScore(days: ScoreInput[]): number | null {
  const s = days.map(dayScore).filter((x): x is number => x != null);
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
}

/** Fraction done → level, for single measures such as "4 of 5 prayers". */
export function fractionLevel(done: number, target: number): ScoreLevel {
  if (target <= 0) return done > 0 ? 5 : 0;
  return scoreLevel(done <= 0 ? null : done / target);
}
