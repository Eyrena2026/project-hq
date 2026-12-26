import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Fresh package ID avoids reusing the old launcher component/icon cache.
  appId: 'com.personal.hornysazuremanager',
  appName: 'Hornys Azure Manager',
  webDir: 'dist',
};

export default config;
