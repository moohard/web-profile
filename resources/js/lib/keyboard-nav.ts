/**
 * Hitung indeks tujuan berikutnya untuk pola WAI-ARIA Roving Tabindex
 * (Tabs maupun Radio Group) dengan dukungan wrap-around serta Home/End.
 * Mengembalikan null bila tombol keyboard bukan tombol navigasi grup.
 */
export function resolveRovingIndex(
    currentIndex: number,
    count: number,
    key: string,
    allowVertical = false,
): number | null {
    if (count <= 0) {
        return null;
    }

    const safeCurrent = currentIndex >= 0 ? currentIndex : 0;

    if (key === 'ArrowRight' || (allowVertical && key === 'ArrowDown')) {
        return (safeCurrent + 1) % count;
    }

    if (key === 'ArrowLeft' || (allowVertical && key === 'ArrowUp')) {
        return (safeCurrent - 1 + count) % count;
    }

    if (key === 'Home') {
        return 0;
    }

    if (key === 'End') {
        return count - 1;
    }

    return null;
}
