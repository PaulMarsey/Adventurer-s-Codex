// Adds build-time settings on top of app.json.
//
//   EXPO_BASE_URL=/Adventurer-s-Codex   host the web app under a sub-path (GitHub Pages)
//   APP_VERSION=1.0.42                   version shown in Android's app info
//   ANDROID_VERSION_CODE=42              must go up with each APK so it installs as an update
module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_BASE_URL;
  const version = process.env.APP_VERSION;
  const versionCode = Number(process.env.ANDROID_VERSION_CODE);

  return {
    ...config,
    ...(version ? { version } : {}),
    android: {
      ...config.android,
      ...(Number.isInteger(versionCode) && versionCode > 0 ? { versionCode } : {}),
    },
    experiments: {
      ...config.experiments,
      ...(baseUrl ? { baseUrl } : {}),
    },
  };
};
