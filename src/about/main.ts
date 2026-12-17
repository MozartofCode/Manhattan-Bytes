import '@fontsource-variable/geist';
import '@fontsource/young-serif';
import './about.css';
import { forgetAll, tickets } from '../lib/reports.ts';
import { forget } from '../lib/shared.ts';
import { countVisits } from '../lib/visits.ts';

countVisits();

const button = document.getElementById('forget'); const said = document.getElementById('forgot');
button?.addEventListener('click', async () => {
  if (!said) return;
  said.textContent = 'Deleting…';
  // The shared copies first: without their tickets nobody could find them again.
  if (!(await forget(tickets()))) { said.textContent = 'Couldn’t reach the shared answers. Please try again.'; return; }
  said.textContent = forgetAll() ? 'Deleted.' : 'This browser keeps nothing here.';
});
