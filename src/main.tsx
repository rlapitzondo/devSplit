import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { I18nProvider } from './lib/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { installErrorHandlers, log, restoreNativeLogs } from './lib/log';
import './style.css';

installErrorHandlers();
restoreNativeLogs();
log('info', 'app', 'DevSplit started');
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><I18nProvider><ErrorBoundary><App /></ErrorBoundary></I18nProvider></React.StrictMode>
);
