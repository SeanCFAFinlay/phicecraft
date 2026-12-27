// ============================================================================
// POPOVER
//
// A button that opens a short menu. Positioned `fixed` from the button's own
// box, so a menu opened from inside a scrolling rail is never cut off by it.
// ============================================================================

import { useEffect, useRef, useState, type ReactNode } from 'react';

export interface PopoverItem {
  label: string;
  detail?: string;
  icon?: ReactNode;
  tone?: 'default' | 'danger';
  onSelect: () => void;
}

const MENU_WIDTH = 256;
const MARGIN = 8;

export function Popover({
  label,
  items,
  className,
  placement = 'below',
  children,
}: {
  label: string;
  items: PopoverItem[];
  className: string;
  placement?: 'below' | 'right';
  children: ReactNode;
}) {
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = position !== null;

  const toggle = () => {
    const box = buttonRef.current?.getBoundingClientRect();
    if (open || !box) return setPosition(null);
    if (placement === 'right') {
      // Anchored by its lower edge: the rail's menu button is near the bottom.
      setPosition({ left: box.right + MARGIN, bottom: Math.max(MARGIN, window.innerHeight - box.bottom) });
    } else {
      const left = Math.min(box.left, window.innerWidth - MENU_WIDTH - MARGIN);
      setPosition({ left: Math.max(MARGIN, left), top: box.bottom + 6 });
    }
  };

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus();

    const close = () => setPosition(null);
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    // Capture, and stopped here, so Escape closes this menu and nothing else.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') return close();
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
        buttonRef.current?.focus();
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      event.stopPropagation();
      const buttons = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      buttons[(index + step + buttons.length) % buttons.length]?.focus();
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        className={className}
      >
        {children}
      </button>

      {position && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          style={{ ...position, width: MENU_WIDTH }}
          className="fixed z-[110] rounded-xl border border-app-border bg-app-raised p-1.5 shadow-2xl"
        >
          {items.map(item => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setPosition(null);
                item.onSelect();
              }}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left hover:bg-white/[0.07] ${
                item.tone === 'danger' ? 'text-red-300' : 'text-app-text'
              }`}
            >
              {item.icon && <span className="flex w-5 shrink-0 justify-center text-app-muted">{item.icon}</span>}
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold">{item.label}</span>
                {item.detail && <span className="block text-[12px] text-app-muted">{item.detail}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
