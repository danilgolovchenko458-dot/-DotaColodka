import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.game1.mobile",
  appName: "Game 1",
  webDir: "out",
  android: {
    backgroundColor: "#000000",
    allowMixedContent: true,
  },
  plugins: {
    StatusBar: {
      overlaysWebView: true,
      style: "DARK",
    },
  },
};

export default config;
