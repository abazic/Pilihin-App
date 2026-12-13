import { createClient } from '@/lib/supabase/server';
import AppHeader from '@/components/AppHeader';
import { getGoogleSheetsPricelist } from '@/lib/google-sheets-pricelist';

export default async function PricelistPage({ searchParams }) {
  const params = await searchParams;
  const selectedServiceId = typeof params?.service === 'string' ? params.service : '';
  const supabase = await createClient();
  const prices = await getGoogleSheetsPricelist().catch((error) => {
    console.error('Pricelist unavailable:', error);
    return null;
  });
  const { data: waSetting } = await supabase.from('settings').select('value').eq('key', 'whatsapp_number').maybeSingle();
  const wa = String(waSetting?.value || process.env.NEXT_PUBLIC_DEFAULT_WHATSAPP || '201553538819').replace(/\\D/g, '');
  const bookingUrl = '/booking';
  const packageIds = ['solo', 'duo', 'group', 'large', 'extended'];

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <AppHeader navigation={<><a href="/" className="hover:text-amber-700">Home</a><a href="/pricelist" aria-current="page">Pricelist</a><a href="/booking" className="hover:text-amber-700">Booking</a><a href="/#portfolio" className="hover:text-amber-700">Portfolio</a><a href="/#services" className="hover:text-amber-700">Service</a><a href="/#contact" className="hover:text-amber-700">Contact</a></>} actions={<a href="/admin" className="rounded-lg px-3 py-2 text-sm text-stone-600 transition-colors hover:bg-stone-900/5 dark:text-stone-300 dark:hover:bg-white/10">Dashboard</a>} />
      <section className="mx-auto max-w-7xl px-6 pb-16 pt-12">
        <h1 className="text-4xl font-medium tracking-tight md:text-6xl">Pricelist</h1>
        {!prices && <p role="alert" className="mt-4 text-sm text-stone-600 dark:text-stone-400">Daftar harga sedang tidak bisa dimuat. Coba lagi sebentar lagi.</p>}
        {selectedServiceId && <div className="mt-8 text-center"><a href="/pricelist" className="text-sm text-amber-800 underline underline-offset-4 dark:text-amber-400">← Lihat semua service</a></div>}
        <div className="mt-14 space-y-16">
          {(selectedServiceId ? (prices?.services || []).filter(service => service.id === selectedServiceId) : prices?.services || []).map((service,serviceIndex)=><section data-reveal id={service.id} key={service.id||serviceIndex}>
            <header className="mb-8">
              {service.headerImageUrl && <img src={service.headerImageUrl} alt="" aria-hidden="true" className="mb-6 h-48 w-full rounded-xl object-cover md:h-80" loading="lazy" />}
              <h2 className="text-3xl font-medium tracking-tight">{service.title}</h2>
              {service.description&&<p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600 dark:text-stone-400">{service.description}</p>}
            </header>
            {([['photoPackages','Photo packages'],['videoPackages','Video packages']]).map(([field,heading])=><div className="mt-8" key={field}><h3 className="mb-5 text-lg font-medium">{heading}</h3>{service[field]?.length?<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{service[field].map((item,i)=><article key={i} className="flex flex-col rounded-2xl border border-black/10 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-stone-900">{item.detail&&<p className="text-xs text-neutral-500">{item.detail}</p>}<h4 className="mt-3 text-xl font-medium">{item.name}</h4>{item.price&&<p className="mt-5 text-3xl">{item.price}</p>}<div className="mt-6 space-y-3 border-t border-black/10 pt-5 text-sm text-neutral-600 dark:border-white/10 dark:text-neutral-300">{[item.duration,item.locations,item.photos,item.extras].filter(Boolean).map((feature,j)=><p key={j}>{feature}</p>)}</div><a href={bookingUrl} className="mt-7 rounded-lg bg-stone-900 px-5 py-3 text-center text-sm text-white transition hover:bg-neutral-700 dark:bg-stone-100 dark:text-neutral-900">Book service</a></article>)}</div>:<p className="text-sm text-neutral-500">Paket {heading.toLowerCase()} segera tersedia.</p>}</div>)}
            {service.addons?.length>0&&<div className="mt-8 border-t border-black/10 pt-7 dark:border-white/10"><div className="mb-5 flex items-end justify-between gap-4"><div><h3 className="mt-1 text-2xl">Add-ons</h3><p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">Upgrade sesi kamu dengan tambahan yang tersedia.</p></div></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{service.addons.map((item,i)=><div key={i} className="flex items-center justify-between gap-4 rounded-xl border border-black/10 bg-white/70 px-4 py-4 transition-colors dark:border-white/10 dark:bg-white/[0.03]"><div className="flex min-w-0 items-center gap-3"><span className="text-sm font-medium leading-snug">{item.name}</span></div>{item.price&&<span className="shrink-0 text-sm font-medium text-neutral-600 dark:text-neutral-300">{item.price}</span>}</div>)}</div></div>}
          </section>)}
        </div>
      </section>
    </main>
  );
}
