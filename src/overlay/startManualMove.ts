import { PointerEvent as ReactPointerEvent } from "react";

import remote from "../utils/electron/remoteWrapper";

const MIN_WIDTH = 120;
const MIN_HEIGHT = 60;

/**
 * Move or resize the overlay from the page itself.
 *
 * On KDE Wayland the overlays bypass the window manager to stay above the game
 * (see createOverlay), so `-webkit-app-region: drag` and edge resizing, which
 * are both requests to the window manager, do nothing. Dragging the top bar
 * moves the window and dragging the corner grip resizes it.
 */
export default function startManualMove(
  e: ReactPointerEvent<HTMLElement>
): void {
  if (!remote || e.button !== 0) return;

  const target = e.target as Element;
  const resizing = !!target.closest(".overlay-resize-grip");
  const moving =
    !!target.closest(".top") && !target.closest(".top-buttons-container");
  if (!resizing && !moving) return;

  e.preventDefault();
  const root = e.currentTarget;
  const { pointerId, screenX, screenY } = e;
  const win = remote.getCurrentWindow();
  // Always computed from where the drag began, so rounding on scaled displays
  // cannot add up along the way.
  const start = win.getBounds();
  let dx = 0;
  let dy = 0;
  let frame = 0;

  const apply = () => {
    frame = 0;
    win.setBounds(
      resizing
        ? {
            ...start,
            width: Math.max(MIN_WIDTH, start.width + dx),
            height: Math.max(MIN_HEIGHT, start.height + dy),
          }
        : { ...start, x: start.x + dx, y: start.y + dy }
    );
  };

  const onMove = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    dx = Math.round(ev.screenX - screenX);
    dy = Math.round(ev.screenY - screenY);
    // setBounds is a synchronous IPC call: at most one per painted frame.
    if (!frame) frame = requestAnimationFrame(apply);
  };

  const onEnd = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    if (frame) {
      cancelAnimationFrame(frame);
      apply();
    }
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerup", onEnd);
    root.removeEventListener("pointercancel", onEnd);
  };

  root.setPointerCapture(pointerId);
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerup", onEnd);
  root.addEventListener("pointercancel", onEnd);
}
