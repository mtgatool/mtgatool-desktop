import path from "path";
import url from "url";

import { OverlaySettings, Settings } from "../common/defaultConfig";
import {
  WINDOW_OVERLAY_0,
  WINDOW_OVERLAY_1,
  WINDOW_OVERLAY_2,
  WINDOW_OVERLAY_3,
  WINDOW_OVERLAY_4,
} from "../types/app";
import isKdeWayland from "../utils/electron/isKdeWayland";
import remote from "../utils/electron/remoteWrapper";
import getLocalSetting from "../utils/getLocalSetting";

const overlayIdToTitle = [
  WINDOW_OVERLAY_0,
  WINDOW_OVERLAY_1,
  WINDOW_OVERLAY_2,
  WINDOW_OVERLAY_3,
  WINDOW_OVERLAY_4,
];

export default function createOverlay(
  id: number,
  callback?: () => void
): Promise<void> {
  if (!remote) return new Promise((a, r) => r());

  const allSettings = JSON.parse(getLocalSetting("settings")) as Settings;
  const settings: OverlaySettings = allSettings.overlays[id];

  console.warn("allSettings", id, allSettings);

  // Stored bounds can come from a monitor layout that no longer exists, which
  // opens the overlay entirely off-screen — enabled, running, and invisible.
  // Clamp the position into the nearest display's work area.
  const { bounds } = settings;
  const area = remote.screen.getDisplayMatching(bounds).workArea;
  const clampedX = Math.min(
    Math.max(bounds.x, area.x),
    area.x + area.width - Math.min(bounds.width, 120)
  );
  const clampedY = Math.min(
    Math.max(bounds.y, area.y),
    area.y + area.height - 48
  );

  const kdeWayland = isKdeWayland();

  const newWindow = new remote.BrowserWindow({
    transparent: allSettings.overlaysTransparency,
    // resizable: allSettings.overlayResizable,
    // skipTaskbar: allSettings.overlaySkipTaskbar,
    // KWin stacks the active fullscreen window above every "always on top"
    // window, so on KDE Wayland a managed overlay drops behind the game as soon
    // as the game is clicked. On Linux a window *created* non-focusable bypasses
    // the window manager and stays above it; the setFocusable(false) below comes
    // too late for that. Moving and resizing are then ours: startManualMove.
    focusable: !!allSettings.overlaysTransparency && !kdeWayland,
    // Otherwise Electron keeps the outer few pixels for window manager resizing,
    // which swallows clicks on our own grip. setBounds still resizes the window.
    resizable: !kdeWayland,
    backgroundColor: allSettings.overlaysTransparency ? undefined : "#0d0d0f",
    title: overlayIdToTitle[id],
    show: false,
    frame: allSettings.overlayFrame,
    width: settings.bounds.width,
    height: settings.bounds.height,
    x: clampedX,
    y: clampedY,
    alwaysOnTop: true,
    acceptFirstMouse: allSettings.overlayAcceptFirstMouse,
    webPreferences: {
      webSecurity: false,
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  newWindow.removeMenu();
  newWindow.setVisibleOnAllWorkspaces(true);

  // The overlay loads the app HTML whose <title> is "MTG Arena Tool"; Electron
  // would apply that to the window title, overwriting the WINDOW_OVERLAY_<id>
  // title we set above. Everything that identifies which overlay this is
  // (getWindowTitle -> overlayTitleToId) reads that title, and on a miss falls
  // back to `|| 0` — so after the title flips, this overlay would start reading
  // overlay 0's settings (e.g. shareEnabled:false), silently breaking live
  // sharing and mode. Keep the title fixed.
  newWindow.on("page-title-updated", (e: { preventDefault: () => void }) => {
    e.preventDefault();
  });

  const proc: any = process;
  // The slim overlay bundle (src/overlayIndex.tsx), not the full app — see
  // craco.config.js. Keeps the main-app graph out of this renderer's memory.
  newWindow.loadURL(
    remote.app.isPackaged
      ? url.format({
          pathname: path.join(
            proc.resourcesPath,
            "app.asar",
            "build",
            "overlay.html"
          ),
          protocol: "file:",
          slashes: true,
        })
      : "http://localhost:3001/overlay.html"
  );

  remote.require("@electron/remote/main").enable(newWindow.webContents);

  return new Promise<void>((resolve) => {
    newWindow.webContents.once("dom-ready", () => {
      // eslint-disable-next-line func-names
      if (remote && process.env.NODE_ENV === "development") {
        const overlayDevtools = new remote.BrowserWindow({
          title: "MTG Arena Tool - overlay debug",
          icon: path.join(__dirname, "logo512.png"),
        });
        overlayDevtools.removeMenu();
        newWindow.webContents.setDevToolsWebContents(
          overlayDevtools.webContents
        );
        newWindow.webContents.openDevTools({ mode: "detach" });
      }

      setTimeout(() => {
        newWindow.show();
      }, 250);

      setTimeout(() => {
        newWindow.setFocusable(false);
        newWindow.setAlwaysOnTop(true, "pop-up-menu", 1);
      }, 500);
    });

    newWindow.on("close", () => {
      if (callback) callback();
      resolve();
    });
  });
}
