/// <reference types="@capacitor/local-notifications" />
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lifeos.dashboard',
  appName: 'LifeOS',
  webDir: 'dist-app',
  backgroundColor: '#F2F4FA',
  plugins: {
    LocalNotifications: { smallIcon: 'ic_stat_lifeos', iconColor: '#3451E8' },
  },
};

export default config;
