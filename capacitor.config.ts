import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Preserve the existing package ID so installed copies keep their local app data.
  appId: 'com.personal.projecthq',
  appName: 'Hornys Azure Manager',
  webDir: 'dist',
};

export default config;
