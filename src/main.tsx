import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import '@fontsource/young-serif';
import 'maplibre-gl/dist/maplibre-gl.css';
import './styles/tokens.css';
import { App } from './App.tsx';
import { countVisits } from './lib/visits.ts';

createRoot(document.getElementById('root')!).render(<App />);
countVisits();
