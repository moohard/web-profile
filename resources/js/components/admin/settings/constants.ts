/** Label yang ditampilkan untuk tiap section beranda yang bisa diubah teksnya. */
export const SECTION_TEXT_LABELS: Record<string, string> = {
    quick_access: 'Akses cepat (atas hero)',
    news: 'Kabar & informasi (berita)',
    stats: 'Statistik kinerja',
    live_info: 'Transparansi perkara & sidang',
    hours_agenda: 'Jam pelayanan & agenda',
    documents: 'Unduh format berkas',
    innovations: 'Inovasi & aplikasi',
    integrity: 'Zona Integritas',
    awards: 'Predikat & penghargaan',
    survey: 'Survei layanan',
};

/**
 * Urutan section pada payload `homepage_section_texts`. Indeks di array inilah
 * yang muncul pada key error validasi Laravel
 * (mis. `homepage_section_texts.3.title`), sehingga urutannya harus sama
 * antara pembangunan data di index.tsx dan pembacaan error di
 * section-texts-card.tsx.
 */
export const SECTION_TEXT_ORDER = Object.keys(SECTION_TEXT_LABELS);
