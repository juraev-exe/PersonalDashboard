/// <reference types="@capacitor/local-notifications" />
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lifeos.dashboard',
  appName: 'LifeOS',
  webDir: 'dist-app',
  backgroundColor: '#F6F4EE',
  plugins: {
    LocalNotifications: { smallIcon: 'ic_stat_lifeos', iconColor: '#2F5D43' },
  },
};

export default config;
