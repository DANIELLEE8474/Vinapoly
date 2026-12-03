import { useState } from 'react';
import type { GameState } from '@vinapoly/engine';
import { Home, type HomeChoice } from './screens/Home';
import { LocalGame, loadLocal, type LocalSetup } from './screens/LocalGame';
import { Online } from './screens/Online';

type Screen =
  | { k: 'home' }
  | { k: 'online'; name: string; join: string | null; fromLog?: string }
  | { k: 'local'; setup: LocalSetup; state?: GameState };

export function App() {
  const roomParam = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
  const [screen, setScreen] = useState<Screen>({ k: 'home' });
  const home = () => setScreen({ k: 'home' });

  const choose = (c: HomeChoice) => {
    if (c.k === 'online') setScreen({ k: 'online', name: c.name, join: c.join, fromLog: c.fromLog });
    else if (c.k === 'local') setScreen({ k: 'local', setup: c.setup });
    else {
      const saved = loadLocal();
      if (saved) setScreen({ k: 'local', setup: saved.setup, state: saved.state });
    }
  };

  if (screen.k === 'online') return <Online name={screen.name} join={screen.join} fromLog={screen.fromLog} onExit={home} />;
  if (screen.k === 'local') return <LocalGame setup={screen.setup} initial={screen.state} onExit={home} />;
  return <Home onChoose={choose} canResume={!!loadLocal()} initialCode={roomParam} />;
}
