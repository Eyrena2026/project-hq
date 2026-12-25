import React from 'react';
import ReactDOM from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import App from './App';
import './styles.css';

// Keep Android's status bar visible above the web app instead of drawing
// the page underneath it. The pale Azure header uses dark system icons.
if (Capacitor.isNativePlatform()) {
  void (async () => {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#f1f2fc' });
    await StatusBar.setStyle({ style: Style.Dark });
  })().catch((error) => {
    console.warn('Unable to configure native status bar', error);
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
