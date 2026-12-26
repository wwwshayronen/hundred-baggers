import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, fetchFirstScreen } from './app/App.tsx';
import { registerServiceWorker } from './lib/push.ts';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

registerServiceWorker();
fetchFirstScreen();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
