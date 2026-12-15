import {dailyDate,type DailyRun,type Language} from './daily';
import type {State} from './game';

export type ChainCounts = {starts:number; retries:number; ended:number; solved:number; words:number};
type ChainDay = {players:number; languages:Partial<Record<Language,ChainCounts>>};
export type ChainAnalytics = {since:number; days:Record<string,ChainDay>};
const languages: Language[] = ['en','es','de'];
const empty = (): ChainCounts => ({starts:0,retries:0,ended:0,solved:0,words:0});
function add(total:ChainCounts, counts:ChainCounts) {
  for (const key of Object.keys(counts) as (keyof ChainCounts)[]) total[key] += counts[key];
}

export function chainBucket(tracking:ChainAnalytics,date:string,language:Language) {
  const bucket = tracking.days[date] ??= {players:0,languages:{}};
  return {bucket,counts:bucket.languages[language] ??= empty()};
}

export function recordChainEnd(tracking: ChainAnalytics | undefined, run: DailyRun) {
  const counts = tracking?.days[run.date]?.languages[run.language];
  if (!run.analyticsTracked || !counts) return;
  counts.ended++;
  counts.words += run.words.length;
  if (run.completed) counts.solved++;
}

export function dailyChainReport(tracking:ChainAnalytics|undefined, days:number, now:number, profiles?:State['profiles']) {
  // A tab can close after the goal without sending the final poll. Include
  // these expired attempts in a read-only copy until the next visit saves them.
  // Keep the original start-only treatment for unsolved, abandoned runs.
  if (tracking && profiles) {
    tracking = structuredClone(tracking);
    for (const profile of Object.values(profiles)) {
      if (!profile.daily) continue;
      for (const run of Object.values(profile.daily)) {
        if (run?.completed && !run.finished && now >= run.deadline) recordChainEnd(tracking, run);
      }
    }
  }
  const end = Date.parse(dailyDate(now));
  const totals = empty();
  const byLanguage = languages.map(language=>({language,...empty()}));
  const recent = Array.from({length:days},(_,index)=>{
    const date = new Date(end-index*86400000).toISOString().slice(0,10);
    const bucket = tracking?.days[date];
    const counts=empty();
    for (const language of byLanguage) {
      const languageCounts=bucket?.languages[language.language];
      if (languageCounts) { add(counts,languageCounts); add(language,languageCounts); }
    }
    add(totals,counts);
    return {date,players:bucket?.players??0,...counts};
  });
  return {since:tracking?.since??null,totals,byLanguage,recent};
}

export type DailyChainReport = ReturnType<typeof dailyChainReport>;
