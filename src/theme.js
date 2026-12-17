// --- light / dark theme: follows the system until the user picks one ---
export function initTheme() {
  const root = document.documentElement;
  const saved = () => {
    try {
      return localStorage.getItem("theme");
    } catch {
      return null;
    }
  };
  const setTheme = (t) => {
    root.dataset.theme = t;
    // keep the phone status bar / window title bar the same colour as the header
    document.querySelector('meta[name="theme-color"]').content = t === "dark" ? "#211816" : "#ffffff";
  };
  document.querySelectorAll(".theme-toggle").forEach((btn) =>
    btn.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      setTheme(next);
      try {
        localStorage.setItem("theme", next);
      } catch {}
    })
  );
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    if (!saved()) setTheme(e.matches ? "dark" : "light");
  });
}
