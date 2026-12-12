import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Bersihkan DOM tiap tes (globals vitest nonaktif, jadi manual).
afterEach(() => {
    cleanup();
});
