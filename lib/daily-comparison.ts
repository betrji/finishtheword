import type {DailyRun} from './daily';
import {isAdministratorProfile,type State} from './game';

export type FirstRunStats = {
  total: number;
  lower: number;
  equal: number;
  bins: [number,number][];
};

// The profile stores just one run per language. Keep the most recent verified
// first result when a retry or tomorrow's challenge replaces that run.
export function latestFirstRun(run: DailyRun | undefined, now: number) {
  if (!run?.analyticsTracked) return;
  if (run.runNumber === 1 && (run.finished !== undefined || now >= run.deadline)) {
    return {date:run.date, words:run.words.length};
  }
  // A legacy retry without a saved first result cannot establish that score.
  return run.previousFirst;
}

function count(bins: Map<number,number>, words: number) {
  bins.set(words, (bins.get(words) ?? 0) + 1);
}

function stats(bins: Map<number,number>, score: number): FirstRunStats {
  let total = 0, lower = 0;
  for (const [words,frequency] of bins) {
    total += frequency;
    if (words < score) lower += frequency;
  }
  return {total, lower, equal:bins.get(score) ?? 0, bins:[...bins].sort(([a],[b])=>a-b)};
}

export function dailyComparison(state: State, requester: string, result: DailyRun, now: number) {
  const today = new Map<number,number>(), overall = new Map<number,number>();
  const profiles = state.profiles ?? {};
  for (const id in profiles) {
    if (id === requester || id === 'bot') continue;
    const profile = profiles[id];
    const run = profile.daily?.[result.language];
    if (!run || run.language !== result.language || profile.agent || profile.ban ||
        profile.admin || isAdministratorProfile(state,profile)) continue;
    const latest = latestFirstRun(run, now);
    if (!latest) continue;
    count(overall, latest.words);
    // A run can straddle the noon reset. Match its original puzzle date.
    const sameDay = latest.date === result.date ? latest : run.previousFirst;
    if (sameDay?.date === result.date) count(today, sameDay.words);
  }
  return {today:stats(today,result.words.length), overall:stats(overall,result.words.length)};
}
