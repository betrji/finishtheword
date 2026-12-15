export type Visit='full'|'fade'|'skip';

// Only mark a visit once the menu is ready and playback actually starts.
export function rememberIntro(){
  document.documentElement.dataset.awSkip='true';
  try{sessionStorage.setItem('ftw-awakening-seen','1')}catch{}
}

export function decideVisit(url:URL,reduced:boolean):Visit {
  if(url.pathname!=='/'||url.hash||['room','watch','match','invite','play','view','game','lang'].some(k=>url.searchParams.has(k)))return 'skip';
  return reduced?'fade':'full';
}

export function currentVisit():Visit {
  if(document.documentElement.dataset.awSkip==='true')return 'skip';
  const motion=document.documentElement.dataset.motion;
  const reduced=motion==='reduced'||(motion!=='full'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  return decideVisit(new URL(location.href),reduced);
}
