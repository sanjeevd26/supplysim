import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';

export type GameTab = 'dashboard' | 'decision' | 'briefing';

export function useGameTab(defaultTab: GameTab = 'dashboard'): [GameTab, (tab: GameTab) => void] {
  const [location, setLocation] = useLocation();
  
  const getTabFromUrl = (): GameTab => {
    if (typeof window === 'undefined') return defaultTab;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab') as GameTab | null;
    return tab && ['dashboard', 'decision', 'briefing'].includes(tab) ? tab : defaultTab;
  };

  const [currentTab, setCurrentTab] = useState<GameTab>(getTabFromUrl);

  useEffect(() => {
    const tab = getTabFromUrl();
    if (tab !== currentTab) {
      setCurrentTab(tab);
    }
  }, [location]);

  const changeTab = (tab: GameTab) => {
    const currentPath = location.split('?')[0];
    const newLocation = `${currentPath}?tab=${tab}`;
    setLocation(newLocation, { replace: true });
    setCurrentTab(tab);
  };

  return [currentTab, changeTab];
}
