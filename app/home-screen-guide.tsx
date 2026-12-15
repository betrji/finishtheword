'use client';

import {useEffect, useRef, useState} from 'react';
import {Share, Smartphone, X} from 'lucide-react';
import {homeScreenPlatform, isHomeScreenEntry} from '../lib/home-screen';

type InstallPrompt = Event & {
 prompt(): Promise<unknown>;
 userChoice: Promise<{outcome: 'accepted' | 'dismissed'}>;
};
const dismissedKey = 'ftw-home-screen-guide-v1';

export default function HomeScreenGuide() {
 const [platform, setPlatform] = useState<ReturnType<typeof homeScreenPlatform>>(null);
 const [hasInstallPrompt, setHasInstallPrompt] = useState(false);
 const [installing, setInstalling] = useState(false);
 const installPrompt = useRef<InstallPrompt | null>(null);

 function dismiss() {
  setPlatform(null);
  try { localStorage.setItem(dismissedKey, 'dismissed'); } catch {}
 }

 useEffect(() => {
  if (!isHomeScreenEntry(location.pathname, location.search)) return;
  try { if (localStorage.getItem(dismissedKey)) return; } catch {}
  const displayMode = window.matchMedia('(display-mode: standalone)');
  const installed = displayMode.matches || (navigator as Navigator & {standalone?: boolean}).standalone === true;
  const device = homeScreenPlatform(navigator.userAgent, navigator.platform, navigator.maxTouchPoints, installed);
  if (!device) return;
  setPlatform(device);
  const onInstalled = () => {
   installPrompt.current = null;
   setHasInstallPrompt(false);
   dismiss();
  };
  const onModeChange = (event: MediaQueryListEvent) => { if (event.matches) onInstalled(); };
  const onPrompt = (event: Event) => {
   event.preventDefault();
   installPrompt.current = event as InstallPrompt;
   setHasInstallPrompt(true);
  };
  window.addEventListener('appinstalled', onInstalled);
  displayMode.addEventListener?.('change', onModeChange);
  if (device === 'android') window.addEventListener('beforeinstallprompt', onPrompt);
  return () => {
   window.removeEventListener('appinstalled', onInstalled);
   displayMode.removeEventListener?.('change', onModeChange);
   window.removeEventListener('beforeinstallprompt', onPrompt);
  };
 }, []);

 async function install() {
  const prompt = installPrompt.current;
  if (!prompt) return;
  installPrompt.current = null;
  setInstalling(true);
  try {
   await prompt.prompt();
   if ((await prompt.userChoice).outcome === 'accepted') dismiss();
  } catch {
   // Keep the browser-menu instructions available if the prompt can't open.
  } finally {
   setHasInstallPrompt(installPrompt.current !== null);
   setInstalling(false);
  }
 }

 if (!platform) return null;
 return (
  <aside className="home-screen-guide" aria-label="Add Finish the Word to your Home Screen">
   <Smartphone className="home-screen-guide-icon" size={21} aria-hidden="true"/>
   <div>
    <p className="home-screen-guide-title">Add to your Home Screen</p>
    {platform === 'apple' ? (
     <p>In Safari, tap <strong>Share</strong> <Share className="home-screen-share-icon" size={14} aria-hidden="true"/>. Tap <strong>View More</strong> if needed, then <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if shown, then tap <strong>Add</strong>.</p>
    ) : (
     <p>Open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
    )}
    {platform === 'android' && (hasInstallPrompt || installing) && (
     <button type="button" className="home-screen-guide-install" onClick={() => void install()} disabled={installing}>Install Finish the Word</button>
    )}
   </div>
   <button type="button" className="home-screen-guide-dismiss" aria-label="Dismiss Home Screen guide" onClick={dismiss}>
    <X size={19} aria-hidden="true"/>
   </button>
  </aside>
 );
}
