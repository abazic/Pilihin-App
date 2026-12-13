'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import ThemeToggle from '@/components/ThemeToggle';

interface AppHeaderProps {
  navigation?: ReactNode;
  actions?: ReactNode;
}

export default function AppHeader({ navigation, actions }: AppHeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const nav = document.querySelector('header nav');
    if (!nav) return;
    const links = Array.from(nav.querySelectorAll('a'));
    const markActive = (key: string) => {
      links.forEach((link) => {
        const href = link.getAttribute('href') || '';
        const linkKey = href === '/' ? 'home' : href.replace(/^\/#?/, '').split('#').pop() || '';
        link.dataset.active = linkKey === key ? 'true' : 'false';
      });
    };
    if (pathname !== '/') {
      markActive(pathname.slice(1));
      return;
    }
    const sections = ['portfolio', 'services', 'contact'].map((id) => document.getElementById(id)).filter((section): section is HTMLElement => Boolean(section));
    markActive('home');
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible?.target instanceof HTMLElement) markActive(visible.target.id);
    }, { rootMargin: '-25% 0px -55% 0px', threshold: [0, 0.1, 0.25, 0.5] });
    sections.forEach((section) => observer.observe(section));
    const handleTop = () => { if (window.scrollY < 120) markActive('home'); };
    window.addEventListener('scroll', handleTop, { passive: true });
    return () => { observer.disconnect(); window.removeEventListener('scroll', handleTop); };
  }, [pathname]);

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b px-4 transition-colors duration-200 sm:px-6 ${
        isScrolled
          ? 'border-stone-900/10 bg-stone-50 dark:border-white/10 dark:bg-stone-950'
          : 'border-transparent'
      }`}
    >
      <div className="relative mx-auto max-w-7xl">
        <div className="flex min-h-16 items-center justify-between gap-3">
          <Link href="/" className="flex w-fit shrink-0 items-center gap-2 leading-tight">
            <img src="/instories.svg" alt="Logo inStories creative" className="h-10 w-7 shrink-0 object-contain dark:invert" />
            <span className="font-raleway text-xl tracking-tight text-stone-900 dark:text-white">in<span className="font-bold">Stories</span> creative</span>
          </Link>
          <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2">
            {actions}
            <ThemeToggle />
          </div>
        </div>
        {navigation && (
          <nav className="flex w-full items-center justify-between overflow-x-auto pb-2 text-[13px] whitespace-nowrap text-stone-600 [scrollbar-width:none] dark:text-stone-400 md:absolute md:left-1/2 md:top-1/2 md:w-auto md:-translate-x-1/2 md:-translate-y-1/2 md:justify-center md:gap-1 md:pb-0 md:text-sm [&::-webkit-scrollbar]:hidden [&>*]:shrink-0 [&>*]:rounded-lg [&>*]:px-1.5 [&>*]:py-2 [&>*]:text-inherit! [&>*]:transition-colors md:[&>*]:px-3 [&>*:hover]:bg-stone-900/5 dark:[&>*:hover]:bg-white/10 [&>[aria-current=page]]:bg-stone-900/8 [&>[aria-current=page]]:text-stone-900! dark:[&>[aria-current=page]]:bg-white/10 dark:[&>[aria-current=page]]:text-white! [&>a[data-active=true]]:bg-stone-900/8 [&>a[data-active=true]]:text-stone-900! dark:[&>a[data-active=true]]:bg-white/10 dark:[&>a[data-active=true]]:text-white!">
            {navigation}
          </nav>
        )}
      </div>
    </header>
  );
}
