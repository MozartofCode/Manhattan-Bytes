import '@fontsource-variable/geist';
import '@fontsource/young-serif';
import './about.css';
import { forgetAll } from '../lib/reports.ts';

const button = document.getElementById('forget'); const said = document.getElementById('forgot');
button?.addEventListener('click', () => { if (said) said.textContent = forgetAll() ? 'Deleted.' : 'This browser keeps nothing here.'; });
