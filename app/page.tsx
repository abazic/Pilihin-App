import { createClient } from '@/lib/supabase/server';
import { DEFAULT_WHATSAPP_NUMBER } from '@/lib/constants';
import { getGoogleSheetsPricelist } from '@/lib/google-sheets-pricelist';
import AppHeader from '@/components/AppHeader';
import Link from 'next/link';
import Image from 'next/image';
import { shouldUnoptimizeDriveImage } from '@/lib/image-source';
import { getPhotosPageFromGDrive, isPortrait } from '@/lib/gdrive';
import HeroSlideshow from '@/components/HeroSlideshow';
import PortfolioImage from '@/components/PortfolioImage';
import { Globe } from 'lucide-react';
export default async function HomePage() {
  const supabase = await createClient();

const { data } = await supabase
  .from('settings')
  .select('value')
  .eq('key', 'whatsapp_number')
  .maybeSingle();

const whatsappNumber = (
  data?.value || DEFAULT_WHATSAPP_NUMBER
).replace(/\D/g, '');

const whatsappUrl = `https://wa.me/${whatsappNumber}`;
// The sheet being unreachable must not take the whole home page down.
const pricelistSource = await getGoogleSheetsPricelist().catch((error) => {
  console.error('Pricelist unavailable:', error);
  return { services: [] };
});
const normalizedPricelist = pricelistSource.services;
  const whatsappMessage = encodeURIComponent(
  'Halo inStories creative, saya ingin bertanya tentang layanan fotografi.'
);

const whatsappContactUrl = `${whatsappUrl}?text=${whatsappMessage}`;

  const { data: socialSetting } = await supabase
    .from('settings')
    .select('value')
    .eq('key', 'social_media_links')
    .maybeSingle();
  let socialLinks = [];
  try {
    const parsed = typeof socialSetting?.value === 'string' ? JSON.parse(socialSetting.value) : socialSetting?.value;
    socialLinks = Array.isArray(parsed) ? parsed.filter((item) => item?.platform && typeof item?.url === 'string' && /^https?:\/\//i.test(item.url)) : [];
  } catch { socialLinks = []; }

  const { data: portfolioSetting } = await supabase
    .from('settings')
    .select('value')
    .eq('key', 'portfolio_categories')
    .maybeSingle();

  let portfolioCategories = [];
  try {
    const parsed = typeof portfolioSetting?.value === 'string'
      ? JSON.parse(portfolioSetting.value)
      : portfolioSetting?.value;
    portfolioCategories = Array.isArray(parsed) ? parsed : [];
  } catch {
    portfolioCategories = [];
  }

  const portfolioCategoriesWithPhotos = await Promise.all(
    portfolioCategories.map(async (category) => ({
      ...category,
      photos: (await getPhotosPageFromGDrive(category.folderId, { pageSize: 100, imageSize: 700 })).photos,
    }))
  );

  // Reuse already-fetched category thumbnails and keep portrait photos only.
  // This avoids a second Google Drive scan and prevents landscape crops in the hero.
  const portfolioHeroPhotos = portfolioCategoriesWithPhotos
    .flatMap((category) => category.photos)
    .filter((photo) => isPortrait(photo));

  // Shuffle once per server render so the opening hero image is random.
  for (let i = portfolioHeroPhotos.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [portfolioHeroPhotos[i], portfolioHeroPhotos[j]] = [portfolioHeroPhotos[j], portfolioHeroPhotos[i]];
  }

  const heroPhotos = portfolioHeroPhotos.length > 0
    ? portfolioHeroPhotos.map((photo) => photo.url.replace(/=s\d+/, '=s900'))
    : ['https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=1200&h=1600&q=85'];
  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 transition-colors duration-300 dark:bg-stone-950 dark:text-stone-100">
      <AppHeader
        navigation={
          <>
            <a className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400" href="/">Home</a>
            <Link className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400" href="/pricelist">Pricelist</Link>
            <Link className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400" href="/booking">Booking</Link>
            <a className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400" href="#portfolio">Portfolio</a>
            <a className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400" href="#services">Service</a>
            <a className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400" href="#contact">Contact</a>
          </>
        }
        actions={
          <a href="/admin" className="rounded-lg px-3 py-2 text-sm text-stone-600 transition-colors hover:bg-stone-900/5 dark:text-stone-300 dark:hover:bg-white/10">Dashboard</a>
        }
      />

      <section className="enter mx-auto grid overflow-x-clip max-w-7xl items-center gap-10 px-6 pb-16 pt-8 md:min-h-[calc(100svh-4rem)] md:grid-cols-[1.1fr_1fr] md:gap-16 md:py-12">
        <div>
          <p className="text-sm text-amber-800 dark:text-amber-400">Photography & visual storytelling</p>
          <h1 className="mt-4 text-4xl font-medium leading-[1.1] tracking-tight text-balance md:text-6xl">
            Every story deserves to be remembered
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-stone-600 dark:text-stone-300">
            Mengabadikan momen berharga menjadi cerita visual yang dapat kamu kenang selamanya.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/booking" className="rounded-lg bg-amber-700 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-amber-800">Book a session</Link>
            <a href="#portfolio" className="rounded-lg border border-stone-900/15 px-6 py-3 text-sm font-medium transition-colors hover:bg-stone-900/5 dark:border-white/15 dark:hover:bg-white/5">Explore portfolio</a>
          </div>
        </div>
        <div className="mx-auto w-full max-w-md md:mr-0">
          <HeroSlideshow images={heroPhotos} interval={6000} />
        </div>
      </section>

<section id="portfolio" className="border-t border-black/10 dark:border-white/10 px-6 py-24">
  <div className="mx-auto max-w-7xl">
    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div>
        <h2 data-reveal className="text-3xl font-medium tracking-tight md:text-5xl">
          Stories worth keeping
        </h2>
      </div>

      <p className="max-w-xs text-sm leading-6 text-neutral-500">
        A collection of moments, emotions, and stories captured through our lens.
      </p>
    </div>

    {portfolioCategoriesWithPhotos.length > 0 ? (
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {portfolioCategoriesWithPhotos.map((category, index) => {
          const cover = category.photos[0];
          return (
            <Link key={category.slug} data-reveal href={`/portfolio/${category.slug}`} className="group block">
              <div className="relative overflow-hidden rounded-xl bg-stone-200 dark:bg-stone-800">
                {cover ? (
                  <PortfolioImage src={cover.url} alt={category.title} width={cover.width} height={cover.height} loading="lazy"
                    className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <div className="aspect-[4/3]" />
                )}
              </div>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="font-mono text-xs tabular-nums text-stone-500">{String(index + 1).padStart(2, '0')}</span>
                <h3 className="text-base font-medium group-hover:text-amber-700 dark:group-hover:text-amber-400">{category.title}</h3>
              </div>
            </Link>
          );
        })}
      </div>
    ) : (
      <p className="mt-12 border-y border-black/10 py-16 text-center text-sm text-neutral-500 dark:border-white/10 dark:text-neutral-400">
        Portofolio akan segera hadir.
      </p>
    )}
  </div>
</section>


      
<section id="services" className="bg-stone-100 px-6 py-24 dark:bg-stone-900">
  <div className="mx-auto max-w-7xl">
    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <h2 data-reveal className="max-w-xl text-3xl font-medium leading-tight tracking-tight text-balance md:text-5xl">Photography for every chapter of your story</h2>
      <p className="max-w-sm text-sm leading-6 text-stone-600 dark:text-stone-400">Explore our photography and videography services.</p>
    </div>
    <div className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {normalizedPricelist.filter((service:any)=>service.showInService!==false).map((service:any)=><Link key={service.id} data-reveal href={`/pricelist?service=${encodeURIComponent(service.id)}`} className="group block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-stone-200 dark:bg-stone-800">
          {service.headerImageUrl&&<Image src={service.headerImageUrl} unoptimized={shouldUnoptimizeDriveImage(service.headerImageUrl)} alt="" aria-hidden="true" fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" quality={75} className="object-cover"/>}
        </div>
        <h3 className="mt-4 text-xl font-medium group-hover:text-amber-700 dark:group-hover:text-amber-400">{service.title}</h3>
        {service.description&&<p className="mt-2 text-sm leading-6 text-stone-600 dark:text-stone-400">{service.description}</p>}
        <span className="mt-3 inline-block text-sm font-medium text-amber-700 dark:text-amber-400">Explore service</span>
      </Link>)}
    </div>
  </div>
</section>

<footer data-reveal id="contact" className="border-t border-black/10 px-6 pt-10 pb-24 dark:border-white/10">
  <div className="mx-auto max-w-7xl">
    <div className="flex items-center justify-between gap-6">
      <Link href="/" className="flex w-fit shrink-0 items-center gap-3 leading-none">
        <img
          src="/instories.svg"
          alt="Logo inStories creative"
          className="h-14 w-10 shrink-0 object-contain transition-[filter] duration-200 dark:invert sm:h-16 sm:w-11"
        />
        <span className="flex flex-col gap-0.5">
          <span className="font-raleway text-2xl tracking-tight text-gray-900 dark:text-white sm:text-3xl">in<span className="font-bold">Stories</span></span>
          <span className="font-raleway text-base tracking-tight text-gray-900 dark:text-white sm:text-lg">creative</span>
        </span>
      </Link>

    </div>

    <div className="mt-8 flex items-start justify-between gap-6">
      <div className="flex flex-col items-start gap-4">
      {socialLinks.map((social, index) => {
        let host = '';
        try { host = new URL(social.url).hostname.toLowerCase().replace(/^www\\./, ''); } catch {}
        const iconSlug = host.includes('instagram.com') ? 'instagram'
          : host.includes('tiktok.com') ? 'tiktok'
          : host.includes('facebook.com') || host.includes('fb.com') ? 'facebook'
          : host.includes('youtube.com') || host.includes('youtu.be') ? 'youtube'
          : host.includes('threads.net') ? 'threads'
          : host === 'x.com' || host.includes('twitter.com') ? 'x'
          : host.includes('linkedin.com') ? 'linkedin'
          : host.includes('pinterest.') ? 'pinterest'
          : host.includes('telegram.') || host === 't.me' ? 'telegram'
          : '';
        const accountName = social.accountName || social.platform;
        return (
          <a key={`${social.url}-${index}`} href={social.url} target="_blank" rel="noopener noreferrer"
            aria-label={accountName} title={accountName}
            className="inline-flex items-center gap-3 text-sm text-neutral-600 transition hover:text-amber-700 dark:text-neutral-300 dark:hover:text-amber-400">
            {iconSlug ? (
              <img src={`https://cdn.simpleicons.org/${iconSlug}`} alt="" aria-hidden="true" width="19" height="19" className="h-[19px] w-[19px] object-contain dark:brightness-0 dark:invert" />
            ) : <Globe size={19} strokeWidth={1.8} />}
            <span>{accountName}</span>
          </a>
        );
      })}
    </div>

    </div>

    <div className="mt-9 border-t border-black/10 pt-5 text-xs text-neutral-500 dark:border-white/10">
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} inStories creative</p>
        <p>Capturing moments, preserving memories</p>
      </div>
    </div>
  </div>
</footer>

      <a href={whatsappContactUrl} target="_blank" rel="noopener noreferrer"
        aria-label="Chat melalui WhatsApp" title="Chat melalui WhatsApp"
        className="fixed bottom-6 right-6 z-50 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] shadow-md transition hover:bg-[#1ebe5d] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#25D366]/40">
        <img src="https://cdn.simpleicons.org/whatsapp/ffffff" alt="" aria-hidden="true" width="28" height="28" className="h-7 w-7" />
      </a>

    </main>
  );
}
