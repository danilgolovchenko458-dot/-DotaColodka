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
    SystemBars: {
      style: "DARK",
      hidden: true,
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
    },
  },
};

export default config;
