import { createClient } from '@/lib/supabase/server';
import { getPhotosPageFromGDrive } from '@/lib/gdrive';
import AppHeader from '@/components/AppHeader';
import PortfolioGallery from '@/components/PortfolioGallery';
import { notFound } from 'next/navigation';

function parseCategories(value) {
  if (!value) return [];
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default async function PortfolioCategoryPage({ params }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: setting } = await supabase
    .from('settings')
    .select('value')
    .eq('key', 'portfolio_categories')
    .maybeSingle();

  const categories = parseCategories(setting?.value);
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  const { photos, nextPageToken } = await getPhotosPageFromGDrive(category.folderId, { pageSize: 20, imageSize: 500 });

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <AppHeader />
      <section className="mx-auto max-w-7xl px-6 py-16 md:py-24">
        <div className="mb-12 max-w-3xl">
          <h1 className="text-4xl font-medium tracking-tight md:text-6xl">{category.title}</h1>
          <p className="mt-5 max-w-xl text-sm leading-7 text-neutral-500 dark:text-neutral-400">
            A collection of moments and stories captured through our lens.
          </p>
          <div className="mt-7">
            <a href="/pricelist" className="inline-flex items-center rounded-lg bg-stone-900 px-6 py-3 text-sm font-medium text-white transition hover:bg-neutral-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white">
              Lihat Pricelist
            </a>
          </div>
        </div>

        {photos.length > 0 ? (
          <PortfolioGallery
            photos={photos}
            folderId={category.folderId}
            initialPageToken={nextPageToken}
          />
        ) : (
          <p className="border-y border-black/10 py-16 text-center text-sm text-neutral-500 dark:border-white/10 dark:text-neutral-400">
            Belum ada foto di folder portofolio ini.
          </p>
        )}
      </section>
    </main>
  );
}
