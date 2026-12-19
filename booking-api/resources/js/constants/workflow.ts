export const categories = [
  { value: 'HMD', label: 'HMD' },
  { value: 'BEM', label: 'BEM' },
  { value: 'SENAT', label: 'Senat' },
  { value: 'UKM', label: 'UKM' },
] as const;

export const scopeTypes = [
  { value: 'SELF', label: 'Unit Sendiri', description: 'Approval dalam unit yang sama' },
  { value: 'PARENT', label: 'Unit Parent', description: 'Approval ke unit parent' },
  { value: 'FACULTY_LEADER', label: 'Pimpinan Fakultas', description: 'Approval ke pimpinan fakultas' },
  { value: 'SPECIFIC_CATEGORY', label: 'Kategori Spesifik', description: 'Approval ke kategori tertentu' },
] as const;
