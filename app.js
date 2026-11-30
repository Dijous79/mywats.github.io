/* =========================================================
   MyWats — WhatsApp-style chat maker & export viewer
   Everything runs locally; chats are stored in IndexedDB.
   ========================================================= */
"use strict";
(() => {

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const pad2 = n => String(n).padStart(2, "0");
const firstName = n => String(n || "").trim().split(/\s+/)[0] || "?";
const isMobile = () => matchMedia("(max-width: 768px)").matches;
const isCoarse = () => matchMedia("(pointer: coarse)").matches;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function hashStr(s) { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) | 0; return Math.abs(h); }

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const hhmm = ts => { const d = new Date(ts); return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); };
const startOfDay = ts => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dayDiff = ts => Math.round((startOfDay(Date.now()) - startOfDay(ts)) / 86400000);
const dmy = ts => { const d = new Date(ts); return pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1) + "/" + d.getFullYear(); };
function dayLabel(ts) {
  const dd = dayDiff(ts);
  if (dd === 0) return "Hoy";
  if (dd === 1) return "Ayer";
  if (dd > 1 && dd < 7) return cap(DIAS[new Date(ts).getDay()]);
  return dmy(ts);
}
function listTime(ts) {
  const dd = dayDiff(ts);
  if (dd === 0) return hhmm(ts);
  if (dd === 1) return "Ayer";
  if (dd > 1 && dd < 7) return DIAS[new Date(ts).getDay()];
  return dmy(ts);
}
function toLocalInput(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
const fmtDur = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + pad2(s % 60); };
function parseDur(v) {
  v = String(v || "").trim();
  if (!v) return 0;
  if (v.includes(":")) { const [m, s] = v.split(":"); return (parseInt(m, 10) || 0) * 60 + (parseInt(s, 10) || 0); }
  return parseInt(v, 10) || 0;
}

/* ---------------- icons ---------------- */
const svg = (d, vb = "0 0 24 24") => `<svg viewBox="${vb}" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  search: svg("M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"),
  more: svg("M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"),
  plus: svg("M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"),
  back: svg("M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"),
  close: svg("M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"),
  videocam: svg("M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"),
  caret: svg("M7 10l5 5 5-5z"),
  call: svg("M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.98.98 0 0 0-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99z"),
  mic: svg("M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z"),
  send: svg("M3.4 20.4 20.85 12.92a1 1 0 0 0 0-1.84L3.4 3.6a.99.99 0 0 0-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z"),
  mood: svg("M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z"),
  clip: svg("M16.5 6v11.5c0 2.21-1.79 4-4 4s-4-1.79-4-4V5c0-1.38 1.12-2.5 2.5-2.5s2.5 1.12 2.5 2.5v10.5c0 .55-.45 1-1 1s-1-.45-1-1V6H10v9.5c0 1.38 1.12 2.5 2.5 2.5s2.5-1.12 2.5-2.5V5c0-2.21-1.79-4-4-4S7 2.79 7 5v12.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5V6h-1.5z"),
  camera: svg("M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"),
  cameraOutline: svg("M14.12 4l1.83 2H20v12H4V6h4.05l1.83-2h4.24M15 2H9L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2zm-3 7c1.65 0 3 1.35 3 3s-1.35 3-3 3-3-1.35-3-3 1.35-3 3-3m0-2c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5z"),
  chatsFill: svg("M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z"),
  newChat: svg("M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18zM17 11h-4v4h-2v-4H7V9h4V5h2v4h4v2z"),
  status: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-dasharray="11.5 2.9" transform="rotate(-80 12 12)"/><circle cx="12" cy="12" r="4.6"/></svg>`,
  channels: svg("M4 4h16c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2H8l-4 4V6c0-1.1.9-2 2-2zm1 2v11.2L7.2 16H20V6H6zm3 3h8v2H8V9zm0 3h5v2H8v-2z"),
  communities: svg("M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"),
  settings: svg("M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"),
  lock: svg("M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"),
  down: svg("M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"),
  chev: svg("M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z"),
  reply: svg("M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"),
  edit: svg("M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"),
  del: svg("M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"),
  block: svg("M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM4 12c0-4.42 3.58-8 8-8 1.85 0 3.55.63 4.9 1.69L5.69 16.9A7.9 7.9 0 0 1 4 12zm8 8c-1.85 0-3.55-.63-4.9-1.69L18.31 7.1A7.9 7.9 0 0 1 20 12c0 4.42-3.58 8-8 8z"),
  copy: svg("M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"),
  person: svg("M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"),
  personAdd: svg("M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"),
  clock: svg("M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"),
  insert: svg("M3 10h11v2H3zm0-4h11v2H3zm0 8h7v2H3zm13-1v-3h-2v3h-3v2h3v3h2v-3h3v-2z"),
  undo: svg("M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"),
  image: svg("M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"),
  sticker: svg("M18.5 2h-13A3.5 3.5 0 0 0 2 5.5v13A3.5 3.5 0 0 0 5.5 22H15l7-7V5.5A3.5 3.5 0 0 0 18.5 2zM8.5 7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 17.5c-2.33 0-4.31-1.46-5.11-3.5h8.4c-.37.3-.74.62-1.06.97A4.5 4.5 0 0 0 13.8 17c-.55.32-1.17.5-1.8.5zM14 20v-1.5A4.5 4.5 0 0 1 18.5 14H20z"),
  info: svg("M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"),
  play: svg("M8 5v14l11-7z"),
  pause: svg("M6 19h4V5H6v14zm8-14v14h4V5h-4z"),
  pin: svg("M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"),
  star: svg("M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"),
  doc: svg("M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"),
  download: svg("M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"),
  upload: svg("M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z"),
  folder: svg("M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z"),
  theme: svg("M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.39 5.39 0 0 1-4.4 2.26 5.4 5.4 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"),
  wallpaper: svg("M4 4h7V2H4c-1.1 0-2 .9-2 2v7h2V4zm6 9-4 5h12l-3-4-2.03 2.71L10 13zm7-4.5c0-.83-.67-1.5-1.5-1.5S14 7.67 14 8.5s.67 1.5 1.5 1.5S17 9.33 17 8.5zM20 2h-7v2h7v7h2V4c0-1.1-.9-2-2-2zm0 18h-7v2h7c1.1 0 2-.9 2-2v-7h-2v7zM4 13H2v7c0 1.1.9 2 2 2h7v-2H4v-7z"),
  eye: svg("M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"),
  check: svg("M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"),
  arrowFwd: svg("M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"),
  personA: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.6" r="4.1"/><path d="M4.2 20.2c.4-4.3 3.7-6.6 7.8-6.6s7.4 2.3 7.8 6.6z"/></svg>`,
  groupA: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.8" r="3.4"/><path d="M2.6 18.8c.3-3.5 3-5.4 6.4-5.4s6.1 1.9 6.4 5.4z"/><circle cx="16.4" cy="9.6" r="2.7"/><path d="M16.6 13.6c2.8.1 4.8 1.8 5 4.6h-4.9c-.2-1.8-.9-3.4-2.1-4.4.6-.1 1.3-.2 2-.2z"/></svg>`,
  check1: `<svg viewBox="0 0 16 11" aria-hidden="true"><path d="M2.6 6.1 5.6 9.1 12.4 1.7"/></svg>`,
  check2: `<svg viewBox="0 0 16 11" aria-hidden="true"><path d="M1.2 6.1 4.2 9.1 11 1.7"/><path d="M7.4 8.3 8.2 9.1 15 1.7"/></svg>`,
  clockSm: `<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.6"/><path d="M6 3.4V6l1.8 1.1"/></svg>`,
};
Object.assign(ICON, {
  phone: svg("M16 1H8C6.34 1 5 2.34 5 4v16c0 1.66 1.34 3 3 3h8c1.66 0 3-1.34 3-3V4c0-1.66-1.34-3-3-3zm-2 20h-4v-1h4v1zm3.25-3H6.75V4h10.5v14z"),
  iosBack: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" d="M15 4.5 7.5 12l7.5 7.5"/></svg>`,
  iosVideo: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M5.5 6.5h7a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3zM15.5 10.6l4.6-2.9c.6-.4 1.4 0 1.4.8v7c0 .8-.8 1.2-1.4.8l-4.6-2.9"/></svg>`,
  iosCaret: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M7 10l5 5 5-5"/></svg>`,
  iosCall: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M6.2 3.8h2.6c.5 0 .9.3 1 .8l.8 3.4c.1.4-.1.9-.4 1.1l-1.7 1.2a12 12 0 0 0 5.2 5.2l1.2-1.7c.2-.4.7-.5 1.1-.4l3.4.8c.5.1.8.5.8 1v2.6c0 .9-.7 1.6-1.6 1.6C10.6 19.4 4.6 13.4 4.6 5.4c0-.9.7-1.6 1.6-1.6z"/></svg>`,
  moreH: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`,
  iosPlus: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15M4.5 12h15"/></svg>`,
  iosSticker: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M20 13.5V8.5A4.5 4.5 0 0 0 15.5 4h-7A4.5 4.5 0 0 0 4 8.5v7A4.5 4.5 0 0 0 8.5 20h5zM20 13.5h-3a3.5 3.5 0 0 0-3.5 3.5v3"/></svg>`,
  iosCamera: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M3.5 8.8A2.3 2.3 0 0 1 5.8 6.5h1.9l1.5-2.2h5.6l1.5 2.2h1.9a2.3 2.3 0 0 1 2.3 2.3v8.9a2.3 2.3 0 0 1-2.3 2.3H5.8a2.3 2.3 0 0 1-2.3-2.3zM12 9.6a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z"/></svg>`,
});
const iconImg = (d, color) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path fill='${color}' d='${d}'/></svg>`)}")`;

/* ---------------- doodle wallpaper ---------------- */
function buildDoodles() {
  const D = [
    "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
    "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.6 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
    "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
    "M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9z",
    "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2",
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2M9 9.5h.01M15 9.5h.01",
    "M4 12a8 8 0 0 1 16 0zM12 12v7a2 2 0 0 1-4 0",
    "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1v1h6v-1c0-.4.2-.8.5-1.1A6 6 0 0 0 12 3z",
    "M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v2M11 3v2",
    "M12 3a5 5 0 0 1 5 5c0 3.5-3 6-5 6s-5-2.5-5-6a5 5 0 0 1 5-5zM12 14l-1 2h2zM12 16c0 2-2 3-1 5",
    "M4 6h16v12H4zM4 6l8 7 8-7",
    "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    "M13 2L4 14h7l-1 8 9-12h-7z",
    "M3 11l18-8-8 18-2-8z",
    "M8 10a4 4 0 0 1 8 0M7 10h10l-5 11z",
    "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5-1s5 1 5 1M12 7c2-4 6-3 5-1s-5 1-5 1",
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2",
    "M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5",
    "M5 20V9l3-5 2 4h4l2-4 3 5v11zM9 13h.01M15 13h.01M11 16h2",
    "M3 17l4-10 4 6 3-4 7 8z",
    "M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10zM12 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    "M14.5 4.5l5 5L9 20H4v-5z",
    "M3 12h4l3-8 4 16 3-8h4",
    "M7 3h10v4a5 5 0 0 1-10 0zM12 12v5M8 21h8M9 17h6",
    "M6 3v18M6 4h11l-2 4 2 4H6",
    "M9 3h6M10 3v6l-5 10a1 1 0 0 0 1 1.5h12a1 1 0 0 0 1-1.5L14 9V3",
    "M12 5a3 3 0 1 0 0 .01M12 19a3 3 0 1 0 0 .01M5 12a3 3 0 1 0 0 .01M19 12a3 3 0 1 0 0 .01M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    "M3 9a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-4l-4 3v-3H6a3 3 0 0 1-3-3z",
    "M6 18L18 6M8 6h10v10",
  ];
  let seed = 20240611;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const T = 420, N = 7, C = T / N;
  let out = "";
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const d = D[Math.floor(rnd() * D.length)];
    const x = c * C + C / 2 + (rnd() - .5) * 10, y = r * C + C / 2 + (rnd() - .5) * 10;
    const s = 1.15 + rnd() * .45, rot = Math.round((rnd() - .5) * 60);
    out += `<path transform='translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot}) scale(${s.toFixed(2)}) translate(-12 -12)' d='${d}'/>`;
    if (rnd() < .45) {
      const dx = c * C + (rnd() < .5 ? 6 : C - 6), dy = r * C + (rnd() < .5 ? 6 : C - 6);
      out += `<circle cx='${dx.toFixed(1)}' cy='${dy.toFixed(1)}' r='${(1 + rnd() * 1.4).toFixed(1)}'/>`;
    }
  }
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='${T}' height='${T}' viewBox='0 0 ${T} ${T}'><g fill='none' stroke='#000' stroke-width='1.25' stroke-linecap='round' stroke-linejoin='round' vector-effect='non-scaling-stroke'>${out}</g></svg>`;
  document.documentElement.style.setProperty("--doodle-img", `url("data:image/svg+xml,${encodeURIComponent(s)}")`);
}

/* ---------------- storage ---------------- */
const store = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    if (!("indexedDB" in window)) return rej(new Error("no idb"));
    const r = indexedDB.open("mywats", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("chats", { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction("chats", mode);
      const req = fn(t.objectStore("chats"));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  };
  return {
    all: () => tx("readonly", s => s.getAll()),
    put: c => tx("readwrite", s => s.put(c)),
    del: id => tx("readwrite", s => s.delete(id)),
  };
})();
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
};

const saveTimers = new Map();
let saveWarned = false;
function scheduleSave(chat) {
  if (!chat || chat.source === "import") return;
  clearTimeout(saveTimers.get(chat.id));
  saveTimers.set(chat.id, setTimeout(() => {
    saveTimers.delete(chat.id);
    store.put(chat).catch(err => {
      console.error(err);
      if (!saveWarned) { saveWarned = true; toast("No se ha podido guardar (¿navegación privada o sin espacio?)"); }
    });
  }, 250));
}

/* ---------------- state ---------------- */
let chats = [];
let cur = null;
const settings = Object.assign({ theme: "auto", doodles: true }, ls.get("mywats.settings", {}));
const ui = { filter: "all", q: "", search: "", capture: false };
const comp = { sender: {}, fixedTs: null, replyTo: null, editId: null, insertAfter: null };

const P = (c, id) => c.participants.find(p => p.id === id);
const activeP = c => c.participants.filter(p => !p.left);
const other = c => c.participants.find(p => p.id !== c.meId && !p.left) || c.participants.find(p => p.id !== c.meId);
const chatTitle = c => c.type === "direct" ? (other(c)?.name || c.name || "Contacto") : (c.name || "Grupo");
const lastMsg = c => c.messages[c.messages.length - 1];
const lastTs = c => lastMsg(c)?.ts ?? c.created ?? 0;
const findMsg = id => cur && cur.messages.find(m => m.id === id);
const nameOf = (c, id) => id === c.meId ? "Tú" : (P(c, id)?.name ?? "Desconocido");
const ncVar = p => `--nc:var(--n${((p?.color ?? 0) % 12 + 12) % 12})`;

/* data: URLs -> blob: URLs (keeps the DOM light) */
const urlCache = new Map();
function src(u) {
  if (!u) return "";
  if (!u.startsWith("data:")) return u;
  let r = urlCache.get(u);
  if (!r) {
    try {
      const i = u.indexOf(",");
      const mime = u.slice(5, i).split(";")[0] || "image/png";
      const bin = atob(u.slice(i + 1));
      const arr = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
      r = URL.createObjectURL(new Blob([arr], { type: mime }));
    } catch { r = u; }
    urlCache.set(u, r);
  }
  return r;
}

function avatar(photo, seed, kind, size, cls = "") {
  if (photo) return `<span class="av ${cls}" style="--s:${size}px"><img src="${src(photo)}" alt="" draggable="false"></span>`;
  const c = hashStr(seed) % 6;
  return `<span class="av avd${c} ${cls}" style="--s:${size}px">${kind === "group" ? ICON.groupA : ICON.personA}</span>`;
}
const pAvatar = (p, size, cls) => avatar(p?.photo, p?.id || "x", "person", size, cls);
const cAvatar = (c, size, cls) => c.type === "direct" ? pAvatar(other(c), size, cls) : avatar(c.photo, c.id, "group", size, cls);

/* ---------------- UI primitives ---------------- */
let toastT;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("show"), 2600);
}

/* history-backed navigation (Android back button closes things) */
const nav = [];
function navPush(fn) { nav.push(fn); try { history.pushState({ mw: nav.length }, ""); } catch { /* ignore */ } }
function navBack() { if (nav.length) history.back(); }
window.addEventListener("popstate", () => {
  if (closeTransient()) { try { history.pushState({ mw: nav.length }, ""); } catch { /* ignore */ } return; }
  const fn = nav.pop();
  if (fn) fn();
});

/* transient overlays: popover menus, sheets, lightbox */
let overlay = null;
function closeTransient() {
  if (!overlay) return false;
  const o = overlay;
  overlay = null;
  o.el.remove();
  o.onClose && o.onClose();
  return true;
}
function openOverlay(inner, { anchor, modal, cls = "", onClose, align } = {}) {
  closeTransient();
  const el = document.createElement("div");
  el.className = "ov" + (modal ? " modal" : "");
  el.innerHTML = `<div class="ov-scrim"></div>`;
  const box = document.createElement("div");
  box.className = (modal ? "sheet " : "pop ") + cls;
  box.innerHTML = `<div class="grab"></div>` + inner;
  el.append(box);
  document.body.append(el);
  const opened = performance.now();
  el.firstChild.addEventListener("click", () => { if (performance.now() - opened > 300) closeTransient(); });
  overlay = { el, box, onClose };
  if (!modal) placePop(box, anchor, align);
  return box;
}
function placePop(box, anchor, align) {
  if (isMobile() || !anchor) {
    if (!isMobile()) { // centred popover on desktop without anchor
      box.classList.add("anchored");
      box.style.left = Math.max(8, (innerWidth - box.offsetWidth) / 2) + "px";
      box.style.top = Math.max(8, (innerHeight - box.offsetHeight) / 2) + "px";
    }
    return;
  }
  box.classList.add("anchored");
  const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : anchor;
  const w = box.offsetWidth, h = box.offsetHeight;
  let left = align === "right" ? r.right - w : r.left;
  left = Math.min(Math.max(8, left), innerWidth - w - 8);
  let top = r.bottom + 4;
  if (top + h > innerHeight - 8) top = r.top - h - 4;
  if (top < 8) top = Math.max(8, innerHeight - h - 8);
  box.style.left = left + "px";
  box.style.top = top + "px";
}

function menu(items, anchor, opts = {}) {
  let html = opts.head || "";
  items.forEach((it, i) => {
    if (it === "-") { html += `<div class="mi-sep"></div>`; return; }
    html += `<button class="mi ${it.cls || ""}" data-k="${i}">${it.icon ? (ICON[it.icon] || it.icon) : ""}<span>${esc(it.label)}</span>${it.right ? `<span class="mi-r">${esc(it.right)}</span>` : ""}</button>`;
  });
  const box = openOverlay(html, { anchor, align: opts.align });
  box.addEventListener("click", e => {
    const b = e.target.closest(".mi");
    if (!b) return;
    const it = items[+b.dataset.k];
    if (!it.keep) closeTransient();
    it.fn && it.fn(b);
  });
  return box;
}

function sheet(title, html, opts = {}) {
  return openOverlay((title ? `<h3>${esc(title)}</h3>` : "") + html, { modal: true, cls: opts.cls, onClose: opts.onClose });
}

function confirmSheet(title, text, okLabel, onOk, danger = true) {
  const box = sheet(title, `<p>${esc(text)}</p><div class="sheet-actions"><button class="btn ghost" data-no>Cancelar</button><button class="btn ${danger ? "danger" : "green"}" data-ok>${esc(okLabel)}</button></div>`);
  box.querySelector("[data-no]").onclick = closeTransient;
  box.querySelector("[data-ok]").onclick = () => { closeTransient(); onOk(); };
}

function pickFiles(accept, multiple = false) {
  return new Promise(res => {
    const inp = document.createElement("input");
    inp.type = "file";
    if (accept) inp.accept = accept;
    inp.multiple = multiple;
    inp.style.display = "none";
    inp.onchange = () => { res([...inp.files]); inp.remove(); };
    document.body.append(inp);
    inp.click();
  });
}

async function readImage(file, { max = 1280, square = false, mime = "image/jpeg", q = 0.85 } = {}) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
    if (square) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; }
    const k = Math.min(1, max / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    if (mime === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    return cv.toDataURL(mime, q);
  } finally { URL.revokeObjectURL(url); }
}
const readPhoto = f => readImage(f, { max: 480, square: true, q: 0.86 });

function download(name, text, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

/* ---------------- text formatting ---------------- */
function fmtText(t, c = cur) {
  const links = [];
  let s = String(t).replace(/\b(?:https?:\/\/|www\.)[^\s<]+[^\s<.,:;"')\]!?]/gi, u => { links.push(u); return `\u0001${links.length - 1}\u0002`; });
  s = esc(s);
  s = s.replace(/```([\s\S]+?)```/g, (_, x) => `<code>${x}</code>`);
  s = s.replace(/(^|[\s(>\u0002])\*([^*\s](?:[^*\n]*?[^*\s])?)\*(?=$|[\s<.,!?:;)\u0001])/g, "$1<b>$2</b>");
  s = s.replace(/(^|[\s(>\u0002])_([^_\s](?:[^_\n]*?[^_\s])?)_(?=$|[\s<.,!?:;)\u0001])/g, "$1<i>$2</i>");
  s = s.replace(/(^|[\s(>\u0002])~([^~\s](?:[^~\n]*?[^~\s])?)~(?=$|[\s<.,!?:;)\u0001])/g, "$1<s>$2</s>");
  if (c) {
    const names = new Set(c.participants.flatMap(p => [norm(firstName(p.name)), norm(p.name)]));
    s = s.replace(/(^|[\s(])@([\p{L}\p{N}_.]+)/gu, (m, pre, n) => names.has(norm(n)) ? `${pre}<span class="mention">@${n}</span>` : m);
  }
  s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => {
    const u = links[+i];
    const href = /^www\./i.test(u) ? "https://" + u : u;
    return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>`;
  });
  return s;
}
const plain = t => String(t || "").replace(/\s*\n+\s*/g, " ");

function jumboCount(t) {
  const s = String(t || "").replace(/\s+/g, "");
  if (!s || s.length > 40) return 0;
  if (!/^[\p{Extended_Pictographic}\p{Emoji_Component}‍️⃣]+$/u.test(s)) return 0;
  if (!/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u.test(s)) return 0;
  let n;
  if (window.Intl && Intl.Segmenter) n = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)].length;
  else n = (s.match(/\p{Extended_Pictographic}/gu) || []).length;
  return n >= 1 && n <= 3 ? n : 0;
}

/* ---------------- chat list ---------------- */
function previewHTML(c) {
  const m = lastMsg(c);
  if (c.subtitle && /escribiendo|grabando/i.test(c.subtitle)) return `<span class="typing">${esc(c.subtitle)}</span>`;
  if (!m) return `<span>${c.type === "group" ? "Toca para empezar a escribir" : ""}</span>`;
  if (m.kind === "system") return `<span>${esc(plain(m.text))}</span>`;
  const me = m.from === c.meId;
  let pre = "";
  if (me && !m.deleted) pre = tickHTML(c.ticks);
  else if (c.type === "group" && !me) pre = `<span style="flex:none">${esc(firstName(P(c, m.from)?.name))}:</span>`;
  let body;
  if (m.deleted) body = `${ICON.block}<span>${me ? "Eliminaste este mensaje." : "Se eliminó este mensaje."}</span>`;
  else if (m.kind === "image") body = `${ICON.camera}<span>${esc(plain(m.text) || "Foto")}</span>`;
  else if (m.kind === "video") body = `${ICON.videocam}<span>${esc(plain(m.text) || "Video")}</span>`;
  else if (m.kind === "sticker") body = `${ICON.sticker}<span>Sticker</span>`;
  else if (m.kind === "voice") body = `${ICON.mic}<span>${fmtDur(m.dur)}</span>`;
  else if (m.kind === "file") body = `${ICON.doc}<span>${esc(m.name || "Documento")}</span>`;
  else body = `<span>${fmtText(plain(m.text), c).replace(/<a [^>]*>|<\/a>/g, "")}</span>`;
  return pre + body;
}

function renderList() {
  const q = norm(ui.q.trim());
  let arr = chats.filter(c => {
    if (ui.filter === "unread" && !(c.unread > 0)) return false;
    if (ui.filter === "fav" && !c.fav) return false;
    if (ui.filter === "group" && c.type !== "group") return false;
    if (q && !norm(chatTitle(c)).includes(q)) return false;
    return true;
  });
  arr.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || lastTs(b) - lastTs(a));
  const el = $("#chatList");
  if (!arr.length) {
    el.innerHTML = `<div class="list-empty">${chats.length ? "No hay chats que coincidan." : "Aún no hay chats.<br>Toca el botón verde para crear uno."}</div>`;
    return;
  }
  el.innerHTML = arr.map(c => {
    const unread = c.unread > 0;
    const lt = lastMsg(c) ? listTime(lastTs(c)) : "";
    return `<div class="ci${cur && cur.id === c.id ? " sel" : ""}" data-id="${c.id}" role="button" tabindex="0">
      ${cAvatar(c, 49)}
      <div class="ci-body">
        <div class="ci-top"><span class="ci-name">${esc(chatTitle(c))}</span>${c.source === "import" ? `<span class="list-tag">importado</span>` : ""}<span class="ci-time${unread ? " unread" : ""}">${lt}</span></div>
        <div class="ci-bot"><span class="ci-prev">${previewHTML(c)}</span>
          <span class="ci-icons">${c.fav ? ICON.star : ""}${c.pinned ? ICON.pin : ""}${unread ? `<span class="badge">${c.unread > 999 ? "999+" : c.unread}</span>` : ""}</span>
        </div>
      </div>
    </div>`;
  }).join("");
}

/* ---------------- conversation ---------------- */
function openChat(c, { silent } = {}) {
  if (!c) return;
  const wasOpen = document.body.classList.contains("chat-open");
  if (cur !== c) stopVoice();
  cur = c;
  comp.replyTo = comp.editId = comp.insertAfter = null;
  ui.search = "";
  $("#chSearch").hidden = true;
  $("#msgSearch").value = "";
  $$(".page").forEach(p => p._close && p._close());
  $("#emptyState").hidden = true;
  $("#conv").hidden = false;
  $("#main").classList.remove("is-empty");
  applyWall();
  renderHeader();
  renderAuthors();
  renderCtx();
  renderChat();
  scrollBottom(true);
  renderList();
  updateComposer();
  if (isMobile()) {
    document.body.classList.add("chat-open");
    if (!wasOpen && !silent) navPush(closeChatMobile);
  } else if (!isCoarse()) {
    $("#input").focus({ preventScroll: true });
  }
  ls.set("mywats.last", c.id);
}
function closeChatMobile() {
  document.body.classList.remove("chat-open");
  stopVoice();
  $("#input").blur();
}
function closeChat() {
  stopVoice();
  cur = null;
  $("#conv").hidden = true;
  $("#emptyState").hidden = false;
  $("#main").classList.add("is-empty");
  document.body.classList.remove("chat-open");
  applyWall();
  renderList();
}

/* ---------------- wallpaper (per chat) ---------------- */
const WALL_COLORS = ["#0b141a", "#1f2c34", "#3b2f2f", "#2d3a2e", "#2a2f45", "#4a2d3d", "#d9dbd5", "#c8e6c9", "#bbdefb", "#ffe0b2", "#f8bbd0", "#e1bee7"];
function applyWall() {
  const w = $("#main .wall");
  const wp = cur && cur.wallpaper;
  w.style.backgroundImage = "";
  w.style.backgroundColor = "";
  w.classList.toggle("custom", !!wp);
  w.classList.toggle("dim", !!(wp && wp.dim !== false));
  if (!wp) return;
  if (wp.type === "image") w.style.backgroundImage = `url("${src(wp.src)}")`;
  else if (wp.type === "color") w.style.backgroundColor = wp.color;
}
function wallpaperSheet(c, after) {
  const wp = c.wallpaper;
  const box = sheet("Fondo de pantalla", `
    <p>Solo cambia el fondo de este chat.</p>
    <div class="row-btns">
      <button class="btn green" data-w="photo">${ICON.image}Elegir foto</button>
      <button class="btn ghost" data-w="default">Predeterminado</button>
    </div>
    <div class="field"><label>Color liso</label><div class="swatches">${WALL_COLORS.map(col => `<button class="sw${wp && wp.type === "color" && wp.color === col ? " on" : ""}" data-col="${col}" style="--nc:${col}" aria-label="${col}"></button>`).join("")}</div></div>
    ${wp ? `<label class="check"><input type="checkbox" data-dim${wp.dim !== false ? " checked" : ""}> Oscurecer un poco el fondo (para que se lean mejor los mensajes)</label>` : ""}
    <div class="sheet-actions"><button class="btn ghost" data-no>Cerrar</button></div>`);
  const done = () => { scheduleSave(c); if (cur === c) applyWall(); after && after(); };
  box.querySelector("[data-no]").onclick = closeTransient;
  box.querySelector('[data-w="default"]').onclick = () => { c.wallpaper = null; closeTransient(); done(); };
  box.querySelector('[data-w="photo"]').onclick = async () => {
    closeTransient();
    const [f] = await pickFiles("image/*");
    if (!f) return;
    try {
      c.wallpaper = { type: "image", src: await readImage(f, { max: 1600, q: 0.8 }), dim: true };
      done();
    } catch { toast("No se ha podido leer la imagen"); }
  };
  box.querySelectorAll("[data-col]").forEach(b => b.onclick = () => {
    c.wallpaper = { type: "color", color: b.dataset.col, dim: false };
    closeTransient();
    done();
  });
  const dim = box.querySelector("[data-dim]");
  if (dim) dim.onchange = () => { c.wallpaper.dim = dim.checked; done(); };
}

function subtitleText(c) {
  if (c.subtitle) return c.subtitle;
  if (c.type === "direct") return "";
  const names = activeP(c).filter(p => p.id !== c.meId).map(p => firstName(p.name)).sort((a, b) => a.localeCompare(b, "es"));
  if (activeP(c).some(p => p.id === c.meId)) names.push("Tú");
  return names.join(", ");
}
function renderHeader() {
  if (!cur) return;
  $(".conv-head").classList.toggle("is-direct", cur.type === "direct");
  $("#chAvatar").innerHTML = cAvatar(cur, 40);
  $("#chName").textContent = chatTitle(cur);
  const sub = subtitleText(cur);
  const el = $("#chSub");
  el.textContent = sub;
  el.classList.toggle("typing", /escribiendo|grabando|en línea|online/i.test(sub) && !/,/.test(sub));
}

function e2eHTML() {
  return `<div class="e2e"><span>${ICON.lock}Los mensajes y las llamadas están cifrados de extremo a extremo. Solo las personas en este chat pueden leerlos, escucharlos o compartirlos. <b>Más información</b></span></div>`;
}

function tickHTML(state) {
  switch (state || "read") {
    case "pending": return `<span class="tk clock">${ICON.clockSm.replace("<svg", `<svg style="fill:none;stroke:currentColor;stroke-width:1.2"`)}</span>`;
    case "sent": return `<span class="tk">${ICON.check1}</span>`;
    case "delivered": return `<span class="tk">${ICON.check2}</span>`;
    default: return `<span class="tk read">${ICON.check2}</span>`;
  }
}

function quoteHTML(id, c = cur) {
  const q = c.messages.find(x => x.id === id);
  if (!q) return `<div class="quote" style="--nc:var(--t2)"><div class="qin"><div class="qtext">Mensaje no disponible</div></div></div>`;
  const qp = P(c, q.from);
  const name = q.kind === "system" ? "Aviso" : q.from === c.meId ? "Tú" : (qp?.name ?? "");
  let txt, thumb = "";
  if (q.deleted) txt = `${ICON.block}Se eliminó este mensaje.`;
  else if (q.kind === "image") { txt = `${ICON.camera}${esc(plain(q.text) || "Foto")}`; thumb = `<img class="qimg" src="${src(q.src)}" alt="">`; }
  else if (q.kind === "sticker") { txt = `${ICON.sticker}Sticker`; thumb = `<img class="qimg" style="object-fit:contain" src="${src(q.src)}" alt="">`; }
  else if (q.kind === "video") txt = `${ICON.videocam}${esc(plain(q.text) || "Video")}`;
  else if (q.kind === "voice") txt = `${ICON.mic}Mensaje de voz (${fmtDur(q.dur)})`;
  else if (q.kind === "file") txt = `${ICON.doc}${esc(q.name || "Documento")}`;
  else txt = fmtText(q.text, c);
  return `<div class="quote" data-jump="${q.id}" style="${ncVar(q.from === c.meId ? (P(c, c.meId) || { color: 0 }) : qp)}"><div class="qin"><div class="qname">${esc(name)}</div><div class="qtext">${txt}</div></div>${thumb}</div>`;
}

function waveBars(seedStr, n = 34) {
  let h = hashStr(seedStr) || 1;
  let out = "";
  for (let i = 0; i < n; i++) {
    h = (h * 1103515245 + 12345) & 0x7fffffff;
    const r = h / 0x7fffffff;
    const env = Math.sin(Math.PI * (i + .5) / n) * .5 + .5;
    out += `<i style="height:${Math.round(18 + r * 70 * env + 10 * r)}%"></i>`;
  }
  return out;
}

function msgHTML(m, prev, c = cur, next = null) {
  if (m.kind === "system") return `<div class="sys" data-id="${m.id}"><span>${fmtText(m.text, c)}</span></div>`;
  const me = m.from === c.meId;
  const grp = c.type === "group";
  const first = !prev || prev.kind === "system" || prev.from !== m.from;
  const p = P(c, m.from);
  const kind = m.deleted ? "text" : m.kind;
  const isStk = kind === "sticker";
  const isMedia = kind === "image" || kind === "video";
  const text = m.deleted ? "" : (m.text || "");

  let b = "";
  if (grp && !me && first) b += `<span class="sender">${esc(p?.name ?? "Desconocido")}</span>`;
  if (m.replyTo && !m.deleted) b += quoteHTML(m.replyTo, c);

  if (kind === "image") b += `<div class="ph"><img class="photo" src="${src(m.src)}" data-lb="1" alt="" loading="lazy"></div>`;
  else if (kind === "video") b += `<div class="ph"><video class="photo" src="${m.src}" controls preload="metadata" playsinline></video></div>`;
  else if (kind === "sticker") b += `<img class="stk" src="${src(m.src)}" alt="" loading="lazy" draggable="false">`;
  else if (kind === "voice") b += `<div class="voice"${m.src ? ` data-src="${esc(m.src)}"` : ""} data-dur="${m.dur || 0}">
      <button class="vplay" aria-label="Reproducir">${ICON.play}</button>
      <div class="vmid"><div class="vwave">${waveBars(m.id)}</div><span class="vtime">${m.dur ? fmtDur(m.dur) : "0:00"}</span></div>
      <span class="vav">${pAvatar(p, 44)}<span class="vmic">${ICON.mic}</span></span>
    </div>`;
  else if (kind === "file") b += `<a class="doc" href="${esc(m.src || "#")}" target="_blank" download="${esc(m.name || "archivo")}">${ICON.doc}<span><b>${esc(m.name || "Documento")}</b><small>${esc(m.ext || "Documento")}</small></span></a>`;

  const edited = m.edited && !m.deleted ? `<span class="ed">Editado</span>` : "";
  const ticks = me && !m.deleted ? tickHTML(c.ticks) : "";
  const meta = `${edited}<span class="tm">${hhmm(m.ts)}</span>${ticks}`;
  const sw = 36 + (ticks ? 19 : 0) + (edited ? 46 : 0);

  let jumbo = 0;
  if (m.deleted) {
    b += `<div class="txt"><span class="del">${ICON.block}${me ? "Eliminaste este mensaje." : "Se eliminó este mensaje."}</span><span class="sp" style="width:${sw}px"></span></div><div class="meta">${meta}</div>`;
  } else if (kind === "missing") {
    b += `<div class="txt"><span class="missing">${esc(m.text || "Multimedia omitido")}</span><span class="sp" style="width:${sw}px"></span></div><div class="meta">${meta}</div>`;
  } else if (text) {
    jumbo = kind === "text" ? jumboCount(text) : 0;
    b += `<div class="txt${jumbo ? ` jumbo j${jumbo}` : ""}">${fmtText(text, c)}<span class="sp" style="width:${sw}px"></span></div><div class="meta">${meta}</div>`;
  } else if (isMedia || isStk) {
    b += `<div class="meta over">${meta}</div>`;
  } else if (kind === "file") {
    b += `<div class="txt"><span class="sp" style="width:${sw}px"></span></div><div class="meta">${meta}</div>`;
  } else {
    b += `<div class="meta">${meta}</div>`;
  }

  let rx = "";
  if (m.reacts && m.reacts.length && !m.deleted) {
    const counts = new Map();
    m.reacts.forEach(r => counts.set(r.e, (counts.get(r.e) || 0) + 1));
    const top = [...counts.entries()].sort((a, b2) => b2[1] - a[1]).slice(0, 3).map(x => x[0]).join("");
    rx = `<span class="reacts" title="Reacciones">${top}${m.reacts.length > 1 ? `<small>${m.reacts.length}</small>` : ""}</span>`;
  }

  const bcls = "bubble" + (isStk ? " stk-b" : "") + (isMedia ? " media" : "");
  const last = !next || next.kind === "system" || next.from !== m.from || startOfDay(next.ts) !== startOfDay(m.ts);
  let av = "";
  if (grp && !me && first) av += `<span class="avs avs-first" data-pid="${p?.id || ""}">${pAvatar(p, 28)}</span>`;
  if (grp && !me && last) av += `<span class="avs avs-last" data-pid="${p?.id || ""}">${pAvatar(p, 30)}</span>`;
  return `<div class="row ${me ? "out" : "in"}${first ? " first" : ""}${last ? " last" : ""}${rx ? " has-r" : ""}" data-id="${m.id}">${av}<div class="${bcls}" style="${ncVar(p)}">${b}${rx}<button class="bub-chev" aria-label="Opciones" tabindex="-1">${ICON.chev}</button></div><button class="react-btn" aria-label="Reaccionar" tabindex="-1">${ICON.mood}</button></div>`;
}

function visibleMessages() {
  if (!ui.search) return cur.messages;
  const q = norm(ui.search);
  return cur.messages.filter(m => norm(m.text).includes(q) || norm(m.name).includes(q) || (m.from && norm(P(cur, m.from)?.name).includes(q)));
}

function renderChat(keepScroll) {
  if (!cur) return;
  const box = $("#msgs");
  const prevTop = box.scrollTop;
  box.classList.toggle("grp", cur.type === "group");
  const list = visibleMessages();
  let html = "", lastDay = null, prev = null;
  const showE2E = cur.showE2E !== false && !ui.search;
  for (let li = 0; li < list.length; li++) {
    const m = list[li];
    const dk = startOfDay(m.ts);
    if (dk !== lastDay) {
      if (lastDay !== null) html += "</section>";
      html += `<section class="dayg"><div class="day"><span>${dayLabel(m.ts)}</span></div>`;
      if (lastDay === null && showE2E) html += e2eHTML();
      lastDay = dk;
      prev = null;
    }
    html += msgHTML(m, prev, cur, list[li + 1] || null);
    prev = m;
  }
  if (lastDay !== null) html += "</section>";
  else if (showE2E) html += e2eHTML();
  quietFloatDay(400);
  box.innerHTML = html;
  if (ui.search) $("#searchCount").textContent = `${list.length}`;
  if (keepScroll) box.scrollTop = prevTop;
  updateToBottom();
}

function appendMessage(m) {
  const box = $("#msgs");
  const i = cur.messages.indexOf(m);
  const prev = cur.messages[i - 1];
  const sec = box.lastElementChild;
  if (ui.search || !prev || !sec || !sec.classList.contains("dayg")) { renderChat(); return; }
  if (startOfDay(prev.ts) !== startOfDay(m.ts)) {
    box.insertAdjacentHTML("beforeend", `<section class="dayg"><div class="day"><span>${dayLabel(m.ts)}</span></div>${msgHTML(m, null)}</section>`);
  } else {
    if (prev.kind !== "system" && prev.from === m.from) {
      const prow = sec.querySelector(`[data-id="${prev.id}"]`);
      if (prow) { prow.classList.remove("last"); prow.querySelector(".avs-last")?.remove(); }
    }
    sec.insertAdjacentHTML("beforeend", msgHTML(m, prev));
  }
}

function nearBottom() { const b = $("#msgs"); return b.scrollHeight - b.scrollTop - b.clientHeight < 120; }
function scrollBottom(instant) {
  const b = $("#msgs");
  quietFloatDay(instant ? 400 : 900);
  requestAnimationFrame(() => { b.scrollTo({ top: b.scrollHeight, behavior: instant ? "auto" : "smooth" }); });
}
function updateToBottom() { const b = $("#msgs"); $("#toBottom").hidden = b.scrollHeight - b.scrollTop - b.clientHeight < 300; }

/* floating date chip: shows the date of the messages at the top while the
   user scrolls, then fades out (like WhatsApp) */
let floatDayT = 0, floatQuietUntil = 0;
function quietFloatDay(ms = 600) {
  floatQuietUntil = performance.now() + ms;
  const f = $("#floatDay");
  if (f) f.classList.remove("show");
}
function onMsgsScroll() {
  updateToBottom();
  const f = $("#floatDay");
  if (!f || ui.capture || performance.now() < floatQuietUntil) return;
  const box = $("#msgs");
  const top = box.scrollTop;
  let sec = null;
  for (const s of box.querySelectorAll(".dayg")) { if (s.offsetTop <= top + 4) sec = s; else break; }
  const chip = sec && sec.querySelector(".day");
  // hide while the section's own chip is still on screen
  if (!chip || sec.offsetTop + chip.offsetTop + chip.offsetHeight > top + 2) { f.classList.remove("show"); return; }
  f.firstElementChild.textContent = chip.textContent;
  f.classList.add("show");
  clearTimeout(floatDayT);
  floatDayT = setTimeout(() => f.classList.remove("show"), 1100);
}

function jumpTo(id) {
  let row = $(`#msgs [data-id="${id}"]`);
  if (!row && ui.search) { ui.search = ""; $("#msgSearch").value = ""; $("#chSearch").hidden = true; renderChat(); row = $(`#msgs [data-id="${id}"]`); }
  if (!row) return;
  row.scrollIntoView({ block: "center", behavior: "smooth" });
  row.classList.remove("flash");
  void row.offsetWidth;
  row.classList.add("flash");
  setTimeout(() => row.classList.remove("flash"), 1500);
}

function touchChat(fullRender = true, keepScroll = true) {
  scheduleSave(cur);
  if (fullRender) renderChat(keepScroll);
  renderList();
}

/* ---------------- authors (who writes) ---------------- */
function currentSender() {
  if (!cur) return null;
  let s = comp.sender[cur.id];
  if (s === "__sys") return s;
  if (!s || !activeP(cur).some(p => p.id === s)) s = cur.meId;
  return s;
}
function setSender(id) { comp.sender[cur.id] = id; renderAuthors(); updateComposer(); }
function orderedPeople(c) {
  const ps = activeP(c);
  const me = ps.find(p => p.id === c.meId);
  return (me ? [me] : []).concat(ps.filter(p => p.id !== c.meId));
}
function renderAuthors() {
  if (!cur) return;
  const sel = currentSender();
  let h = `<button class="achip ico time${comp.fixedTs ? " set" : ""}" data-a="__time" title="Hora de los mensajes nuevos">${ICON.clock}<span>${comp.fixedTs ? (dayDiff(comp.fixedTs) ? dmy(comp.fixedTs).slice(0, 5) + " " : "") + hhmm(comp.fixedTs) : "Ahora"}</span></button><button class="achip ico" data-a="__cap" title="Modo foto: oculta los controles para hacer la captura">${ICON.camera}<span>Modo foto</span></button><span class="asep"></span>`;
  for (const p of orderedPeople(cur)) {
    const me = p.id === cur.meId;
    h += `<button class="achip${p.id === sel ? " on" : ""}" data-a="${p.id}" style="${ncVar(p)}">${pAvatar(p, 26)}<span>${esc(me ? "Tú" : firstName(p.name))}</span></button>`;
  }
  h += `<button class="achip ico${sel === "__sys" ? " on" : ""}" data-a="__sys" title="Aviso centrado (p. ej. «Ana añadió a Pau»)">${ICON.info}<span>Aviso</span></button>`;
  h += `<button class="achip ico" data-a="__add" title="Añadir persona">${ICON.personAdd}<span>${cur.type === "group" ? "Añadir" : "Cambiar"}</span></button>`;
  $("#authors").innerHTML = h;
  const on = $("#authors .achip.on");
  if (on) on.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function updateComposer() {
  const inp = $("#input");
  const has = inp.value.trim().length > 0;
  const comp_ = $("#composer");
  comp_.classList.toggle("has-text", has);
  comp_.classList.toggle("editing", !!comp.editId);
  if (!cur) return;
  const s = currentSender();
  let ph = "Escribe un mensaje";
  if (!ui.capture) {
    if (comp.editId) ph = "Edita el mensaje";
    else if (s === "__sys") ph = "Texto del aviso…";
    else if (s !== cur.meId) ph = `Mensaje de ${firstName(P(cur, s)?.name)}`;
  }
  if (isMobile() && ph === "Escribe un mensaje") ph = isIOSSkin() ? "" : "Mensaje";
  inp.placeholder = ph;
}

function autogrow() {
  const t = $("#input");
  t.style.height = "auto";
  t.style.height = Math.min(t.scrollHeight, isMobile() ? 126 : 140) + "px";
}

/* ---------------- context bar (reply / edit / insert) ---------------- */
function renderCtx() {
  const bar = $("#ctxBar");
  let h = "";
  if (cur && comp.editId) {
    const m = findMsg(comp.editId);
    h = `<div class="ctx-note">${ICON.edit}<span>Editando: ${esc(plain(m?.text || ""))}</span></div><button class="ib ctx-x" data-x="edit">${ICON.close}</button>`;
  } else if (cur && (comp.replyTo || comp.insertAfter)) {
    h = `<div class="ctx-col">`;
    if (comp.insertAfter) {
      const m = findMsg(comp.insertAfter);
      h += `<div class="ctx-note">${ICON.insert}<span>Insertando debajo de: ${esc(plain(m?.text || (m ? "mensaje" : "")))}</span><button class="ib ctx-x" data-x="insert" style="margin-left:auto">${ICON.close}</button></div>`;
    }
    if (comp.replyTo) h += `<div style="display:flex;gap:6px;align-items:center">${quoteHTML(comp.replyTo)}<button class="ib ctx-x" data-x="reply">${ICON.close}</button></div>`;
    h += `</div>`;
  }
  bar.innerHTML = h;
  bar.hidden = !h;
  $("#foot").classList.toggle("has-ctx", !!h);
}

function setReply(id) {
  const m = findMsg(id);
  if (!m || m.kind === "system") return;
  comp.replyTo = id;
  comp.editId = null;
  renderCtx();
  focusInput();
}
function startEdit(id) {
  const m = findMsg(id);
  if (!m) return;
  comp.editId = id;
  comp.replyTo = null;
  const inp = $("#input");
  inp.value = m.text || "";
  renderCtx();
  updateComposer();
  autogrow();
  focusInput(true);
}
function focusInput(toEnd) {
  const inp = $("#input");
  inp.focus({ preventScroll: true });
  if (toEnd) { const n = inp.value.length; inp.setSelectionRange(n, n); }
}

/* ---------------- sending ---------------- */
function nextTs() {
  if (comp.fixedTs) return comp.fixedTs;
  if (comp.insertAfter) { const a = findMsg(comp.insertAfter); if (a) return a.ts; }
  return Date.now();
}
function addMessage(m) {
  if (comp.insertAfter) {
    const i = cur.messages.findIndex(x => x.id === comp.insertAfter);
    if (i >= 0) {
      cur.messages.splice(i + 1, 0, m);
      comp.insertAfter = m.id;
      renderCtx();
      touchChat(true, true);
      requestAnimationFrame(() => { const r = $(`#msgs [data-id="${m.id}"]`); r && r.scrollIntoView({ block: "nearest" }); });
      return;
    }
    comp.insertAfter = null;
    renderCtx();
  }
  cur.messages.push(m);
  touchChat(false);
  appendMessage(m);
  scrollBottom();
}
function senderForMedia() { const s = currentSender(); return s === "__sys" ? cur.meId : s; }

function send() {
  if (!cur) return;
  const inp = $("#input");
  const text = inp.value.replace(/^\s*\n|\s+$/g, "");
  if (comp.editId) {
    const m = findMsg(comp.editId);
    if (m && (text.trim() || m.kind === "image")) m.text = text;
    comp.editId = null;
    inp.value = "";
    renderCtx(); autogrow(); updateComposer();
    touchChat(true, true);
    return;
  }
  if (!text.trim()) { openVoiceSheet(); return; }
  const s = currentSender();
  const m = s === "__sys"
    ? { id: uid(), kind: "system", text: text.trim(), ts: nextTs() }
    : { id: uid(), kind: "text", from: s, text, ts: nextTs() };
  if (comp.replyTo && m.kind !== "system") m.replyTo = comp.replyTo;
  comp.replyTo = null;
  inp.value = "";
  autogrow();
  renderCtx();
  updateComposer();
  addMessage(m);
}

async function attachPhotos(files) {
  if (!cur || !files.length) return;
  const inp = $("#input");
  let caption = inp.value.trim();
  for (const f of files) {
    if (!/^image\//.test(f.type) && !/\.(jpe?g|png|gif|webp|heic|bmp)$/i.test(f.name)) continue;
    try {
      const data = await readImage(f, { max: 1280, q: 0.82 });
      const m = { id: uid(), kind: "image", from: senderForMedia(), src: data, text: caption, ts: nextTs() };
      if (comp.replyTo) { m.replyTo = comp.replyTo; comp.replyTo = null; }
      caption = "";
      addMessage(m);
    } catch { toast("No se ha podido leer la imagen"); }
  }
  inp.value = "";
  autogrow(); renderCtx(); updateComposer();
}
async function attachSticker() {
  const [f] = await pickFiles("image/*");
  if (!f || !cur) return;
  try {
    const data = await readImage(f, { max: 512, mime: "image/webp", q: 0.9 });
    const m = { id: uid(), kind: "sticker", from: senderForMedia(), src: data, ts: nextTs() };
    if (comp.replyTo) { m.replyTo = comp.replyTo; comp.replyTo = null; renderCtx(); }
    addMessage(m);
  } catch { toast("No se ha podido leer la imagen"); }
}

function openVoiceSheet() {
  if (!cur) return;
  const who = senderForMedia();
  const box = sheet("Nota de voz", `
    <p>Se enviará como <b>${esc(nameOf(cur, who))}</b>. Es una nota de voz de mentira: solo se ve, no suena.</p>
    <div class="field"><label>Duración (min:seg)</label><input class="fld" id="vdur" inputmode="numeric" value="0:12"></div>
    <div class="row-btns">${["0:04", "0:09", "0:23", "0:47", "1:36", "3:12"].map(d => `<button class="qb" data-d="${d}">${d}</button>`).join("")}</div>
    <div class="sheet-actions"><button class="btn ghost" data-no>Cancelar</button><button class="btn green" data-ok>Enviar</button></div>`);
  box.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { box.querySelector("#vdur").value = b.dataset.d; });
  box.querySelector("[data-no]").onclick = closeTransient;
  box.querySelector("[data-ok]").onclick = () => {
    const dur = Math.max(1, parseDur(box.querySelector("#vdur").value));
    closeTransient();
    const m = { id: uid(), kind: "voice", from: who, dur, ts: nextTs() };
    if (comp.replyTo) { m.replyTo = comp.replyTo; comp.replyTo = null; renderCtx(); }
    addMessage(m);
  };
}

function openAttachMenu(anchor) {
  menu([
    { icon: "image", label: "Fotos", fn: async () => attachPhotos(await pickFiles("image/*", true)) },
    { icon: "sticker", label: "Sticker", fn: attachSticker },
    { icon: "mic", label: "Nota de voz", fn: openVoiceSheet },
    { icon: "info", label: "Aviso del sistema", fn: () => { setSender("__sys"); focusInput(); } },
  ], anchor);
}

/* ---------------- time picker ---------------- */
function timeSheet({ title, ts, onSave, allowAuto }) {
  const base = ts || Date.now();
  const box = sheet(title, `
    <div class="field"><label>Fecha y hora</label><input class="fld" type="datetime-local" id="tsIn" value="${toLocalInput(base)}"></div>
    <div class="row-btns">
      <button class="qb" data-add="-60">−1 min</button><button class="qb" data-add="60">+1 min</button>
      <button class="qb" data-add="300">+5 min</button><button class="qb" data-add="3600">+1 h</button>
      <button class="qb" data-now>Ahora</button><button class="qb" data-y>Ayer</button>
    </div>
    ${allowAuto ? `<p class="hint">Con «Hora automática», cada mensaje nuevo lleva la hora real del momento en que lo envías.</p>` : ""}
    <div class="sheet-actions">
      ${allowAuto ? `<button class="btn ghost" data-auto>Hora automática</button>` : `<button class="btn ghost" data-no>Cancelar</button>`}
      <button class="btn green" data-ok>Guardar</button>
    </div>`);
  const inp = box.querySelector("#tsIn");
  const getTs = () => { const d = new Date(inp.value); return isNaN(d) ? base : d.getTime(); };
  box.querySelectorAll("[data-add]").forEach(b => b.onclick = () => { inp.value = toLocalInput(getTs() + (+b.dataset.add) * 1000); });
  box.querySelector("[data-now]").onclick = () => { inp.value = toLocalInput(Date.now()); };
  box.querySelector("[data-y]").onclick = () => { inp.value = toLocalInput(getTs() - 86400000); };
  const no = box.querySelector("[data-no]");
  if (no) no.onclick = closeTransient;
  const auto = box.querySelector("[data-auto]");
  if (auto) auto.onclick = () => { closeTransient(); onSave(null); };
  box.querySelector("[data-ok]").onclick = () => { const v = getTs(); closeTransient(); onSave(v); };
}

/* ---------------- emoji picker ---------------- */
const EMOJIS = ("😀 😃 😄 😁 😆 😅 😂 🤣 🥲 ☺️ 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😝 😜 🤪 🤨 🧐 🤓 😎 🥸 🤩 🥳 😏 😒 😞 😔 😟 😕 🙁 ☹️ 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😱 😨 😰 😥 😓 🫣 🤗 🫡 🤔 🫢 🤭 🤫 🤥 😶 😐 😑 😬 🫠 🙄 😯 😦 😧 😮 😲 🥱 😴 🤤 😪 😵 🤐 🥴 🤢 🤮 🤧 😷 🤒 🤕 🤑 🤠 😈 👿 🤡 💩 👻 💀 ☠️ 👽 🤖 🎃 😺 😸 😹 😻 😼 😽 🙀 😿 😾 " +
  "👍 👎 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 🫶 👏 🙌 👐 🤲 🤝 🙏 ✍️ 💪 🦾 🫵 🧠 👀 👁️ 👅 👄 💋 " +
  "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💯 💢 💥 💫 💦 💨 🔥 ✨ ⭐ 🌟 ⚡ 🎉 🎊 🎈 🎁 🏆 ⚽ 🏀 🎮 🎵 🎶 📸 💻 📱 ☎️ 💡 💰 💸 📌 ✅ ❌ ❓ ❗ ‼️ ⚠️ 🚫 🔞 " +
  "🍕 🍔 🍟 🌭 🌮 🍿 🍩 🍪 🎂 🍰 🍫 🍺 🍻 🥂 🍷 🍸 🍹 ☕ 🧉 🥤 🍾 🌹 🌸 🌻 🌈 ☀️ 🌙 ⛄ 🏖️ 🏔️ 🚗 ✈️ 🚀 🏠 🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🦄 🐝 🦋 🐢 🐍 🐙 🦀 🐬 🐳 🦈 🐐 🦍 🐑 🇪🇸 🏳️‍🌈").split(" ").filter(Boolean);

function emojiPicker(anchor, onPick, { keep } = {}) {
  const box = openOverlay(`<div class="emoji-grid">${EMOJIS.map(e => `<button>${e}</button>`).join("")}</div>`, { anchor, cls: "emoji" });
  box.addEventListener("click", e => {
    const b = e.target.closest(".emoji-grid button");
    if (!b) return;
    if (!keep) closeTransient();
    onPick(b.textContent);
  });
}
function insertAtCursor(t) {
  const inp = $("#input");
  const s = inp.selectionStart ?? inp.value.length, e = inp.selectionEnd ?? inp.value.length;
  inp.value = inp.value.slice(0, s) + t + inp.value.slice(e);
  const n = s + t.length;
  inp.setSelectionRange(n, n);
  autogrow(); updateComposer();
}

/* ---------------- message menu ---------------- */
const QUICK = ["👍", "❤️", "😂", "😮", "😢", "🙏"];
function reactorId() { const s = currentSender(); return s === "__sys" ? cur.meId : s; }
function toggleReact(m, e) {
  const who = reactorId();
  m.reacts = m.reacts || [];
  const i = m.reacts.findIndex(r => r.by === who);
  if (i >= 0 && m.reacts[i].e === e) m.reacts.splice(i, 1);
  else if (i >= 0) m.reacts[i].e = e;
  else m.reacts.push({ e, by: who });
  touchChat(true, true);
}

function openMsgMenu(id, anchor) {
  const m = findMsg(id);
  if (!m) return;
  const row = $(`#msgs [data-id="${id}"]`);
  row && row.classList.add("picked");
  const items = [];
  let head = "";
  if (m.kind !== "system" && !m.deleted) {
    const who = reactorId();
    const mine = (m.reacts || []).find(r => r.by === who)?.e;
    head = `<div class="mi-head">Reacciona como <b>${esc(nameOf(cur, who))}</b></div><div class="rx-row">${QUICK.map(e => `<button class="rx${mine === e ? " on" : ""}" data-rx="${e}">${e}</button>`).join("")}<button class="rx more" data-rx="+">${ICON.plus}</button></div><div class="mi-sep"></div>`;
    items.push({ icon: "reply", label: "Responder", fn: () => setReply(id) });
  }
  if (!m.deleted && (m.kind === "text" || m.kind === "system" || m.kind === "image")) items.push({ icon: "edit", label: m.kind === "image" ? "Editar pie de foto" : "Editar texto", fn: () => startEdit(id) });
  if (m.kind !== "system") items.push({ icon: "person", label: "Cambiar autor", right: nameOf(cur, m.from), fn: () => pickAuthor(id) });
  items.push({ icon: "clock", label: "Cambiar hora", right: hhmm(m.ts), fn: () => timeSheet({ title: "Hora del mensaje", ts: m.ts, onSave: v => { if (v) { m.ts = v; touchChat(true, true); } } }) });
  if (m.kind !== "system" && !m.deleted) items.push({ icon: "edit", label: m.edited ? "Quitar «Editado»" : "Marcar «Editado»", fn: () => { m.edited = !m.edited; touchChat(true, true); } });
  if (m.text) items.push({ icon: "copy", label: "Copiar", fn: () => { navigator.clipboard?.writeText(m.text).then(() => toast("Mensaje copiado"), () => toast("No se ha podido copiar")); } });
  items.push({ icon: "insert", label: "Insertar mensajes debajo", fn: () => { comp.insertAfter = id; comp.editId = null; renderCtx(); focusInput(); } });
  if (m.kind !== "system") {
    if (!m.deleted) items.push({ icon: "block", label: "Eliminar para todos", fn: () => { m.deleted = true; touchChat(true, true); } });
    else items.push({ icon: "undo", label: "Restaurar mensaje", fn: () => { m.deleted = false; touchChat(true, true); } });
  }
  items.push({ icon: "del", label: "Borrar del chat", cls: "danger", fn: () => {
    cur.messages = cur.messages.filter(x => x !== m);
    if (comp.replyTo === id) comp.replyTo = null;
    if (comp.insertAfter === id) comp.insertAfter = null;
    renderCtx();
    touchChat(true, true);
  } });
  const box = menu(items, anchor, { head, align: m.from === cur.meId ? "right" : "left" });
  const prevClose = overlay.onClose;
  overlay.onClose = () => { row && row.classList.remove("picked"); prevClose && prevClose(); };
  box.addEventListener("click", e => {
    const b = e.target.closest("[data-rx]");
    if (!b) return;
    const v = b.dataset.rx;
    closeTransient();
    if (v === "+") emojiPicker(anchor, em => toggleReact(m, em));
    else toggleReact(m, v);
  });
}

function pickAuthor(id) {
  const m = findMsg(id);
  if (!m) return;
  menu(orderedPeople(cur).map(p => ({
    icon: pAvatar(p, 28), label: p.id === cur.meId ? `Tú (${p.name})` : p.name, cls: p.id === m.from ? "on" : "",
    right: p.id === m.from ? "✓" : "",
    fn: () => { m.from = p.id; touchChat(true, true); },
  })), null, { head: `<div class="mi-head">¿Quién envía este mensaje?</div>` });
}

function showReactions(id, anchor) {
  const m = findMsg(id);
  if (!m || !m.reacts?.length) return;
  menu(m.reacts.map((r, i) => ({
    icon: pAvatar(P(cur, r.by), 28), label: nameOf(cur, r.by), right: r.e,
    fn: () => { m.reacts.splice(i, 1); touchChat(true, true); },
  })), anchor, { head: `<div class="mi-head">${m.reacts.length} reacción${m.reacts.length > 1 ? "es" : ""} · toca una para quitarla</div>` });
}

/* ---------------- voice playback ---------------- */
const player = { el: null, audio: null, raf: 0, start: 0, offset: 0, dur: 0 };
function voiceProgress(v, t, dur) {
  const bars = v.querySelectorAll(".vwave i");
  const k = dur ? Math.min(1, t / dur) : 0;
  const upto = Math.round(k * bars.length);
  bars.forEach((b, i) => b.classList.toggle("on", i < upto));
  v.querySelector(".vtime").textContent = fmtDur(t > 0 ? t : dur);
}
function stopVoice() {
  if (!player.el) return;
  const v = player.el;
  if (player.audio) { player.audio.pause(); player.audio = null; }
  cancelAnimationFrame(player.raf);
  if (v.isConnected) { v.querySelector(".vplay").innerHTML = ICON.play; voiceProgress(v, 0, +v.dataset.dur || player.dur); }
  player.el = null; player.offset = 0;
}
function toggleVoice(v) {
  if (player.el === v) {
    if (player.audio) { if (player.audio.paused) { player.audio.play(); v.querySelector(".vplay").innerHTML = ICON.pause; } else { player.audio.pause(); v.querySelector(".vplay").innerHTML = ICON.play; } return; }
    if (player.raf) { cancelAnimationFrame(player.raf); player.raf = 0; player.offset += (performance.now() - player.start) / 1000; v.querySelector(".vplay").innerHTML = ICON.play; }
    else { player.start = performance.now(); tickFake(); v.querySelector(".vplay").innerHTML = ICON.pause; }
    return;
  }
  stopVoice();
  player.el = v;
  v.querySelector(".vplay").innerHTML = ICON.pause;
  if (v.dataset.src) {
    const a = new Audio(v.dataset.src);
    player.audio = a;
    a.ontimeupdate = () => voiceProgress(v, a.currentTime, a.duration || 0);
    a.onloadedmetadata = () => { v.dataset.dur = a.duration; };
    a.onended = () => stopVoice();
    a.play().catch(() => { toast("No se puede reproducir este audio"); stopVoice(); });
  } else {
    player.dur = +v.dataset.dur || 1;
    player.offset = 0;
    player.start = performance.now();
    tickFake();
  }
}
function tickFake() {
  const v = player.el;
  if (!v) return;
  const t = player.offset + (performance.now() - player.start) / 1000;
  if (t >= player.dur) { stopVoice(); return; }
  voiceProgress(v, t, player.dur);
  player.raf = requestAnimationFrame(tickFake);
}

/* ---------------- lightbox ---------------- */
function openLightbox(url) {
  closeTransient();
  const el = document.createElement("div");
  el.className = "lightbox";
  el.innerHTML = `<img src="${url}" alt=""><button class="ib" aria-label="Cerrar">${ICON.close}</button>`;
  document.body.append(el);
  overlay = { el };
  el.onclick = () => closeTransient();
}

/* ---------------- pages ---------------- */
function openPage(side, title, html) {
  const el = document.createElement("div");
  el.className = `page page-${side}`;
  el.innerHTML = `<header class="page-head"><button class="ib" data-close>${side === "right" && !isMobile() ? ICON.close : ICON.back}</button><h2>${esc(title)}</h2></header><div class="page-body">${html}</div>`;
  const host = isMobile() ? document.body : side === "left" ? $("#side") : $("#main");
  host.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("open")));
  let closed = false;
  el._close = () => {
    if (closed) return;
    closed = true;
    el.classList.remove("open");
    setTimeout(() => el.remove(), 240);
  };
  navPush(el._close);
  el.querySelector("[data-close]").onclick = () => { if (closed) return; navBack(); };
  return el;
}

/* ---------------- new chat ---------------- */
function openNewChat() {
  const st = { type: "group", photo: null, contactPhoto: null, members: [] };
  const pg = openPage("left", "Nuevo chat", `
    <div class="seg"><button data-t="group" class="on">Grupo</button><button data-t="direct">Chat individual</button></div>
    <div class="nc-top">
      <button class="photo-pick" id="ncPhoto">${ICON.camera}<span>AÑADIR<br>FOTO</span></button>
      <input class="line-in" id="ncName" placeholder="Nombre del grupo" maxlength="100" autocomplete="off">
    </div>
    <div class="sec">
      <div class="field"><label>Tu nombre (tus mensajes salen a la derecha)</label><input class="fld" id="ncMe" placeholder="Yo" maxlength="60" autocomplete="off"></div>
      <div id="ncMembers">
        <div class="sec-title">Participantes</div>
        <div class="add-row"><input class="fld" id="ncAdd" placeholder="Nombre de la persona" maxlength="60" enterkeyhint="done" autocomplete="off"><button class="btn green" id="ncAddBtn">Añadir</button></div>
        <div class="plist" id="ncList"></div>
        <p class="hint">Escribe un nombre y pulsa «Añadir» (o Intro) para cada persona. Toca su foto para cambiarla. Podrás añadir o editar gente más tarde desde la info del grupo.</p>
      </div>
    </div>
    <button class="page-fab" id="ncCreate" title="Crear">${ICON.check}</button>`);
  const $p = s => pg.querySelector(s);

  const renderPhoto = () => {
    const ph = st.type === "group" ? st.photo : st.contactPhoto;
    $p("#ncPhoto").innerHTML = ph ? `<img src="${src(ph)}" alt="">` : `${ICON.camera}<span>AÑADIR<br>FOTO</span>`;
  };
  const renderMembers = () => {
    $p("#ncList").innerHTML = st.members.map((m, i) => `
      <div class="prow" style="--nc:var(--n${m.color % 12})">
        <span class="av-edit" data-ph="${i}">${pAvatar(m, 44)}</span>
        <span class="pname">${esc(m.name)}</span><span class="dot"></span>
        <button class="ib" data-rm="${i}" title="Quitar">${ICON.close}</button>
      </div>`).join("");
  };
  const addMember = () => {
    const inp = $p("#ncAdd");
    const name = inp.value.trim();
    if (!name) return false;
    st.members.push({ id: uid(), name, color: (st.members.length + 1) % 12, photo: null });
    inp.value = "";
    renderMembers();
    inp.focus();
    return true;
  };

  pg.querySelectorAll(".seg button").forEach(b => b.onclick = () => {
    st.type = b.dataset.t;
    pg.querySelectorAll(".seg button").forEach(x => x.classList.toggle("on", x === b));
    $p("#ncName").placeholder = st.type === "group" ? "Nombre del grupo" : "Nombre del contacto";
    $p("#ncMembers").hidden = st.type !== "group";
    renderPhoto();
  });
  $p("#ncPhoto").onclick = async () => {
    const [f] = await pickFiles("image/*");
    if (!f) return;
    try { const d = await readPhoto(f); if (st.type === "group") st.photo = d; else st.contactPhoto = d; renderPhoto(); } catch { toast("No se ha podido leer la imagen"); }
  };
  $p("#ncAddBtn").onclick = addMember;
  $p("#ncAdd").addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); addMember(); } });
  $p("#ncList").addEventListener("click", async e => {
    const rm = e.target.closest("[data-rm]");
    if (rm) { st.members.splice(+rm.dataset.rm, 1); renderMembers(); return; }
    const ph = e.target.closest("[data-ph]");
    if (ph) {
      const [f] = await pickFiles("image/*");
      if (!f) return;
      try { st.members[+ph.dataset.ph].photo = await readPhoto(f); renderMembers(); } catch { toast("No se ha podido leer la imagen"); }
    }
  });
  $p("#ncCreate").onclick = () => {
    if (st.type === "group") addMember();
    const name = $p("#ncName").value.trim();
    if (!name) { toast(st.type === "group" ? "Ponle un nombre al grupo" : "Escribe el nombre del contacto"); $p("#ncName").focus(); return; }
    const me = { id: uid(), name: $p("#ncMe").value.trim() || "Yo", color: 0, photo: null };
    const chat = {
      id: uid(), type: st.type, name: st.type === "group" ? name : "", photo: st.type === "group" ? st.photo : null,
      meId: me.id, participants: [me], messages: [], created: Date.now(),
      ticks: "read", showE2E: true, unread: 0, pinned: false, fav: false, subtitle: "",
    };
    if (st.type === "group") chat.participants.push(...st.members);
    else chat.participants.push({ id: uid(), name, color: 1, photo: st.contactPhoto });
    chats.push(chat);
    scheduleSave(chat);
    if (isMobile()) {
      // the page's history entry becomes the chat's one, so "back" returns to the list
      pg._close();
      const i = nav.lastIndexOf(pg._close);
      if (i >= 0) nav[i] = closeChatMobile; else navPush(closeChatMobile);
      openChat(chat, { silent: true });
    } else {
      navBack();
      openChat(chat);
    }
    if (st.type === "group" && !st.members.length) toast("Grupo creado. Añade gente con el botón «Añadir».");
  };
  setTimeout(() => $p("#ncName").focus(), 260);
}

/* ---------------- chat info ---------------- */
function openInfo() {
  if (!cur) return;
  const c = cur;
  const pg = openPage("right", c.type === "group" ? "Info. del grupo" : "Info. del contacto", "");
  const body = pg.querySelector(".page-body");
  const render = () => {
    const grp = c.type === "group";
    const o = other(c);
    const people = orderedPeople(c);
    const auto = grp ? subtitleText({ ...c, subtitle: "" }) : "";
    body.innerHTML = `
      <div class="info-hero">
        <button class="big-av" data-act="photo">${grp ? cAvatar(c, 200) : pAvatar(o, 200)}<span class="ov-cam">${ICON.camera}CAMBIAR FOTO</span></button>
        <input class="info-name" data-f="name" value="${esc(grp ? c.name : o?.name || "")}" placeholder="${grp ? "Nombre del grupo" : "Nombre"}" maxlength="100">
        <div class="info-sub">${grp ? `Grupo · ${people.length} miembro${people.length === 1 ? "" : "s"}` : "Chat individual"}${c.source === "import" ? " · importado (no se guarda)" : ""}</div>
      </div>
      <div class="card">
        <div class="field"><label>Texto bajo el nombre (cabecera)</label>
          <input class="fld" data-f="subtitle" value="${esc(c.subtitle || "")}" placeholder="${esc(auto || "vacío")}"></div>
        <div class="row-btns" style="padding:0 20px 8px">
          ${(grp ? ["", `${firstName(people[1]?.name || "Ana")} está escribiendo…`, "haz clic aquí para ver la info. del grupo"] : ["", "en línea", "escribiendo…", "grabando audio…", `últ. vez hoy a las ${hhmm(Date.now() - 600000)}`])
            .map(s => `<button class="qb${(c.subtitle || "") === s ? " on" : ""}" data-sub="${esc(s)}">${s ? esc(s) : "Automático"}</button>`).join("")}
        </div>
      </div>
      <div class="card">
        <div class="sec-title" style="margin-top:10px">${people.length} miembro${people.length === 1 ? "" : "s"}</div>
        ${grp ? `<button class="li" data-act="add"><span class="add-circle">${ICON.personAdd}</span><span class="li-main"><span>Añadir miembro</span></span></button>` : ""}
        ${people.map(p => `<button class="li" data-pid="${p.id}" style="${ncVar(p)}">${pAvatar(p, 42)}<span class="li-main"><span style="color:${p.id === c.meId ? "inherit" : "var(--nc)"}">${esc(p.id === c.meId ? "Tú" : p.name)}</span><small>${p.id === c.meId ? esc(p.name) + " · tus mensajes van a la derecha" : "Toca para editar nombre, foto o color"}</small></span>${p.id === c.meId ? `<span class="tag">Tú</span>` : ""}</button>`).join("")}
      </div>
      <div class="card">
        <div class="sec-title" style="margin-top:10px">Opciones</div>
        <label class="li"><span class="li-main"><span>Tipo de chat</span><small>${grp ? "Grupo: nombres y fotos en cada mensaje" : "Individual: sin nombres en las burbujas"}</small></span>
          <select class="fld" data-f="type"><option value="group"${grp ? " selected" : ""}>Grupo</option><option value="direct"${grp ? "" : " selected"}>Individual</option></select></label>
        <label class="li"><span class="li-main"><span>Tus mensajes</span><small>Los checks ✓✓ de tus mensajes</small></span>
          <select class="fld" data-f="ticks">${[["read", "Leídos (azul)"], ["delivered", "Entregados"], ["sent", "Enviados"], ["pending", "Pendientes"]].map(([v, l]) => `<option value="${v}"${(c.ticks || "read") === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="li"><span class="li-main"><span>Mensajes sin leer</span><small>Número verde en la lista de chats</small></span><input class="fld" type="number" min="0" max="9999" data-f="unread" value="${c.unread || 0}"></label>
        <label class="li"><span class="li-main"><span>Fijar chat</span></span><input type="checkbox" class="toggle" data-f="pinned"${c.pinned ? " checked" : ""}></label>
        <label class="li"><span class="li-main"><span>Favorito</span></span><input type="checkbox" class="toggle" data-f="fav"${c.fav ? " checked" : ""}></label>
        <label class="li"><span class="li-main"><span>Aviso de cifrado</span><small>El recuadro amarillo del principio</small></span><input type="checkbox" class="toggle" data-f="showE2E"${c.showE2E !== false ? " checked" : ""}></label>
      </div>
      <div class="card">
        <button class="li" data-act="wall">${ICON.wallpaper}<span class="li-main"><span>Fondo de pantalla</span><small>${c.wallpaper ? (c.wallpaper.type === "image" ? "Foto personalizada" : "Color liso") : "Predeterminado (dibujos)"}</small></span></button>
        <button class="li" data-act="export">${ICON.download}<span class="li-main"><span>Exportar conversación</span><small>Archivo .json para abrirla en otro móvil u ordenador</small></span></button>
        <button class="li danger" data-act="clear">${ICON.block}<span class="li-main"><span>Vaciar chat</span></span></button>
        <button class="li danger" data-act="delete">${ICON.del}<span class="li-main"><span>Eliminar chat</span></span></button>
      </div>`;
  };
  render();

  const changed = (full = true) => { renderHeader(); renderAuthors(); updateComposer(); scheduleSave(c); renderList(); if (full) renderChat(true); };
  body.addEventListener("input", e => {
    const f = e.target.dataset.f;
    if (!f) return;
    if (f === "name") { if (c.type === "group") c.name = e.target.value; else { const o = other(c); if (o) o.name = e.target.value; } changed(false); }
    else if (f === "subtitle") { c.subtitle = e.target.value; changed(false); body.querySelectorAll("[data-sub]").forEach(b => b.classList.toggle("on", b.dataset.sub === c.subtitle)); }
    else if (f === "unread") { c.unread = Math.max(0, parseInt(e.target.value, 10) || 0); changed(false); }
  });
  body.addEventListener("change", e => {
    const f = e.target.dataset.f;
    if (!f) return;
    if (f === "type") { c.type = e.target.value; changed(); render(); pg.querySelector(".page-head h2").textContent = c.type === "group" ? "Info. del grupo" : "Info. del contacto"; }
    else if (f === "ticks") { c.ticks = e.target.value; changed(); }
    else if (f === "pinned" || f === "fav") { c[f] = e.target.checked; changed(false); }
    else if (f === "showE2E") { c.showE2E = e.target.checked; changed(); }
  });
  body.addEventListener("click", async e => {
    const sub = e.target.closest("[data-sub]");
    if (sub) { c.subtitle = sub.dataset.sub; changed(false); render(); return; }
    const pr = e.target.closest("[data-pid]");
    if (pr) { editParticipant(c, pr.dataset.pid, render); return; }
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    if (act === "photo") {
      const target = c.type === "group" ? c : other(c);
      const doPick = async () => {
        const [f] = await pickFiles("image/*");
        if (!f) return;
        try { target.photo = await readPhoto(f); changed(); render(); } catch { toast("No se ha podido leer la imagen"); }
      };
      if (target && target.photo) menu([{ icon: "image", label: "Cambiar foto", fn: doPick }, { icon: "del", label: "Quitar foto", cls: "danger", fn: () => { target.photo = null; changed(); render(); } }], e.target.closest(".big-av"));
      else doPick();
    } else if (act === "add") {
      addParticipant(c, render);
    } else if (act === "wall") {
      wallpaperSheet(c, render);
    } else if (act === "export") {
      exportChat(c);
    } else if (act === "clear") {
      confirmSheet("¿Vaciar este chat?", "Se borrarán todos los mensajes. La gente y la foto se mantienen.", "Vaciar", () => { c.messages = []; changed(); });
    } else if (act === "delete") {
      confirmSheet("¿Eliminar este chat?", "Se borrará la conversación entera de este navegador.", "Eliminar", () => deleteChat(c));
    }
  });
}

function addParticipant(c, after) {
  const used = new Set(c.participants.map(p => p.color));
  let color = 1;
  for (let i = 1; i < 12; i++) if (!used.has(i)) { color = i; break; }
  const p = { id: uid(), name: "", color, photo: null, _new: true };
  editParticipant(c, p, after);
}

function editParticipant(c, pidOrObj, after) {
  const isNew = typeof pidOrObj === "object";
  const p = isNew ? pidOrObj : P(c, pidOrObj);
  if (!p) return;
  const st = { name: p.name, photo: p.photo, color: p.color ?? 0, me: c.meId === p.id };
  const grp = c.type === "group";
  const box = sheet(isNew ? "Añadir persona" : "Editar persona", `
    <div style="display:flex;align-items:center;gap:16px">
      <button class="photo-pick" data-ph>${st.photo ? `<img src="${src(st.photo)}" alt="">` : `${ICON.camera}<span>FOTO</span>`}</button>
      <div style="flex:1;min-width:0"><input class="fld" data-n value="${esc(st.name)}" placeholder="Nombre" maxlength="60" autocomplete="off">
      ${st.photo ? `<button class="qb" data-rmph style="margin-top:8px">Quitar foto</button>` : ""}</div>
    </div>
    <div class="field"><label>Color del nombre</label><div class="swatches">${Array.from({ length: 12 }, (_, i) => `<button class="sw${i === st.color ? " on" : ""}" data-c="${i}" style="--nc:var(--n${i})" aria-label="Color ${i + 1}"></button>`).join("")}</div></div>
    <label class="check"><input type="checkbox" data-me${st.me ? " checked" : ""}${st.me ? " disabled" : ""}> Soy yo (sus mensajes salen a la derecha, con ✓✓)</label>
    <div class="sheet-actions">
      ${!isNew && !st.me && (grp || c.participants.filter(x => !x.left).length > 2) ? `<button class="btn danger" data-rm>Quitar del chat</button><span class="grow"></span>` : ""}
      <button class="btn ghost" data-no>Cancelar</button><button class="btn green" data-ok>${isNew ? "Añadir" : "Guardar"}</button>
    </div>`);
  const nameIn = box.querySelector("[data-n]");
  setTimeout(() => { if (isNew || !isCoarse()) nameIn.focus(); }, 60);
  box.querySelector("[data-ph]").onclick = async () => {
    const [f] = await pickFiles("image/*");
    if (!f) return;
    try { st.photo = await readPhoto(f); box.querySelector("[data-ph]").innerHTML = `<img src="${src(st.photo)}" alt="">`; } catch { toast("No se ha podido leer la imagen"); }
  };
  const rmph = box.querySelector("[data-rmph]");
  if (rmph) rmph.onclick = () => { st.photo = null; box.querySelector("[data-ph]").innerHTML = `${ICON.camera}<span>FOTO</span>`; rmph.remove(); };
  box.querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
    st.color = +b.dataset.c;
    box.querySelectorAll("[data-c]").forEach(x => x.classList.toggle("on", x === b));
  });
  box.querySelector("[data-no]").onclick = closeTransient;
  const rm = box.querySelector("[data-rm]");
  if (rm) rm.onclick = () => {
    closeTransient();
    const used = c.messages.some(m => m.from === p.id);
    if (used) p.left = true; else c.participants = c.participants.filter(x => x !== p);
    afterParticipantChange(c, after);
    toast(used ? `${firstName(p.name)} ya no está en el chat (sus mensajes se mantienen)` : "Persona quitada");
  };
  const save = () => {
    const name = nameIn.value.trim();
    if (!name) { nameIn.focus(); toast("Escribe un nombre"); return; }
    p.name = name; p.photo = st.photo; p.color = st.color;
    delete p._new;
    if (isNew) {
      if (c.type === "direct") {
        // a 1:1 chat has one contact: the new person replaces the old one in the header
        const o = other(c);
        if (o) { if (c.messages.some(m => m.from === o.id)) o.left = true; else c.participants = c.participants.filter(x => x !== o); }
      }
      c.participants.push(p);
      if (cur === c) comp.sender[c.id] = p.id;
    }
    if (box.querySelector("[data-me]").checked && !st.me) c.meId = p.id;
    closeTransient();
    afterParticipantChange(c, after);
  };
  box.querySelector("[data-ok]").onclick = save;
  nameIn.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); save(); } });
}
function afterParticipantChange(c, after) {
  scheduleSave(c);
  renderList();
  if (cur === c) { renderHeader(); renderAuthors(); updateComposer(); renderChat(true); }
  after && after();
}

function deleteChat(c) {
  chats = chats.filter(x => x !== c);
  if (c.source !== "import") store.del(c.id).catch(() => {});
  $$(".page").forEach(p => p._close && p._close());
  if (cur === c) closeChat();
  renderList();
  toast("Chat eliminado");
}

/* ---------------- export / import ---------------- */
function exportChat(c) {
  const data = JSON.stringify({ app: "mywats", version: 1, chat: { ...c, source: undefined } });
  const name = (chatTitle(c) || "chat").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 60);
  download(`${name}.mywats.json`, data);
  if (c.source === "import") toast("Ojo: fotos y audios de un chat importado no se incluyen");
}
async function importJSON() {
  const [f] = await pickFiles(".json,application/json");
  if (!f) return;
  try {
    const obj = JSON.parse(await f.text());
    const c = obj.chat || obj;
    if (!Array.isArray(c.participants) || !Array.isArray(c.messages)) throw new Error("bad");
    c.id = chats.some(x => x.id === c.id) || !c.id ? uid() : c.id;
    delete c.source;
    c.messages = c.messages.filter(m => m && m.id && m.ts);
    // drop media that pointed to temporary object URLs
    c.messages.forEach(m => { if (m.src && String(m.src).startsWith("blob:")) { m.kind = "missing"; m.text = "Multimedia no incluido"; delete m.src; } });
    chats.push(c);
    scheduleSave(c);
    openChat(c);
    toast("Conversación importada");
  } catch { toast("Ese archivo no es una conversación válida"); }
}

/* --- WhatsApp export (_chat.txt + media) --- */
const START_IOS = /^\[(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([APap]\.?\s?[Mm]\.?)?\]\s*(.*)$/;
const START_AND = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([APap]\.?\s?[Mm]\.?)?\s+-\s+(.*)$/;
const stripMarks = s => (s || "").replace(/[‎‏‪-‮⁦-⁩﻿]/g, "");
function parseExport(text) {
  const msgs = [];
  let cur_ = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = stripMarks(raw);
    const m = line.match(START_IOS) || line.match(START_AND);
    if (m) {
      if (cur_) msgs.push(cur_);
      let [, d, mo, y, hh, mm, ss, ampm, rest] = m;
      y = y.length === 2 ? "20" + y : y;
      let hour = parseInt(hh, 10);
      if (ampm) { const pm = /p/i.test(ampm); if (pm && hour < 12) hour += 12; if (!pm && hour === 12) hour = 0; }
      const ts = new Date(+y, +mo - 1, +d, hour, +mm, ss ? +ss : 0).getTime();
      let sender = null, body = rest;
      const sm = rest.match(/^([^:]{1,60}?):\s([\s\S]*)$/);
      if (sm) { sender = sm[1].trim(); body = sm[2]; }
      const rawRest = raw.slice(raw.indexOf(sm ? ": " : "") + (sm ? 2 : 0));
      cur_ = { ts, sender, body, mark: /^[\u200e\u200f]/.test(rawRest) };
    } else if (cur_) cur_.body += "\n" + line;
  }
  if (cur_) msgs.push(cur_);
  return msgs;
}
function mediaKind(name) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (/STICKER/i.test(name) || ext === "webp") return "sticker";
  if (["jpg", "jpeg", "png", "gif", "heic"].includes(ext)) return "image";
  if (["mp4", "mov", "m4v", "3gp", "webm"].includes(ext)) return "video";
  if (["opus", "mp3", "ogg", "m4a", "aac", "wav"].includes(ext)) return "voice";
  return "file";
}
function ingestExport(files, folderName) {
  const fileMap = {};
  let chatFile = null;
  for (const f of files) {
    const bn = f.name.split(/[\\/]/).pop();
    fileMap[bn] = f;
    if (bn.toLowerCase() === "_chat.txt") chatFile = f;
  }
  if (!chatFile) chatFile = files.find(f => /\.txt$/i.test(f.name));
  if (!chatFile) { toast("No se encuentra _chat.txt en lo que has elegido"); return; }
  const urls = {};
  const urlFor = n => fileMap[n] ? (urls[n] ||= URL.createObjectURL(fileMap[n])) : null;
  chatFile.text().then(text => {
    const raw = parseExport(text);
    if (!raw.length) { toast("No se han encontrado mensajes en el archivo"); return; }
    let title = (folderName || chatFile.webkitRelativePath?.split(/[\\/]/)[0] || "").replace(/^(WhatsApp Chat( with| -)?|Chat de WhatsApp con)\s*/i, "").trim();
    const isAttach = b => /^<[^:>]*:\s*[^>]+>$/.test(b.trim()) || /\((?:file attached|archivo adjunto|fichero adjunto)\)/i.test(b);
    // iOS group exports write system lines with the group's name as the "sender"
    const bySender = {};
    raw.forEach(r => { if (r.sender) (bySender[r.sender] ||= []).push(r); });
    const pseudo = Object.keys(bySender).filter(n => bySender[n].every(r => r.mark && !isAttach(r.body) && !/^(Se eliminó|Eliminaste|This message was deleted|You deleted)/i.test(r.body.trim())));
    if (!title && pseudo.length === 1) title = pseudo[0];
    const SYS_RE = /cifrados de extremo a extremo|end-to-end encrypted|cre[óo] (el|este) grupo|created (group|this group)|añadió|te añadió|\badded\b|sali[óo] del grupo|\bleft\b|cambi[óo] (el asunto|la foto|la descripción|el nombre|la configuración)|changed (the subject|this group|the group)|se unió|joined using|eliminó a|removed|mensajes temporales|disappearing messages|código de seguridad|security code/i;
    raw.forEach(r => {
      if (!r.sender || pseudo.includes(r.sender)) r.sys = true;
      else if (r.mark && !isAttach(r.body) && (norm(r.sender) === norm(title) || SYS_RE.test(r.body))) r.sys = true;
    });
    const senders = [...new Set(raw.filter(r => !r.sys).map(r => r.sender))];
    const people = senders.map((n, i) => ({ id: uid(), name: n, color: i % 12, photo: null }));
    const byName = Object.fromEntries(people.map(p => [p.name, p]));
    // guess "me": the sender whose name isn't in the export title
    let me = people[people.length - 1];
    const notInTitle = people.filter(p => !norm(title).includes(norm(firstName(p.name))));
    if (title && notInTitle.length === 1) me = notInTitle[0];
    const c = {
      id: uid(), source: "import", type: people.length > 2 ? "group" : "direct",
      name: title || (people.length > 2 ? "Chat importado" : ""), photo: null,
      meId: me?.id, participants: people, messages: [], created: raw[0].ts,
      ticks: "read", showE2E: true, unread: 0, pinned: false, fav: false, subtitle: "",
    };
    for (const r of raw) {
      let body = r.body;
      if (r.sys) { c.messages.push({ id: uid(), kind: "system", text: (r.sender && norm(r.sender) !== norm(title) && !pseudo.includes(r.sender) ? r.sender + ": " : "") + body.trim(), ts: r.ts }); continue; }
      let edited = false;
      body = body.replace(/<(?:Se editó este mensaje\.?|This message was edited|Has editado este mensaje\.?)>/gi, () => { edited = true; return ""; }).trim();
      const m = { id: uid(), kind: "text", from: byName[r.sender].id, text: body, ts: r.ts };
      if (edited) m.edited = true;
      if (/^(Se eliminó este mensaje\.?|Eliminaste este mensaje\.?|This message was deleted\.?|You deleted this message\.?)$/i.test(body)) { m.deleted = true; m.text = ""; }
      let attach = (body.match(/^<[^:>]*:\s*([^>]+)>$/) || [])[1];
      if (!attach) attach = (body.match(/^([^\n]+?)\s*\((?:file attached|archivo adjunto|fichero adjunto)\)(?:\n([\s\S]*))?$/i) || [])[1];
      if (attach) {
        attach = attach.trim();
        const url = urlFor(attach);
        const kind = mediaKind(attach);
        const cap_ = (body.match(/\)\n([\s\S]*)$/) || [])[1] || "";
        if (!url) { m.kind = "missing"; m.text = `📎 ${attach} (no está en la carpeta)`; }
        else if (kind === "file") { m.kind = "file"; m.src = url; m.name = attach; m.ext = attach.split(".").pop().toUpperCase(); m.text = cap_; }
        else { m.kind = kind; m.src = url; m.text = cap_; }
      } else if (/^<(?:Multimedia omitido|Media omitted|imagen omitida|audio omitido|video omitido|sticker omitido)>$/i.test(body)) {
        m.kind = "missing"; m.text = "Multimedia omitido";
      }
      c.messages.push(m);
    }
    c.messages = c.messages.filter(m => !(m.kind === "system" && /cifrados de extremo a extremo|end-to-end encrypted/i.test(m.text)));
    chats.push(c);
    openChat(c);
    toast(`${c.messages.length} mensajes importados (solo para esta sesión)`);
  }).catch(() => toast("No se ha podido leer el archivo"));
}
async function walkEntry(entry, out) {
  if (entry.isFile) {
    await new Promise(res => entry.file(f => { out.push(f); res(); }, res));
  } else if (entry.isDirectory) {
    const rd = entry.createReader();
    const all = [];
    await new Promise(res => {
      const read = () => rd.readEntries(ents => { if (!ents.length) res(); else { all.push(...ents); read(); } }, res);
      read();
    });
    for (const c of all) await walkEntry(c, out);
  }
}
function openExportPicker() {
  menu([
    { icon: "folder", label: "Elegir carpeta exportada", fn: async () => {
      const inp = document.createElement("input");
      inp.type = "file"; inp.multiple = true; inp.webkitdirectory = true; inp.style.display = "none";
      inp.onchange = () => { const fs = [...inp.files]; inp.remove(); if (fs.length) ingestExport(fs, fs[0].webkitRelativePath?.split("/")[0]); };
      document.body.append(inp);
      inp.click();
    } },
    { icon: "doc", label: "Elegir archivos (_chat.txt + fotos)", fn: async () => { const fs = await pickFiles("", true); if (fs.length) ingestExport(fs); } },
  ], null, { head: `<div class="mi-head">Descomprime el .zip que da WhatsApp al exportar un chat y elige la carpeta (o _chat.txt y sus archivos). También puedes arrastrar la carpeta a esta ventana.</div>` });
}

/* ---------------- menus ---------------- */
const THEMES = { auto: "Automático", dark: "Oscuro", light: "Claro" };
function openListMenu(anchor) {
  menu([
    { icon: "newChat", label: "Nuevo chat", fn: openNewChat },
    { icon: "folder", label: "Abrir exportación de WhatsApp", fn: openExportPicker },
    { icon: "upload", label: "Importar conversación (.json)", fn: importJSON },
    "-",
    { icon: "theme", label: "Tema", right: THEMES[settings.theme], keep: true, fn: b => { const k = Object.keys(THEMES); settings.theme = k[(k.indexOf(settings.theme) + 1) % k.length]; applyTheme(); ls.set("mywats.settings", settings); b.querySelector(".mi-r").textContent = THEMES[settings.theme]; } },
    { icon: "phone", label: "Estilo en el móvil", right: SKINS[settings.skin || "auto"], keep: true, fn: b => { const k = Object.keys(SKINS); settings.skin = k[(k.indexOf(settings.skin || "auto") + 1) % k.length]; applySkin(); ls.set("mywats.settings", settings); b.querySelector(".mi-r").textContent = SKINS[settings.skin]; } },
    { icon: "wallpaper", label: "Fondo con dibujos", right: settings.doodles ? "Sí" : "No", keep: true, fn: b => { settings.doodles = !settings.doodles; applyTheme(); ls.set("mywats.settings", settings); b.querySelector(".mi-r").textContent = settings.doodles ? "Sí" : "No"; } },
  ], anchor, { align: "right" });
}
function openConvMenu(anchor) {
  if (!cur) return;
  const grp = cur.type === "group";
  menu([
    { icon: "info", label: grp ? "Info. del grupo" : "Info. del contacto", fn: openInfo },
    { icon: "search", label: "Buscar", fn: openSearch },
    { icon: "eye", label: ui.capture ? "Salir del modo foto" : "Modo foto (captura)", right: ui.capture ? "Activo" : "", fn: toggleCapture },
    { icon: "clock", label: "Hora de los mensajes", right: comp.fixedTs ? hhmm(comp.fixedTs) : "Auto", fn: openTimeForComposer },
    { icon: "wallpaper", label: "Fondo de pantalla", fn: () => wallpaperSheet(cur) },
    { icon: "download", label: "Exportar (.json)", fn: () => exportChat(cur) },
    "-",
    { icon: "block", label: "Vaciar chat", cls: "danger", fn: () => confirmSheet("¿Vaciar este chat?", "Se borrarán todos los mensajes.", "Vaciar", () => { cur.messages = []; touchChat(); }) },
    { icon: "del", label: "Eliminar chat", cls: "danger", fn: () => { const c = cur; confirmSheet("¿Eliminar este chat?", "Se borrará la conversación entera de este navegador.", "Eliminar", () => deleteChat(c)); } },
    ...(isMobile() ? [] : [{ icon: "close", label: "Cerrar chat", fn: closeChat }]),
  ], anchor, { align: "right" });
}
let captureNav = null;
function setCapture(on) {
  if (ui.capture === on) return;
  ui.capture = on;
  document.body.classList.toggle("capture", on);
  updateComposer();
  if (on) {
    closeTransient();
    $("#input").blur();
    $$(".row.picked").forEach(r => r.classList.toggle("picked", false));
    // Android back button / Escape / tapping the header leave photo mode
    captureNav = () => { captureNav = null; setCapture(false); };
    navPush(captureNav);
    toast("Modo foto: haz la captura. Para salir, pulsa atrás o toca el nombre de arriba");
  } else {
    if (captureNav) {
      const f = captureNav;
      captureNav = null;
      const i = nav.lastIndexOf(f);
      if (i === nav.length - 1) navBack(); else if (i >= 0) nav.splice(i, 1);
    }
    toast("Modo foto desactivado");
  }
}
function toggleCapture() { setCapture(!ui.capture); }
function openTimeForComposer() {
  timeSheet({ title: "Hora de los mensajes nuevos", ts: comp.fixedTs || (cur && lastMsg(cur)?.ts) || Date.now(), allowAuto: true, onSave: v => { comp.fixedTs = v; renderAuthors(); } });
}
function openSearch() {
  $("#chSearch").hidden = false;
  const i = $("#msgSearch");
  i.value = ui.search;
  i.focus();
}
function closeSearch() {
  $("#chSearch").hidden = true;
  if (ui.search) { ui.search = ""; renderChat(); scrollBottom(true); }
}

/* ---------------- demo chat ---------------- */
function demoChat() {
  const t0 = Date.now() - 45 * 60000;
  const me = { id: uid(), name: "Yo", color: 0, photo: null };
  const laura = { id: uid(), name: "Laura Puig", color: 1, photo: null };
  const marc = { id: uid(), name: "Marc", color: 2, photo: null };
  const julia = { id: uid(), name: "Júlia Ferrer", color: 3, photo: null };
  const pau = { id: uid(), name: "Pau", color: 5, photo: null };
  const ms = [];
  const add = (who, text, min, extra = {}) => { const m = { id: uid(), kind: "text", from: who.id, text, ts: t0 + min * 60000, ...extra }; ms.push(m); return m; };
  ms.push({ id: uid(), kind: "system", text: "Laura Puig creó el grupo «Viaje a la playa 🏖️»", ts: t0 - 86400000 });
  ms.push({ id: uid(), kind: "system", text: "Laura Puig te añadió", ts: t0 - 86400000 });
  const q1 = add(laura, "¿Quién se apunta el sábado?", 0);
  add(marc, "Yo!!", 1);
  add(julia, "Yo también 🙋‍♀️", 1);
  add(pau, "Depende de a qué hora salgamos", 2, { replyTo: q1.id });
  add(laura, "A las 9 desde la estación", 3);
  add(laura, "Y no acepto excusas", 3);
  const mine = add(me, "Me apunto, llevo la nevera", 4, { reacts: [{ e: "❤️", by: laura.id }, { e: "👍", by: julia.id }] });
  add(marc, "💪💪", 5, { replyTo: mine.id });
  add(julia, "*Importante*: traed crema solar ☀️", 6);
  return {
    id: uid(), type: "group", name: "Viaje a la playa 🏖️", photo: null, meId: me.id,
    participants: [me, laura, marc, julia, pau], messages: ms, created: t0 - 86400000,
    ticks: "read", showE2E: true, unread: 0, pinned: false, fav: false, subtitle: "",
  };
}

/* ---------------- theme ---------------- */
const SKINS = { auto: "Automático", ios: "iPhone", android: "Android" };
const isIOSDevice = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isIOSSkin = () => (settings.skin || "auto") === "ios" || ((settings.skin || "auto") === "auto" && isIOSDevice());
function applySkin() {
  const ios = isIOSSkin();
  document.body.classList.toggle("skin-ios", ios);
  document.body.classList.toggle("skin-android", !ios);
  if (cur) updateComposer();
}
function applyTheme() {
  const t = settings.theme === "auto" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : settings.theme;
  document.documentElement.dataset.theme = t;
  document.body.classList.toggle("no-doodles", !settings.doodles);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t === "light" ? "#ffffff" : "#161717";
}

/* ---------------- viewport (mobile keyboards) ---------------- */
function syncViewport() {
  const vv = window.visualViewport;
  const root = document.documentElement.style;
  if (!vv || !isCoarse() || vv.scale > 1.01) { root.removeProperty("--vh"); root.removeProperty("--vvo"); return; }
  root.setProperty("--vh", vv.height + "px");
  root.setProperty("--vvo", vv.offsetTop + "px");
}

/* ---------------- wiring ---------------- */
function wire() {
  $$("[data-i]").forEach(el => { el.innerHTML = ICON[el.dataset.i] || ""; });
  document.documentElement.style.setProperty("--reply-ic", iconImg("M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z", "#ffffff"));
  document.documentElement.style.setProperty("--cam-ic", iconImg("M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9z", "#ffffff"));

  document.addEventListener("click", e => {
    if (e.target.closest("[data-deco]")) toast("Solo decorativo 🙂");
  });

  // list
  $("#chatList").addEventListener("click", e => {
    const it = e.target.closest(".ci");
    if (!it) return;
    const c = chats.find(x => x.id === it.dataset.id);
    if (c) openChat(c);
  });
  $("#chatList").addEventListener("keydown", e => {
    if (e.key === "Enter") { const it = e.target.closest(".ci"); if (it) it.click(); }
  });
  $("#listSearch").addEventListener("input", e => { ui.q = e.target.value; renderList(); });
  $("#filters").addEventListener("click", e => {
    const b = e.target.closest(".fchip");
    if (!b) return;
    if (b.id === "filterPlus") { openNewChat(); return; }
    ui.filter = b.dataset.f;
    $$("#filters .fchip").forEach(x => x.classList.toggle("on", x === b));
    renderList();
  });
  $("#newChatBtn").onclick = openNewChat;
  $("#fab").onclick = openNewChat;
  $("#emptyNew").onclick = openNewChat;
  $("#emptyImport").onclick = openExportPicker;
  $("#listMenuBtn").onclick = e => openListMenu(e.currentTarget);
  $("#railSettings").onclick = e => openListMenu(e.currentTarget);

  // header
  $("#backBtn").onclick = () => navBack();
  $("#chInfo").onclick = () => { if (ui.capture) { setCapture(false); return; } openInfo(); };
  $("#convMenuBtn").onclick = e => openConvMenu(e.currentTarget);
  $("#searchBtn").onclick = openSearch;
  $("#searchClose").onclick = closeSearch;
  let st;
  $("#msgSearch").addEventListener("input", e => {
    clearTimeout(st);
    st = setTimeout(() => { ui.search = e.target.value.trim(); renderChat(); if (!ui.search) scrollBottom(true); }, 160);
  });
  $("#msgSearch").addEventListener("keydown", e => { if (e.key === "Escape") closeSearch(); });

  // messages
  const msgs = $("#msgs");
  msgs.addEventListener("scroll", onMsgsScroll, { passive: true });
  $("#toBottom").onclick = () => scrollBottom();
  let suppressClick = false;
  let lp = null;
  msgs.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse") return;
    const row = e.target.closest(".row, .sys");
    if (!row) return;
    lp = { row, id: row.dataset.id, x: e.clientX, y: e.clientY, mode: null, dx: 0, pid: e.pointerId };
    lp.timer = setTimeout(() => {
      if (lp && !lp.mode) {
        lp.mode = "press";
        suppressClick = true;
        if (navigator.vibrate) try { navigator.vibrate(12); } catch { /* ignore */ }
        openMsgMenu(lp.id, row.querySelector(".bubble") || row);
      }
    }, 430);
  });
  msgs.addEventListener("pointermove", e => {
    if (!lp || e.pointerId !== lp.pid) return;
    const dx = e.clientX - lp.x, dy = e.clientY - lp.y;
    if (!lp.mode && (Math.abs(dx) > 9 || Math.abs(dy) > 9)) {
      clearTimeout(lp.timer);
      if (dx > 9 && Math.abs(dx) > Math.abs(dy) * 1.4 && lp.row.classList.contains("row")) {
        lp.mode = "swipe";
        try { lp.row.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      } else lp.mode = "scroll";
    }
    if (lp.mode === "swipe") {
      const d = Math.max(0, Math.min(dx, 100));
      lp.dx = d;
      lp.row.classList.add("swiping");
      lp.row.style.transform = `translateX(${d * .75}px)`;
      lp.row.style.setProperty("--swp", Math.min(1, d / 64));
    }
  });
  const endPress = e => {
    if (!lp || e.pointerId !== lp.pid) return;
    clearTimeout(lp.timer);
    if (lp.mode === "swipe") {
      const row = lp.row, dx = lp.dx, id = lp.id;
      row.style.transition = "transform .18s ease";
      row.style.transform = "";
      setTimeout(() => { row.style.transition = ""; row.classList.remove("swiping"); }, 190);
      if (dx >= 64) { setReply(id); if (navigator.vibrate) try { navigator.vibrate(8); } catch { /* ignore */ } }
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 350);
    }
    if (lp.mode === "press") setTimeout(() => { suppressClick = false; }, 450);
    lp = null;
  };
  msgs.addEventListener("pointerup", endPress);
  msgs.addEventListener("pointercancel", endPress);
  msgs.addEventListener("contextmenu", e => {
    const row = e.target.closest(".row, .sys");
    if (!row) return;
    if (e.target.closest("a") && !isCoarse()) return; // allow "copy link" on desktop
    e.preventDefault();
    if (!isCoarse()) openMsgMenu(row.dataset.id, { left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY });
  });
  msgs.addEventListener("click", e => {
    if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
    const t = e.target;
    const row = t.closest(".row, .sys");
    if (t.closest(".bub-chev, .react-btn")) { e.preventDefault(); openMsgMenu(row.dataset.id, t.closest(".bubble") ? t.closest(".bub-chev") : t.closest(".react-btn")); return; }
    if (t.closest(".reacts")) { showReactions(row.dataset.id, t.closest(".reacts")); return; }
    const q = t.closest(".quote[data-jump]");
    if (q) { jumpTo(q.dataset.jump); return; }
    const img = t.closest("img[data-lb]");
    if (img) { openLightbox(img.src); return; }
    const vp = t.closest(".vplay");
    if (vp) { toggleVoice(vp.closest(".voice")); return; }
    const avs = t.closest(".avs");
    if (avs && avs.dataset.pid) { editParticipant(cur, avs.dataset.pid); return; }
    if (row && row.classList.contains("sys") && !isCoarse()) openMsgMenu(row.dataset.id, row.querySelector("span"));
  });

  // authors
  $("#authors").addEventListener("click", e => {
    const b = e.target.closest(".achip");
    if (!b || !cur) return;
    const a = b.dataset.a;
    if (a === "__time") { openTimeForComposer(); return; }
    if (a === "__cap") { setCapture(true); return; }
    if (a === "__add") { addParticipant(cur); return; }
    if (a !== "__sys" && a === currentSender() && b.classList.contains("on")) { editParticipant(cur, a); return; }
    setSender(a);
    if (!isCoarse()) focusInput();
  });

  // composer
  const inp = $("#input");
  inp.addEventListener("input", () => { autogrow(); updateComposer(); });
  inp.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !isCoarse()) { e.preventDefault(); send(); return; }
    if (e.key === "Escape" && !overlay) {
      let handled = true;
      if (comp.editId) { comp.editId = null; inp.value = ""; autogrow(); renderCtx(); updateComposer(); }
      else if (comp.replyTo) { comp.replyTo = null; renderCtx(); }
      else if (comp.insertAfter) { comp.insertAfter = null; renderCtx(); }
      else handled = false;
      if (handled) e.stopPropagation();
      return;
    }
    // Alt+↑/↓ or Alt+number: switch who is writing
    if (e.altKey && cur && (e.key === "ArrowUp" || e.key === "ArrowDown" || /^[1-9]$/.test(e.key))) {
      e.preventDefault();
      const ids = orderedPeople(cur).map(p => p.id).concat("__sys");
      let i = ids.indexOf(currentSender());
      if (/^[1-9]$/.test(e.key)) i = Math.min(ids.length - 1, +e.key - 1);
      else i = (i + (e.key === "ArrowDown" ? 1 : -1) + ids.length) % ids.length;
      setSender(ids[i]);
    }
  });
  inp.addEventListener("paste", e => {
    const files = [...(e.clipboardData?.files || [])].filter(f => /^image\//.test(f.type));
    if (files.length) { e.preventDefault(); attachPhotos(files); }
  });
  // keep the keyboard open (and focus in the box) when tapping these
  ["#sendBtn", "#authors", "#ctxBar"].forEach(sel => $(sel).addEventListener("pointerdown", e => {
    if (document.activeElement === inp && !e.target.closest('[data-a="__time"], [data-a="__add"], [data-a="__cap"]')) e.preventDefault();
  }));
  $("#sendBtn").onclick = send;
  $("#emojiBtn").onclick = e => emojiPicker(e.currentTarget, em => insertAtCursor(em), { keep: true });
  $("#attachBtnD").onclick = e => openAttachMenu(e.currentTarget);
  $("#attachBtnM").onclick = e => openAttachMenu(e.currentTarget);
  $("#camBtn").onclick = async () => attachPhotos(await pickFiles("image/*", true));
  $("#camBtn2").onclick = async () => attachPhotos(await pickFiles("image/*", true));
  $("#stickerBtn").onclick = e => emojiPicker(e.currentTarget, em => insertAtCursor(em), { keep: true });
  $("#ctxBar").addEventListener("click", e => {
    const x = e.target.closest("[data-x]");
    if (x) {
      const k = x.dataset.x;
      if (k === "edit") { comp.editId = null; inp.value = ""; autogrow(); updateComposer(); }
      if (k === "reply") comp.replyTo = null;
      if (k === "insert") comp.insertAfter = null;
      renderCtx();
      return;
    }
    const q = e.target.closest(".quote[data-jump]");
    if (q) jumpTo(q.dataset.jump);
  });

  // global keys
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (closeTransient()) return;
      const pg = $$(".page").filter(p => !p.classList.contains("out")).pop();
      if (pg) { navBack(); return; }
      if (!$("#chSearch").hidden) closeSearch();
      else if (ui.capture) setCapture(false);
    }
  });

  // drag & drop an export folder / json anywhere
  document.addEventListener("dragover", e => { if (e.dataTransfer?.types?.includes("Files")) e.preventDefault(); });
  document.addEventListener("drop", async e => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    const items = [...e.dataTransfer.items];
    const entries = items.map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
    if (entries.length === 1 && entries[0].isFile && /\.json$/i.test(entries[0].name)) {
      const f = e.dataTransfer.files[0];
      try {
        const obj = JSON.parse(await f.text()); const c = obj.chat || obj;
        if (!Array.isArray(c.participants)) throw 0;
        c.id = uid(); delete c.source; chats.push(c); scheduleSave(c); openChat(c); toast("Conversación importada");
      } catch { toast("Ese archivo no es una conversación válida"); }
      return;
    }
    if (cur && entries.length && entries.every(en => en.isFile && /\.(jpe?g|png|gif|webp)$/i.test(en.name))) {
      attachPhotos([...e.dataTransfer.files]);
      return;
    }
    const files = [];
    for (const en of entries) await walkEntry(en, files);
    if (files.length) ingestExport(files, entries.find(en => en.isDirectory)?.name);
  });

  // theme / viewport
  matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", applyTheme);
  if (window.visualViewport) {
    visualViewport.addEventListener("resize", syncViewport);
    visualViewport.addEventListener("scroll", syncViewport);
    syncViewport();
  }
  let lastMob = isMobile();
  addEventListener("resize", () => {
    const m = isMobile();
    if (m !== lastMob) { lastMob = m; closeTransient(); updateComposer(); }
  });
  // keep "Hoy/Ayer" labels fresh when the tab comes back
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { renderList(); if (cur) renderChat(true); } });
}

/* ---------------- boot ---------------- */
async function boot() {
  applyTheme();
  applySkin();
  buildDoodles();
  wire();
  try {
    chats = (await store.all()) || [];
  } catch (err) {
    console.warn("IndexedDB no disponible", err);
    chats = [];
    toast("Este navegador no deja guardar: los chats se perderán al cerrar");
  }
  let firstRun = false;
  if (!chats.length && !ls.get("mywats.seeded", false)) {
    const d = demoChat();
    chats.push(d);
    scheduleSave(d);
    ls.set("mywats.seeded", true);
    firstRun = true;
  }
  renderList();
  $("#main").classList.add("is-empty");
  if (!isMobile()) {
    const last = chats.find(c => c.id === ls.get("mywats.last", null)) || (firstRun ? chats[0] : null);
    if (last) openChat(last);
  }
}
boot();

})();
