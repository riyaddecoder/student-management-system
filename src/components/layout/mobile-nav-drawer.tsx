'use client';

import * as React from 'react';
import { Menu, X } from 'lucide-react';

interface MobileNavDrawerProps {
  drawerId: string;
  children: React.ReactNode;
}

/**
 * Swipeable mobile navigation drawer backed by native <dialog> + CSS scroll-snap.
 */
export function MobileNavDrawer({ drawerId, children }: MobileNavDrawerProps) {
  const drawerRef = React.useRef<HTMLDialogElement>(null);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const sheetRef = React.useRef<HTMLElement>(null);
  const [expanded, setExpanded] = React.useState(false);

  const closeDrawer = React.useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  }, []);

  const openDrawer = React.useCallback(async () => {
    const drawer = drawerRef.current;
    const scroller = scrollerRef.current;
    if (!drawer || !scroller) return;

    if (!drawer.open) {
      drawer.showModal();
    }

    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
    }

    scroller.scrollTo({ left: 0, behavior: 'auto' });
  }, []);

  React.useEffect(() => {
    const drawer = drawerRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!drawer || !scroller || !sheet) return;

    const visibleThreshold = Math.min(0.05, 1 / Math.max(window.innerWidth, 320));
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && drawer.open) {
          drawer.close();
          setExpanded(false);
        } else if (entry.intersectionRatio >= 0.99) {
          setExpanded(true);
        }
      },
      { root: drawer, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);

    const handleScrollFallback = () => {
      if (!CSS.supports('animation-timeline: scroll()') && sheet.offsetWidth > 0) {
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / sheet.offsetWidth));
        drawer.style.setProperty('--drawer-backdrop', String(ratio));
      }
    };
    if (!CSS.supports('animation-timeline: scroll()')) {
      scroller.addEventListener('scroll', handleScrollFallback, { passive: true });
    }

    const handleDialogClick = (event: MouseEvent) => {
      if (!sheet.contains(event.target as Node)) {
        closeDrawer();
      }
    };

    const handleCancel = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      } else {
        setExpanded(false);
      }
    };

    drawer.addEventListener('click', handleDialogClick);
    drawer.addEventListener('cancel', handleCancel);

    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', handleScrollFallback);
      drawer.removeEventListener('click', handleDialogClick);
      drawer.removeEventListener('cancel', handleCancel);
    };
  }, [closeDrawer]);

  function handleNavClick(event: React.MouseEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('a')) {
      closeDrawer();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openDrawer}
        aria-label="Open navigation menu"
        aria-expanded={expanded}
        aria-controls={drawerId}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900 md:hidden"
      >
        <Menu className="h-4 w-4" />
      </button>

      <dialog ref={drawerRef} id={drawerId} className="Drawer" aria-label="Navigation menu">
        <div ref={scrollerRef} className="Drawer-scroller">
          <nav ref={sheetRef} className="Drawer-sheet" aria-label="Mobile navigation">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <span className="text-sm font-semibold text-slate-900">Student Registry</span>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close navigation menu"
                autoFocus
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div onClick={handleNavClick} className="flex flex-1 flex-col justify-between p-4">
              {children}
            </div>
          </nav>
        </div>
      </dialog>
    </>
  );
}
