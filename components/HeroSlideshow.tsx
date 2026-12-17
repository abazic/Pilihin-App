'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { shouldUnoptimizeDriveImage } from '@/lib/image-source';

interface HeroSlideshowProps {
  images: string[];
  interval?: number;
}

// Position of each card, from the front of the pile to the back.
const PILE = [
  'none',
  'translate(12px, -8px) rotate(4deg)',
  'translate(-12px, -12px) rotate(-5deg)',
];

export default function HeroSlideshow({ images, interval = 6000 }: HeroSlideshowProps) {
  const [turn, setTurn] = useState(0);
  const count = images.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => setTurn((current) => current + 1), interval);
    return () => window.clearInterval(timer);
  }, [count, interval]);

  if (count === 0) return null;

  const active = turn % count;
  // One card fewer than the total, so the card leaving the front can animate out.
  const visible = Math.max(1, Math.min(PILE.length, count - 1));

  return (
    <div
      className="select-none"
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
      aria-label="inStories creative portfolio slideshow"
    >
      <div className="relative isolate mx-4 mt-4 aspect-[4/5]">
        {images.map((image, index) => {
          const depth = (index - active + count) % count;
          const leaving = turn > 0 && count > 1 && depth === count - 1;
          if (depth >= visible && !leaving) return null;

          return (
            <div
              key={index}
              aria-hidden={depth !== 0}
              className={`absolute inset-0 rounded-xl border border-stone-900/10 bg-white p-2 shadow-md dark:border-white/10 dark:bg-white ${
                leaving ? 'stack-out' : turn > 0 ? 'stack-card stack-in' : 'stack-card'
              }`}
              style={leaving ? { zIndex: PILE.length + 1 } : { zIndex: PILE.length - depth, transform: PILE[depth] }}
            >
              <div className="relative h-full overflow-hidden rounded-md bg-stone-200 dark:bg-stone-900">
                <Image
                  src={image}
                  unoptimized={shouldUnoptimizeDriveImage(image)}
                  alt={depth === 0 ? 'inStories creative portfolio photography' : ''}
                  fill
                  sizes="(max-width: 768px) 100vw, 448px"
                  quality={75}
                  loading={depth === 0 ? 'eager' : 'lazy'}
                  draggable={false}
                  className="object-cover"
                />
              </div>
            </div>
          );
        })}
      </div>
      {/* Frame number, as on a contact sheet */}
      <p className="mx-4 mt-4 text-right font-mono text-xs tabular-nums text-stone-500">
        {String(active + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
      </p>
    </div>
  );
}
