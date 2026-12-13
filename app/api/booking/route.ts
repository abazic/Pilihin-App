import { NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_WHATSAPP_NUMBER } from '@/lib/constants';
import { syncBookingsToGoogleSheets } from '@/lib/google-sheets';
import { getGoogleSheetsPricelist } from '@/lib/google-sheets-pricelist';

const addonId = (name: string) => name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const packageId = (name: string, type: string) => `${type}-${addonId(name)}`;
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
const digits = (v:string) => v.replace(/\D/g,'');
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name||'').trim();
    const rawWhatsapp = digits(String(body.whatsapp||''));
    const whatsapp = rawWhatsapp.startsWith('0') ? '62'+rawWhatsapp.slice(1) : rawWhatsapp.startsWith('8') ? '62'+rawWhatsapp : rawWhatsapp;
    const date = String(body.date||'');
    const time = String(body.time||'');
    const locations = Array.isArray(body.locations) ? body.locations.map((x:string)=>String(x).trim()).filter(Boolean).slice(0,5) : [];
    const packageKey = String(body.package||'');
    const requestedPackageName = String(body.packageName||'').trim();
    const requestedParticipantsRaw = Number(body.participants||11);
    const requestedParticipants = Number.isFinite(requestedParticipantsRaw) ? Math.max(1,Math.min(100,Math.floor(requestedParticipantsRaw))) : 11;
    const participants = requestedParticipants;
    const notes = String(body.notes||'').trim().slice(0,1000);
    const rawMoodboardLinks: unknown[] = Array.isArray(body.moodboardLinks) ? body.moodboardLinks : [];
    const moodboardLinks = rawMoodboardLinks
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.trim())
      .filter(Boolean)
      .slice(0, 8);
    const validMoodboardLinks: string[] = [];
    for (const link of moodboardLinks) {
      try {
        const parsed = new URL(link);
        if (!['http:', 'https:'].includes(parsed.protocol) || link.length > 500) {
          return NextResponse.json({error:'Link referensi harus berupa URL http/https dan maksimal 500 karakter.'},{status:400});
        }
        validMoodboardLinks.push(parsed.toString());
      } catch {
        return NextResponse.json({error:'Salah satu link referensi tidak valid. Periksa kembali URL yang dimasukkan.'},{status:400});
      }
    }
    const storedNotes = [notes, validMoodboardLinks.length ? 'Referensi moodboard / photo:\n' + validMoodboardLinks.map((link, index) => `${index + 1}. ${link}`).join('\n') : '']
      .filter(Boolean).join('\n\n');
    const requestedAddons: Array<{ id: string; quantity: number }> = Array.isArray(body.addons)
      ? (body.addons as unknown[]).flatMap((entry) => {
          if (typeof entry === 'string') return [{ id: entry, quantity: 1 }];
          if (!entry || typeof entry !== 'object') return [];
          const value = entry as { id?: unknown; quantity?: unknown };
          if (typeof value.id !== 'string') return [];
          const quantity = Number(value.quantity);
          return [{ id: value.id, quantity: Number.isFinite(quantity) ? Math.max(0, Math.min(99, Math.floor(quantity))) : 0 }];
        })
      : [];
    const requestedAddonQuantities = new Map<string, number>();
    for (const item of requestedAddons) {
      requestedAddonQuantities.set(item.id, Math.max(requestedAddonQuantities.get(item.id) || 0, item.quantity));
    }
    const pricelist = await getGoogleSheetsPricelist() as { services: Array<{ title: string; photoPackages?: Array<Record<string, unknown>>; videoPackages?: Array<Record<string, unknown>>; addons: Array<{ name?: unknown; price?: unknown }> }> };
    const addonService = pricelist.services.find((item) => /graduation/i.test(item.title));
    const availablePackages = [
      ...(addonService?.photoPackages || []).map((item) => ({ item, type: 'photo' })),
      ...(addonService?.videoPackages || []).map((item) => ({ item, type: 'video' })),
    ].map(({ item, type }) => {
      const packageName = String(item.name || '').trim();
      const perPerson = /person|\/orang|per peserta/i.test(String(item.price || '') + ' ' + String(item.detail || ''));
      const locationMatch = String(item.locations || '').match(/\d+/);
      return { key: packageId(packageName, type), name: packageName, price: parsePrice(item.price), perPerson, includedLocations: locationMatch ? Number(locationMatch[0]) : 1 };
    }).filter((item) => item.key && item.name);
    const selected = availablePackages.find((item) => item.key === packageKey && (!requestedPackageName || item.name === requestedPackageName));
    const availableAddons = (addonService?.addons || []).map((item: { name?: unknown; price?: unknown }) => ({
      key: addonId(String(item.name || '')),
      name: String(item.name || '').trim(),
      price: parsePrice(item.price),
    })).filter((item: { key: string; name: string; price: number }) => item.key && item.name && Number.isFinite(item.price));
    const addonMap = new Map<string, { key: string; name: string; price: number }>(availableAddons.map((item: { key: string; name: string; price: number }) => [item.key, item]));
    const addonKeys = Array.from(requestedAddonQuantities.keys()).filter((key) => addonMap.has(key));
    if(name.length<2 || whatsapp.length<8 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time) || locations.length===0 || !selected) return NextResponse.json({error:'Periksa kembali data nama, WhatsApp, jadwal, lokasi, dan paket.'},{status:400});
    
    const base = selected.perPerson ? selected.price*participants : selected.price;
    const extraLocationCount = Math.max(0, locations.length - selected.includedLocations);
    const addonsPrice = addonKeys.reduce((sum:number,key:string)=> {
      const addon = addonMap.get(key)!;
      const quantity = /lokasi|location/i.test(addon.name) ? extraLocationCount : (requestedAddonQuantities.get(key) || 0);
      return sum + addon.price * quantity;
    }, 0);
    const total = base+addonsPrice;
    const bookingCode = 'PF-'+Date.now().toString().slice(-8);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAdminKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseAdminKey) return NextResponse.json({error:'Booking API belum dikonfigurasi. Admin perlu mengatur NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SECRET_KEY (atau SUPABASE_SERVICE_ROLE_KEY lama) di environment deployment.'},{status:503});
    const supabase = createSupabaseClient(supabaseUrl, supabaseAdminKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const {error} = await supabase.from('booking_requests').insert({
      booking_code:bookingCode,customer_name:name,whatsapp,session_date:date,session_time:time,
      locations,package_key:packageKey,package_name:selected.name,participants,addons:addonKeys.map((key:string)=>{ const addon=addonMap.get(key)!; return {...addon,key,quantity:/lokasi|location/i.test(addon.name)?extraLocationCount:(requestedAddonQuantities.get(key)||0)}; }).filter((addon:any)=>addon.quantity>0),
      base_price:base,addons_price:addonsPrice,total_price:total,notes:storedNotes,status:'pending'
    });
    if(error) { console.error('Booking insert failed',error); return NextResponse.json({error:'Booking belum dapat disimpan. Coba lagi beberapa saat.'},{status:500}); }
    // Spreadsheet sync is best-effort: booking persistence must not fail if Google is unavailable.
    try {
      await syncBookingsToGoogleSheets([{
        booking_code: bookingCode, created_at: new Date().toISOString(),
        customer_name: name, whatsapp, session_date: date, session_time: time,
        package_name: selected.name, participants, locations,
        addons: addonKeys.map((key:string) => { const addon=addonMap.get(key)!; return { name:addon.name, quantity:/lokasi|location/i.test(addon.name)?extraLocationCount:(requestedAddonQuantities.get(key)||0) }; }).filter((addon:any)=>addon.quantity>0),
        moodboard_links: validMoodboardLinks, notes: storedNotes,
        total_price: total, status: 'pending', admin_notes: ''
      }]);
    } catch (syncError) {
      console.error('Google Sheets booking sync failed', syncError);
    }
    const {data:waSetting}=await supabase.from('settings').select('value').eq('key','whatsapp_number').maybeSingle();
    const wa=digits(String(waSetting?.value||DEFAULT_WHATSAPP_NUMBER));
    const fmt=(n:number)=>'Rp '+n.toLocaleString('id-ID');
    const addonLines = addonKeys.map((key:string) => { const addon=addonMap.get(key)!; const quantity=/lokasi|location/i.test(addon.name)?extraLocationCount:(requestedAddonQuantities.get(key)||0); return { addon, quantity }; }).filter(({quantity})=>quantity>0).map(({addon,quantity}) => `${addon.name}${quantity > 1 ? ` (×${quantity})` : ''}: ${fmt(addon.price * quantity)}`);
    const message=[`BOOKING REQUEST · ${bookingCode}`,`Nama: ${name}`,`WhatsApp: ${whatsapp}`,`Tanggal: ${date}`,`Jam: ${time}`,`Lokasi (${locations.length}):\n${locations.map((location:string,index:number)=>`${index+1}. ${location}`).join('\n')}`,`Paket: ${selected.name}`,`Peserta: ${participants}`,`Harga paket: ${fmt(base)}`,`Add-on:\n${addonLines.join('\n')||'-'}`,`Total add-on: ${fmt(addonsPrice)}`,`TOTAL ESTIMASI: ${fmt(total)}`,`Catatan: ${notes||'-'}`,...(validMoodboardLinks.length ? [`Referensi moodboard / photo:\n${validMoodboardLinks.map((link:string,index:number)=>`${index+1}. ${link}`).join('\n')}`] : []),`Status: Menunggu konfirmasi admin`].join('\n');
    return NextResponse.json({bookingCode,total,whatsappUrl:`https://wa.me/${wa}?text=${encodeURIComponent(message)}`});
  } catch { return NextResponse.json({error:'Permintaan tidak valid.'},{status:400}); }
}
