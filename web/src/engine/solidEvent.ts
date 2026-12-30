/**
 * Solid's handler is `onMouseEnter`. A tree names the DOM event, `mouseenter`, and the first letter
 * alone would build `onMouseenter`, which Solid never listens for. One word (`click`) needs only
 * that first letter. These are the events whose Solid name is not that.
 */
const SOLID_EVENT: Record<string, string> = {
  mouseenter: 'onMouseEnter', mouseleave: 'onMouseLeave', mouseover: 'onMouseOver', mouseout: 'onMouseOut',
  pointerenter: 'onPointerEnter', pointerleave: 'onPointerLeave', pointerdown: 'onPointerDown', pointerup: 'onPointerUp', pointermove: 'onPointerMove', pointercancel: 'onPointerCancel',
  focusin: 'onFocusIn', focusout: 'onFocusOut', keydown: 'onKeyDown', keyup: 'onKeyUp', dblclick: 'onDblClick', contextmenu: 'onContextMenu',
  dragstart: 'onDragStart', dragend: 'onDragEnd', dragenter: 'onDragEnter', dragleave: 'onDragLeave', dragover: 'onDragOver',
  touchstart: 'onTouchStart', touchend: 'onTouchEnd', touchmove: 'onTouchMove', touchcancel: 'onTouchCancel',
};

/** The prop Solid reads for a DOM event a tree named, or for one of the part's own (`imageChange`), however it is written. */
export function solidEvent(event: string, own: readonly string[] = []): string {
  const key = event.toLowerCase();
  const said = own.find((e) => e.toLowerCase() === key);
  if (said) return `on${said[0].toUpperCase()}${said.slice(1)}`;
  return SOLID_EVENT[key] ?? `on${key[0].toUpperCase()}${key.slice(1)}`;
}
