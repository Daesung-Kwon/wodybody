import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import BurnfatThemeRoot from './theme/BurnfatThemeRoot';
import './index.css';
import { setBurnFatStandalone } from './lib/paths';

setBurnFatStandalone(true);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <BurnfatThemeRoot>
        <App />
      </BurnfatThemeRoot>
    </BrowserRouter>
  </React.StrictMode>
);
