/**
 * The panel an element scrolls in. A look-ahead margin only counts when it is
 * measured from the element that scrolls, not from the window.
 */
export function scrollPanel(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
}
