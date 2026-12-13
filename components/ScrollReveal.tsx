'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

// Fades in [data-reveal] elements the first time they are scrolled into view.
// Content is only hidden once this runs, so it stays visible without JavaScript.
export default function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const show = (element: HTMLElement) => {
      element.dataset.shown = '';
      observer.unobserve(element);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry, index) => {
            const element = entry.target as HTMLElement;
            // Items that arrive together follow each other.
            element.style.transitionDelay = `${Math.min(index, 3) * 80}ms`;
            show(element);
          });
      },
      { rootMargin: '0px 0px -8% 0px' },
    );

    const watch = () => {
      document.querySelectorAll<HTMLElement>('[data-reveal]:not([data-shown]):not([data-hidden])').forEach((element) => {
        // Anything already on screen, or above it, is left alone.
        if (element.getBoundingClientRect().top < window.innerHeight) return;
        element.dataset.hidden = '';
        observer.observe(element);
      });
    };

    watch();
    // Catch content rendered later, such as photos loaded after the page.
    const mutations = new MutationObserver(watch);
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
      document.querySelectorAll<HTMLElement>('[data-hidden]').forEach((element) => delete element.dataset.hidden);
    };
  }, [pathname]);

  return null;
}
