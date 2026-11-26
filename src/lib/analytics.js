// Google Analytics 4 (gtag.js) — loads only when VITE_GA_ID is set, so the app
// runs normally in demo/dev without it. Set VITE_GA_ID to your GA4 Measurement
// ID (looks like "G-XXXXXXXXXX") in the app's .env / Vercel env, then redeploy.

const GA_ID = import.meta.env.VITE_GA_ID;
let ready = false;

export const gaEnabled = !!GA_ID;

export function initGA() {
  if (ready || !GA_ID || typeof document === "undefined") return;
  ready = true;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  // We send page_view manually (the app is a single page with its own tabs).
  window.gtag("config", GA_ID, { send_page_view: false });
}

export function trackPage(path, title) {
  if (!GA_ID || typeof window === "undefined" || !window.gtag) return;
  try {
    window.gtag("event", "page_view", {
      page_path: path,
      page_title: title || document.title,
      page_location: window.location.origin + path,
    });
  } catch (e) { /* analytics must never break the app */ }
}

export function trackEvent(name, params) {
  if (!GA_ID || typeof window === "undefined" || !window.gtag) return;
  try { window.gtag("event", name, params || {}); } catch (e) { /* ignore */ }
}
