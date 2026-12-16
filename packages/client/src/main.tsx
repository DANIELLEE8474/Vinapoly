import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initAudio } from './audio/player';
import { App } from './App';
import './styles.css';

initAudio();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
