import { isKdeWaylandEnv } from "../electron/isKdeWayland";

describe("isKdeWaylandEnv", () => {
  it("detects a Plasma Wayland session", () => {
    expect(
      isKdeWaylandEnv("linux", {
        XDG_SESSION_TYPE: "wayland",
        XDG_CURRENT_DESKTOP: "KDE",
      })
    ).toBe(true);
    expect(
      isKdeWaylandEnv("linux", {
        WAYLAND_DISPLAY: "wayland-0",
        KDE_FULL_SESSION: "true",
      })
    ).toBe(true);
  });

  it("ignores KDE on X11, other Wayland desktops and other platforms", () => {
    expect(
      isKdeWaylandEnv("linux", {
        XDG_SESSION_TYPE: "x11",
        XDG_CURRENT_DESKTOP: "KDE",
      })
    ).toBe(false);
    expect(
      isKdeWaylandEnv("linux", {
        XDG_SESSION_TYPE: "wayland",
        XDG_CURRENT_DESKTOP: "ubuntu:GNOME",
      })
    ).toBe(false);
    expect(isKdeWaylandEnv("win32", {})).toBe(false);
  });
});
