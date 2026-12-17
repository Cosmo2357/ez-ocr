import { getVersion } from "@tauri-apps/api/app";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { $ } from "./platform.js";

// --- version & auto update ---
export function initDesktopUpdates() {
  getVersion()
    .then((v) => ($("app-version").textContent = `v${v}`))
    .catch(() => ($("app-version").textContent = __BUILD__.replace(/^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2}).*/, "$1.$2.$3 $4:$5")));

  async function checkForUpdate() {
    try {
      const update = await check();
      if (!update) return;
      const banner = $("update-banner");
      $("update-text").textContent = `Version v${update.version} is available`;
      banner.hidden = false;
      $("update-dismiss").onclick = () => (banner.hidden = true);
      $("update-btn").onclick = async () => {
        const btn = $("update-btn");
        btn.disabled = true;
        $("update-dismiss").hidden = true;
        let total = 0;
        let got = 0;
        try {
          await update.downloadAndInstall((ev) => {
            if (ev.event === "Started") total = ev.data.contentLength || 0;
            else if (ev.event === "Progress") {
              got += ev.data.chunkLength;
              $("update-text").textContent = total
                ? `Downloading ${Math.round((got / total) * 100)}%`
                : "Downloading...";
            } else if (ev.event === "Finished") {
              $("update-text").textContent = "Installing... restarting";
            }
          });
          await relaunch();
        } catch (e) {
          console.error(e);
          $("update-text").textContent = `Update failed: ${e?.message || e}`;
          btn.disabled = false;
        }
      };
    } catch (e) {
      console.warn("update check failed", e);
    }
  }
  checkForUpdate();
}
