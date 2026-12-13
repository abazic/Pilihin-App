'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AppHeader from '@/components/AppHeader';
import { getGoogleSheetsPricelist } from '@/lib/google-sheets-pricelist';

type BookingPackage = { id: string; name: string; desc: string; price: number; perPerson: boolean; includedLocations: number };
const packageId = (name: string, type: string) => `${type}-${addonId(name)}`;
const addonId = (name: string) => name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const parsePrice = (value: unknown) => {
  const text = String(value ?? '').trim().toLowerCase();
  if (!text) return 0;
  const compact = text.match(/(\\d+(?:[.,]\\d+)?)\\s*(k|rb|ribu|jt|juta)\\s*$/i);
  if (compact) {
    const amount = Number(compact[1].replace(',', '.'));
    const multiplier = /^(jt|juta)$/i.test(compact[2]) ? 1_000_000 : 1_000;
    return Number.isFinite(amount) ? Math.round(amount * multiplier) : 0;
  }
  const digits = text.replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
};
const money = (n: number) => 'Rp ' + n.toLocaleString('id-ID');
const countryOptions = [
  { name: 'Indonesia', code: '+62' },
  { name: 'Malaysia', code: '+60' },
  { name: 'Singapore', code: '+65' },
  { name: 'Brunei', code: '+673' },
  { name: 'Thailand', code: '+66' },
  { name: 'Vietnam', code: '+84' },
  { name: 'Philippines', code: '+63' },
  { name: 'India', code: '+91' },
  { name: 'Pakistan', code: '+92' },
  { name: 'Bangladesh', code: '+880' },
  { name: 'United Arab Emirates', code: '+971' },
  { name: 'Saudi Arabia', code: '+966' },
  { name: 'Egypt', code: '+20' },
  { name: 'Turkey', code: '+90' },
  { name: 'United Kingdom', code: '+44' },
  { name: 'United States', code: '+1' },
  { name: 'Canada', code: '+1' },
  { name: 'Australia', code: '+61' },
  { name: 'New Zealand', code: '+64' },
  { name: 'Japan', code: '+81' },
  { name: 'South Korea', code: '+82' },
  { name: 'China', code: '+86' },
  { name: 'Germany', code: '+49' },
  { name: 'France', code: '+33' },
  { name: 'Netherlands', code: '+31' },
  { name: 'Italy', code: '+39' },
  { name: 'Spain', code: '+34' },
  { name: 'Brazil', code: '+55' },
  { name: 'South Africa', code: '+27' },
];


export default function BookingPage() {
  const [name, setName] = useState('');
  const [wa, setWa] = useState('');
  const [countryCode, setCountryCode] = useState('+62');
  const [selectedCountryName, setSelectedCountryName] = useState('Indonesia');
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [locations, setLocations] = useState<string[]>(['']);
  const [moodboardLinks, setMoodboardLinks] = useState<string[]>(['']);
  const [pkg, setPkg] = useState('');
  const [packages, setPackages] = useState<BookingPackage[]>([]);
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('package');
    if (requested && requested.length > 0) {
      setPkg(requested);
      setParticipants(1);
    }
  }, []);
  const [participants, setParticipants] = useState(1);
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [addons, setAddons] = useState<Array<{ id: string; name: string; price: number }>>([]);
  const [addonsLoading, setAddonsLoading] = useState(true);
  const [addonsError, setAddonsError] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const chosen = packages.find((p) => p.id === pkg) || packages[0] || { id: '', name: 'Paket', desc: '', price: 0, perPerson: false, includedLocations: 1 };
  useEffect(() => {
    let active = true;
    getGoogleSheetsPricelist()
      .then((rawData) => {
        const data = rawData as { services: Array<{ title: string; photoPackages?: Array<Record<string, unknown>>; videoPackages?: Array<Record<string, unknown>>; addons: Array<{ name?: unknown; price?: unknown }> }> };
        if (!active) return;
        // Booking saat ini hanya menyediakan paket Graduation, jadi ambil add-ons
        // dari service Graduation. 
        const service = data.services.find((item) => /graduation/i.test(item.title));
        const packageItems: BookingPackage[] = [
          ...(service?.photoPackages || []).map((item) => ({ item, type: 'photo' as const })),
          ...(service?.videoPackages || []).map((item) => ({ item, type: 'video' as const })),
        ].map(({ item, type }) => {
          const name = String(item.name || '').trim();
          const perPerson = /person|\/orang|per peserta/i.test(String(item.price || '') + ' ' + String(item.detail || ''));
          const locationMatch = String(item.locations || '').match(/\d+/);
          return { id: packageId(name, type), name, desc: [item.detail, item.duration, item.locations, item.photos, item.extras].filter(Boolean).join(' · '), price: parsePrice(item.price), perPerson, includedLocations: locationMatch ? Number(locationMatch[0]) : 1 };
        }).filter((item) => item.id && item.name);
        setPackages(packageItems);
        setPkg((current) => {
          const requested = new URLSearchParams(window.location.search).get('package');
          return requested && packageItems.some((item) => item.id === requested) ? requested : packageItems.some((item) => item.id === current) ? current : packageItems[0]?.id || '';
        });
        const items = (service?.addons || []).map((item: { name?: unknown; price?: unknown }) => ({
          id: addonId(String(item.name || '')),
          name: String(item.name || '').trim(),
          price: parsePrice(item.price),
        })).filter((item: { id: string; name: string; price: number }) => item.id && item.name && item.price >= 0);
        setAddons(items);
        setSelected((current) => Object.fromEntries(Object.entries(current).filter(([id]) => items.some((item: { id: string; name: string; price: number }) => item.id === id))));
        setAddonsError('');
      })
      .catch((error) => {
        if (active) setAddonsError(error instanceof Error ? error.message : 'Add-ons gagal dimuat.');
      })
      .finally(() => { if (active) setAddonsLoading(false); });
    return () => { active = false; };
  }, []);
  const locationsArray = locations.map((s) => s.trim()).filter(Boolean);
  const extraLocationCount = Math.max(0, locationsArray.length - chosen.includedLocations);
  const extraLocationAddon = addons.find((item) => /lokasi|location/i.test(item.name));
  const addonQuantity = (id: string) => {
    const item = addons.find((addon) => addon.id === id);
    return item && item.id === extraLocationAddon?.id ? extraLocationCount : selected[id] || 0;
  };
  const base = useMemo(() => chosen.perPerson ? chosen.price * participants : chosen.price, [chosen.perPerson, chosen.price, participants]);
  const addonTotal = addons.reduce((sum, item) => sum + item.price * addonQuantity(item.id), 0);
  const total = base + addonTotal;
  const field = 'mt-2 w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-sm outline-none focus:border-amber-700 dark:border-white/10 dark:bg-[#171714] dark:text-white';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const normalizedCountryCode = countryCode.trim();
    const countryDigits = normalizedCountryCode.replace(/\D/g, '');
    if (!/^\+[1-9]\d{0,3}$/.test(normalizedCountryCode) || countryDigits.length < 1) {
      setError('Kode negara tidak valid. Gunakan format +62, +1, atau kode negara lainnya.');
      return;
    }
    if (!/^\d{6,14}$/.test(wa) || (countryDigits + wa).length > 15) {
      setError('Nomor WhatsApp tidak valid. Masukkan 6–14 digit nomor, tanpa kode negara atau tanda +.');
      return;
    }
    if (locationsArray.length === 0) {
      setError('Isi setidaknya satu lokasi sesi.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, whatsapp: `${normalizedCountryCode}${wa}`, date, time, locations: locationsArray, moodboardLinks: moodboardLinks.map((link) => link.trim()).filter(Boolean), package: pkg, packageName: chosen.name, participants, addons: [...Object.entries(selected).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => ({ id, quantity })), ...(extraLocationAddon && extraLocationCount > 0 ? [{ id: extraLocationAddon.id, quantity: extraLocationCount }] : [])], notes }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Booking gagal');
      window.location.href = data.whatsappUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim booking');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <AppHeader
        navigation={
          <>
            <Link href="/" className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400">Home</Link>
            <Link href="/pricelist" className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400">Pricelist</Link>
            <span aria-current="page" className="font-medium text-amber-700 dark:text-amber-400">Booking</span>
            <Link href="/#portfolio" className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400">Portfolio</Link>
            <Link href="/#services" className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400">Service</Link>
            <Link href="/#contact" className="transition-colors hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400">Contact</Link>
          </>
        }
        actions={
          <Link href="/admin" className="rounded-lg px-3 py-2 text-sm text-stone-600 transition-colors hover:bg-stone-900/5 dark:text-stone-300 dark:hover:bg-white/10">
            Dashboard
          </Link>
        }
      />
      <section className="mx-auto max-w-6xl px-5 py-12 md:py-20">
        <div className="mb-10 max-w-2xl">
          <h1 className="text-4xl font-medium tracking-tight md:text-6xl">Book your moment</h1>
          <p className="mt-4 text-sm leading-7 text-neutral-500">Isi detail sesi. Booking akan masuk sebagai permintaan dan menunggu konfirmasi admin.</p>
        </div>
        <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="space-y-7">
            <section className="rounded-2xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-stone-900">
              <h2 className=" text-2xl"><span className="mr-3 font-mono text-sm tabular-nums text-stone-500">01</span>Your details</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-sm">Nama lengkap<input className={field} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} placeholder="Nama kamu" /></label>
                <label className="text-sm">WhatsApp <span className="text-neutral-500">(kode negara)</span>
                  <div className="mt-2 grid grid-cols-[80px_minmax(0,1fr)] gap-2">
                    <div className="relative">
                      <button
                        type="button"
                        className={field + ' mt-0 flex h-[46px] w-full items-center justify-center gap-1 px-1 text-xs'}
                        onClick={() => setCountryDropdownOpen((open) => !open)}
                        aria-label="Pilih kode negara WhatsApp"
                        aria-haspopup="listbox"
                        aria-expanded={countryDropdownOpen}
                      >
                        <span aria-hidden="true">{({
                          Indonesia: '🇮🇩', Malaysia: '🇲🇾', Singapore: '🇸🇬', Brunei: '🇧🇳',
                          Thailand: '🇹🇭', Vietnam: '🇻🇳', Philippines: '🇵🇭', India: '🇮🇳',
                          Pakistan: '🇵🇰', Bangladesh: '🇧🇩', 'United Arab Emirates': '🇦🇪',
                          'Saudi Arabia': '🇸🇦', Egypt: '🇪🇬', Turkey: '🇹🇷',
                          'United Kingdom': '🇬🇧', 'United States': '🇺🇸', Canada: '🇨🇦',
                          Australia: '🇦🇺', 'New Zealand': '🇳🇿', Japan: '🇯🇵',
                          'South Korea': '🇰🇷', China: '🇨🇳', Germany: '🇩🇪',
                          France: '🇫🇷', Netherlands: '🇳🇱', Italy: '🇮🇹',
                          Spain: '🇪🇸', Brazil: '🇧🇷', 'South Africa': '🇿🇦',
                        } as Record<string, string>)[selectedCountryName]}</span>
                        <span>{countryCode}</span>
                      </button>
                      {countryDropdownOpen && (
                        <div role="listbox" aria-label="Daftar kode negara" className="absolute left-0 top-full z-30 mt-2 max-h-64 w-64 overflow-y-auto rounded-xl border border-black/10 bg-white p-1 shadow-xl dark:border-white/10 dark:bg-stone-900">
                          {countryOptions.map((country) => (
                            <button
                              key={country.name}
                              type="button"
                              role="option"
                              aria-selected={selectedCountryName === country.name}
                              onClick={() => {
                                setCountryCode(country.code);
                                setSelectedCountryName(country.name);
                                setCountryDropdownOpen(false);
                              }}
                              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-neutral-100 dark:hover:bg-white/10"
                            >
                              <span className="w-7 text-base" aria-hidden="true">{({
                                Indonesia: '🇮🇩', Malaysia: '🇲🇾', Singapore: '🇸🇬', Brunei: '🇧🇳',
                                Thailand: '🇹🇭', Vietnam: '🇻🇳', Philippines: '🇵🇭', India: '🇮🇳',
                                Pakistan: '🇵🇰', Bangladesh: '🇧🇩', 'United Arab Emirates': '🇦🇪',
                                'Saudi Arabia': '🇸🇦', Egypt: '🇪🇬', Turkey: '🇹🇷',
                                'United Kingdom': '🇬🇧', 'United States': '🇺🇸', Canada: '🇨🇦',
                                Australia: '🇦🇺', 'New Zealand': '🇳🇿', Japan: '🇯🇵',
                                'South Korea': '🇰🇷', China: '🇨🇳', Germany: '🇩🇪',
                                France: '🇫🇷', Netherlands: '🇳🇱', Italy: '🇮🇹',
                                Spain: '🇪🇸', Brazil: '🇧🇷', 'South Africa': '🇿🇦',
                              } as Record<string, string>)[country.name]}</span>
                              <span className="min-w-0 flex-1">{country.name}</span>
                              <span className="text-neutral-500">{country.code}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <input
                      className={field + ' mt-0 min-w-0'}
                      value={wa}
                      onChange={(e) => setWa(e.target.value.replace(/\D/g, '').slice(0, 14))}
                      required
                      placeholder="Nomor WhatsApp"
                      inputMode="numeric"
                      type="tel"
                      minLength={6}
                      maxLength={14}
                      aria-describedby="whatsapp-hint"
                    />
                  </div>
                  <span id="whatsapp-hint" className="mt-1 block text-xs text-neutral-500">Pilih negara, lalu masukkan nomor lokal tanpa kode negara atau angka 0 di depan.</span>
                </label>
                <label className="text-sm">Tanggal<input className={field} type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} required /></label>
                <label className="text-sm">Jam mulai<input className={field} type="time" value={time} onChange={(e) => setTime(e.target.value)} required /></label>
              </div>
              <div className="mt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="text-sm font-medium">Lokasi sesi <span className="font-normal text-neutral-500">(maksimal 5 lokasi)</span></label>
                  <button type="button" onClick={() => setLocations((items) => items.length < 5 ? [...items, ''] : items)} disabled={locations.length >= 5} className="rounded-lg border border-black/10 px-3 py-2 text-xs font-medium transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:hover:bg-white/5">+ Tambah lokasi</button>
                </div>
                <div className="mt-3 space-y-2">
                  {locations.map((location, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <input className={field + ' mt-0 min-w-0'} value={location} onChange={(e) => setLocations((items) => items.map((item, i) => i === index ? e.target.value : item))} placeholder={index === 0 ? 'Lokasi utama (contoh: Gedung wisuda)' : `Lokasi tambahan ${index + 1}`} required={index === 0} aria-label={`Lokasi sesi ${index + 1}`} />
                      {locations.length > 1 && <button type="button" onClick={() => setLocations((items) => items.filter((_, i) => i !== index))} className="shrink-0 rounded-lg px-3 py-3 text-xs text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30" aria-label={`Hapus lokasi ${index + 1}`}>Hapus</button>}
                    </div>
                  ))}
                </div>
                <p className="mt-1 text-xs text-neutral-500">Tambahkan lokasi yang ingin dikunjungi. Maksimal 5 lokasi.</p>
              </div>
              <div className="mt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">Link referensi moodboard / photo <span className="font-normal text-neutral-500">(opsional)</span></p>
                    <p className="mt-1 text-xs text-neutral-500">Tambahkan link Pinterest, Google Drive, Instagram, atau referensi visual lainnya.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMoodboardLinks((links) => links.length < 8 ? [...links, ''] : links)}
                    disabled={moodboardLinks.length >= 8}
                    className="rounded-lg border border-black/10 px-3 py-2 text-xs font-medium transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:hover:bg-white/5"
                  >
                    + Tambah link
                  </button>
                </div>
                <div className="mt-3 space-y-2">
                  {moodboardLinks.map((link, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        className={field + ' mt-0 min-w-0'}
                        type="url"
                        value={link}
                        onChange={(e) => setMoodboardLinks((links) => links.map((item, i) => i === index ? e.target.value : item))}
                        placeholder={`https://... (referensi ${index + 1})`}
                        aria-label={`Link referensi moodboard ${index + 1}`}
                      />
                      {moodboardLinks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setMoodboardLinks((links) => links.filter((_, i) => i !== index))}
                          className="shrink-0 rounded-lg px-3 py-3 text-xs text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                          aria-label={`Hapus link referensi ${index + 1}`}
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-neutral-500">Maksimal 8 link. Kosongkan jika belum ada referensi.</p>
              </div>
            </section>

            <section className="rounded-2xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-stone-900">
              <h2 className=" text-2xl"><span className="mr-3 font-mono text-sm tabular-nums text-stone-500">02</span>Choose your package</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {packages.map((p) => (
                  <button type="button" key={p.id} onClick={() => { setPkg(p.id); setParticipants(p.perPerson ? 11 : 1); }} className={'rounded-xl border p-4 text-left transition ' + (pkg === p.id ? 'border-amber-700 bg-amber-50 dark:bg-amber-950/20' : 'border-black/10 dark:border-white/10')}>
                    <span className="block font-medium">{p.name}</span>
                    <span className="mt-1 block text-xs text-neutral-500">{p.desc}</span>
                    <span className="mt-3 block text-xl">{p.perPerson ? money(p.price) + ' / orang' : money(p.price)}</span>
                  </button>
                ))}
              </div>
              {chosen.perPerson && (
                <label className="mt-4 block text-sm">Jumlah peserta
                  <input className={field} type="number" min={11} max={100} value={participants} onChange={(e) => setParticipants(Math.max(11, Math.min(100, Number(e.target.value) || 11)))} />
                </label>
              )}
            </section>

            <section className="rounded-2xl border border-black/10 bg-white p-6 dark:border-white/10 dark:bg-stone-900">
              <h2 className=" text-2xl"><span className="mr-3 font-mono text-sm tabular-nums text-stone-500">03</span>Add-ons</h2>
              <div className="mt-4 space-y-3">
                {addonsLoading ? <p className="text-sm text-neutral-500">Memuat add-ons dari pricelist…</p> : addonsError ? <p role="alert" className="text-sm text-red-600">{addonsError}</p> : addons.length === 0 ? <p className="text-sm text-neutral-500">Belum ada add-ons untuk service ini.</p> : addons.map((a) => {
                  const isExtraLocation = a.id === extraLocationAddon?.id;
                  const quantity = addonQuantity(a.id);
                  return (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/10 p-4 text-sm dark:border-white/10">
                      <div className="min-w-0"><p className="font-medium">{a.name}</p><p className="mt-1 text-xs text-neutral-500">{money(a.price)}{isExtraLocation && extraLocationCount > 0 ? ' · otomatis dari jumlah lokasi' : ''}</p></div>
                      {isExtraLocation ? <span className="font-medium">{quantity > 0 ? `× ${quantity} · ${money(a.price * quantity)}` : '—'}</span> : <div className="flex items-center gap-3"><div className="flex items-center gap-2"><button type="button" aria-label={`Kurangi ${a.name}`} disabled={quantity <= 0} onClick={() => setSelected((current) => ({ ...current, [a.id]: Math.max(0, quantity - 1) }))} className="h-8 w-8 rounded-full border border-black/15 text-lg disabled:opacity-30 dark:border-white/15">−</button><span className="min-w-5 text-center font-medium tabular-nums">{quantity}</span><button type="button" aria-label={`Tambah ${a.name}`} onClick={() => setSelected((current) => ({ ...current, [a.id]: Math.min(99, quantity + 1) }))} disabled={quantity >= 99} className="h-8 w-8 rounded-full border border-black/15 text-lg disabled:opacity-30 dark:border-white/15">+</button></div><span className="whitespace-nowrap text-xs font-medium text-neutral-600 dark:text-neutral-300">{money(a.price * quantity)}</span></div>}
                    </div>
                  );
                })}
              </div>
              <label className="mt-5 block text-sm">Catatan tambahan
                <textarea className={field} rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Request, referensi, atau detail lainnya" />
              </label>
            </section>
          </div>

          <aside className="h-fit rounded-2xl border border-black/10 bg-stone-100 p-6 dark:border-white/10 dark:bg-stone-900 lg:sticky lg:top-28">
            <p className="text-xs text-neutral-500">Booking summary</p>
            <h2 className="mt-2 text-2xl">{chosen.name}</h2>
            <div className="mt-5 space-y-3 border-t border-black/10 pt-4 text-sm dark:border-white/10">
              <div className="flex justify-between gap-3"><span>Package</span><span>{money(base)}</span></div>
              {addons.filter((a) => addonQuantity(a.id) > 0).map((a) => { const qty = addonQuantity(a.id); return <div className="flex justify-between gap-3" key={a.id}><span>{a.name}{qty > 1 ? ` × ${qty}` : ''}</span><span>{money(a.price * qty)}</span></div>; })}
            </div>
            <div className="mt-5 flex justify-between border-t border-black/10 pt-4 dark:border-white/10"><span className="font-medium">Total estimate</span><strong className=" text-2xl">{money(total)}</strong></div>
            <p className="mt-3 text-xs leading-5 text-neutral-500">Harga final dan ketersediaan jadwal dikonfirmasi admin. Extended Group dihitung per peserta.</p>
            {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button disabled={loading} className="mt-6 w-full rounded-lg bg-amber-700 px-5 py-4 text-sm font-medium text-white transition hover:bg-amber-800 disabled:opacity-50">{loading ? 'Mengirim…' : 'Send booking via WhatsApp'}</button>
            <p className="mt-3 text-center text-xs text-neutral-500">Dengan mengirim, booking tersimpan sebagai Pending.</p>
          </aside>
        </form>
        <div className="mt-10 rounded-2xl bg-stone-100 p-6 text-sm leading-6 text-neutral-600 dark:bg-stone-900 dark:text-neutral-300">
          <strong>Ketentuan sesi:</strong> hadir 10–15 menit lebih awal. Toleransi keterlambatan maksimal 45 menit; keterlambatan dapat mengurangi durasi sesi. Perubahan jam dapat memengaruhi pencahayaan. Hubungi fotografer jika terlambat.
        </div>
      </section>
    </main>
  );
}
