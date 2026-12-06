// どの画面・端末で動いているか。どのファイルからも使う小さな部品。
export const $ = (id) => document.getElementById(id);
export const isTauri = "__TAURI_INTERNALS__" in window;

// Which kind of device is this? Used to show only the instructions that apply to it.
// (iPadOS reports itself as a Mac, but has a touch screen.)
const UA = navigator.userAgent;
export const OS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1)
  ? "ios"
  : /Android/.test(UA)
    ? "android"
    : /Windows/.test(UA)
      ? "windows"
      : /Macintosh|Mac OS X/.test(UA)
        ? "mac"
        : "other";
export const isPhone = OS === "ios" || OS === "android";
document.documentElement.dataset.os = OS;
