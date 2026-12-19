import { describe, expect, it } from 'vitest';
import { compactQuery } from './query';

describe('compactQuery', () => {
  it('membuang string kosong', () => {
    expect(compactQuery({ status: 'PENDING', search: '' })).toEqual({ status: 'PENDING' });
  });

  it('mempertahankan angka termasuk 0 dan string berisi', () => {
    expect(compactQuery({ page: 0, role_id: '3', search: 'budi' })).toEqual({ page: 0, role_id: '3', search: 'budi' });
  });

  it('mengembalikan objek kosong bila semua kosong', () => {
    expect(compactQuery({ search: '', unit_id: '' })).toEqual({});
  });
});
