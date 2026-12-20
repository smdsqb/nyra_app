/**
 * Backend base URL defaults.
 * .env → EXPO_PUBLIC_API_BASE_URL, else the deployed nyra-brain.
 * Always overridable at runtime in Settings (stored in secure storage).
 */
export const DEFAULT_API_BASE_URL =
  (process.env.EXPO_PUBLIC_API_BASE_URL as string | undefined) ?? "https://nyra-brain.vercel.app";
