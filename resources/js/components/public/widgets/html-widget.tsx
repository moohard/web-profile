type HtmlWidgetProps = {
    title?: string | null;
    content?: string | null;
};

/**
 * Widget HTML generik. `content` sudah disanitasi di backend dan bisa berisi
 * markup+styling lengkap (kartu, tombol, dsb) karena posisi widget bisa di
 * area terang (AfterContent/Sidebar) atau gelap (Footer) — wrapper di sini
 * dibuat netral (tanpa bingkai ganda) dan label judul dibuat gold polos agar
 * tetap terbaca di kedua konteks warna.
 */
export function HtmlWidget({ title, content }: HtmlWidgetProps) {
    if (!title && !content) {
        return null;
    }

    return (
        <div>
            {title && (
                <p className="text-[0.65rem] font-bold tracking-[0.2em] text-[var(--color-accent-gold)] uppercase">
                    {title}
                </p>
            )}
            {content && (
                <div
                    className={title ? 'mt-3' : undefined}
                    dangerouslySetInnerHTML={{ __html: content }}
                />
            )}
        </div>
    );
}
