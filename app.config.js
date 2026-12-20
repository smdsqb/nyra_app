/**
 * Expo config (JS so it can react to env vars).
 *
 * EXPO_PUBLIC_BASE_PATH  — set to "/nyra_app/" when building for GitHub Pages
 * NYRA_PACKAGE           — Android package id (default com.nyra.app)
 */
const basePath = process.env.EXPO_PUBLIC_BASE_PATH || "";

module.exports = {
  expo: {
    name: "Nyra",
    slug: "nyra_app",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "automatic",
    scheme: "nyra",
    ios: {
      supportsTablet: true,
      bundleIdentifier: "app.nyra.companion",
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          "Nyra shares Dad's live location with his glasses and family so help can reach him fast if he falls.",
        NSContactsUsageDescription:
          "Nyra syncs the contacts Dad chooses so his glasses can call family when he needs them.",
        NSPhotoLibraryUsageDescription: "Not used by Nyra.",
      },
    },
    android: {
      package: process.env.NYRA_PACKAGE || "com.nyra.app",
      adaptiveIcon: {
        backgroundColor: "#2563EB",
        foregroundImage: "./assets/android-icon-foreground.png",
      },
      permissions: [
        "ACCESS_COARSE_LOCATION",
        "ACCESS_FINE_LOCATION",
        "ACCESS_NETWORK_STATE",
        "CHANGE_WIFI_STATE",
        "ACCESS_WIFI_STATE",
        "READ_CONTACTS",
        "VIBRATE",
        "POST_NOTIFICATIONS",
      ],
      predictiveBackGestureEnabled: false,
    },
    web: {
      favicon: "./assets/favicon.png",
      ...(basePath ? { bundler: "metro" } : {}),
    },
    plugins: [
      "expo-secure-store",
      [
        "expo-location",
        {
          locationWhenInUsePermission:
            "Nyra shares Dad's live location with his glasses and family so help can reach him fast.",
        },
      ],
      [
        "expo-contacts",
        {
          contactsPermission:
            "Nyra syncs the contacts Dad chooses so his glasses can call family when he needs them.",
        },
      ],
      [
        "expo-notifications",
        {
          color: "#2563EB",
          mode: "production",
        },
      ],
    ],
    ...(basePath
      ? {
          experiments: {
            baseUrl: basePath,
          },
        }
      : {}),
    extra: {
      // Default backend — the deployed nyra-brain. Overridable in Settings.
      apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://nyra-brain.vercel.app",
    },
  },
};
