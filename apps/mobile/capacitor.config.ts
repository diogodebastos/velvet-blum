import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.velvetblum",
  appName: "Velvet Blum",
  webDir: "www",
  server: {
    url: "https://velvet-blum.pages.dev",
    cleartext: false,
  },
  ios: {
    contentInset: "always",
    backgroundColor: "#0e0716",
  },
  android: {
    backgroundColor: "#0e0716",
  },
  plugins: {
    StatusBar: {
      style: "DARK",
      backgroundColor: "#14091f",
    },
  },
};

export default config;
