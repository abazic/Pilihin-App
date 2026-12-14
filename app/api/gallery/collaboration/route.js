import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isGalleryExpired } from '@/lib/gallery-expiry';

export async function POST(request) {
  try {
    const { slug, action, participantId, nickname, photo } = await request.json();
    if (!slug || !['select', 'unselect'].includes(action) ||
        !/^[0-9a-f-]{36}$/i.test(participantId || '') ||
        typeof nickname !== 'string' || nickname.trim().length < 1 || nickname.trim().length > 32 ||
        !photo?.id || !photo?.name || !photo?.url) {
      return NextResponse.json({ error: 'Data kolaborasi tidak valid.' }, { status: 400 });
    }
    const supabase = await createClient();
    const { data: gallery, error: galleryError } = await supabase.from('galleries')
      .select('id, slug, expire_date, max_photos, collaboration_enabled').eq('slug', slug).single();
    if (galleryError || !gallery) return NextResponse.json({ error: 'Galeri tidak ditemukan.' }, { status: 404 });
    if (!gallery.collaboration_enabled) return NextResponse.json({ error: 'Kolaborasi tidak aktif untuk galeri ini.' }, { status: 403 });
    if (isGalleryExpired(gallery.expire_date)) return NextResponse.json({ error: 'Masa pemilihan foto telah berakhir.' }, { status: 403 });

    if (action === 'select') {
      const { count, error: countError } = await supabase.from('gallery_collaboration_selections')
        .select('id', { count: 'exact', head: true }).eq('slug', slug).eq('participant_id', participantId);
      if (countError) throw countError;
      if (gallery.max_photos !== null && count >= gallery.max_photos) {
        const { data: already } = await supabase.from('gallery_collaboration_selections').select('id')
          .eq('slug', slug).eq('participant_id', participantId).eq('photo_id', String(photo.id)).maybeSingle();
        if (!already) return NextResponse.json({ error: `Maksimal pilihan adalah ${gallery.max_photos} foto per orang.` }, { status: 400 });
      }
      const { data, error } = await supabase.from('gallery_collaboration_selections').upsert({
        slug, participant_id: participantId, nickname: nickname.trim(),
        photo_id: String(photo.id), photo_name: String(photo.name).slice(0, 255),
        photo_url: String(photo.url).slice(0, 2048),
      }, { onConflict: 'slug,participant_id,photo_id', ignoreDuplicates: true }).select().maybeSingle();
      if (error) throw error;
      return NextResponse.json({ success: true, selection: data || null });
    }
    const { error } = await supabase.from('gallery_collaboration_selections').delete()
      .eq('slug', slug).eq('participant_id', participantId).eq('photo_id', String(photo.id));
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Gallery collaboration API error:', error);
    return NextResponse.json({ error: 'Gagal menyimpan perubahan pilihan.' }, { status: 500 });
  }
}
