import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import '@school/ui/src/styles.css';
import './marketing.css';
import App from './App.jsx';

try {
  document.documentElement.dataset.theme = localStorage.getItem('mkt_theme') || 'light';
} catch {
  document.documentElement.dataset.theme = 'light';
}

createRoot(document.getElementById('root')).render(
  <HashRouter>
    <App />
  </HashRouter>
);
