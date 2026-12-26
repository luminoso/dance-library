import React from 'react';
import '@/styles.css';
import ReactDOM from 'react-dom/client';
import App from './App';
import { LanguageProvider } from './i18n';
import { AppProvider } from './context/AppContext';
import { Router } from './components/routing/Router';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <LanguageProvider>
      <AppProvider>
        <Router>
          <App />
        </Router>
      </AppProvider>
    </LanguageProvider>
  </React.StrictMode>
);