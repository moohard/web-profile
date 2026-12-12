import { describe, expect, it } from 'vitest';
import {
    reconcileSnapshotTranslations,
    resolveSnapshotLockVersion,
} from './autosave-restore';

type DummyTranslation = {
    language_id: number;
    title: string;
};

function isDummy(value: unknown): value is DummyTranslation {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const record = value as Record<string, unknown>;

    return (
        typeof record.language_id === 'number' &&
        typeof record.title === 'string'
    );
}

describe('reconcileSnapshotTranslations', () => {
    it('memakai snapshot untuk bahasa lama dan default untuk bahasa baru', () => {
        const fresh: Record<number, DummyTranslation> = {
            1: { language_id: 1, title: '' },
            2: { language_id: 2, title: '' },
        };

        const merged = reconcileSnapshotTranslations(
            { 1: { language_id: 1, title: 'draft lama' } },
            [1, 2],
            fresh,
            isDummy,
        );

        expect(merged).toEqual({
            1: { language_id: 1, title: 'draft lama' },
            2: { language_id: 2, title: '' },
        });
    });

    it('mengembalikan null bila translations snapshot bukan objek', () => {
        expect(
            reconcileSnapshotTranslations('bukan-objek', [1], {}, isDummy),
        ).toBeNull();
        expect(
            reconcileSnapshotTranslations(null, [1], {}, isDummy),
        ).toBeNull();
    });

    it('memakai default bila kandidat bahasa tak valid', () => {
        const fresh: Record<number, DummyTranslation> = {
            1: { language_id: 1, title: 'bawaan' },
        };

        const merged = reconcileSnapshotTranslations(
            { 1: { language_id: 1, title: 42 } },
            [1],
            fresh,
            isDummy,
        );

        expect(merged).toEqual({ 1: { language_id: 1, title: 'bawaan' } });
    });
});

describe('resolveSnapshotLockVersion', () => {
    it('mempertahankan integer >= 0 termasuk 0', () => {
        expect(resolveSnapshotLockVersion(0)).toBe(0);
        expect(resolveSnapshotLockVersion(7)).toBe(7);
    });

    it('mengembalikan null untuk hilang atau tak valid', () => {
        for (const bad of [undefined, null, '1', -1, 1.5, Number.NaN, {}, []]) {
            expect(resolveSnapshotLockVersion(bad)).toBeNull();
        }
    });
});
