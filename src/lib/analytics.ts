export const umamiScriptSrc = "https://analytics.marvelcord.com/script.js";
export const umamiWebsiteId = "2382bc6a-c646-4b2a-9532-31019ad28d56";

declare global {
  interface Window {
    umami?: {
      track: (
        eventName: string,
        data?: Record<string, string | number | boolean>
      ) => void;
    };
  }
}
