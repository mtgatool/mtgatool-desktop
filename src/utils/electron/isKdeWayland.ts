import remote from "./remoteWrapper";

type Env = Record<string, string | undefined>;

export function isKdeWaylandEnv(platform: string, env: Env): boolean {
  if (platform !== "linux") return false;
  const wayland = env.XDG_SESSION_TYPE === "wayland" || !!env.WAYLAND_DISPLAY;
  const kde =
    (env.XDG_CURRENT_DESKTOP || "").toUpperCase().split(":").includes("KDE") ||
    env.KDE_FULL_SESSION === "true";
  return wayland && kde;
}

/**
 * Whether we are running in a KDE Plasma Wayland session.
 *
 * Reads the main process' environment on purpose: webpack replaces
 * `process.env` in renderer code with a fixed object, so the session variables
 * are not there.
 */
export default function isKdeWayland(): boolean {
  if (!remote) return false;
  return isKdeWaylandEnv(remote.process.platform, remote.process.env);
}
