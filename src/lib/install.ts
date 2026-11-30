/** On phones the app is already installed, so there's nothing to offer. Web: install.web.ts. */
export function useInstallPrompt(): (() => Promise<void>) | null {
  return null;
}

/** Link to the newest Android APK, set when the web app is built on GitHub. */
export const apkUrl: string | null = null;
