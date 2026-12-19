const STYLES: Record<string, string> = {
  FAKULTAS: 'bg-blue-100 text-blue-700',
  DEPARTEMEN: 'bg-green-100 text-green-700',
  HMD: 'bg-purple-100 text-purple-700',
  BEM: 'bg-orange-100 text-orange-700',
  SENAT: 'bg-amber-100 text-amber-700',
  UKM: 'bg-teal-100 text-teal-700',
};

export function CategoryBadge({ category }: { category: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[category] || 'bg-gray-100 text-gray-700'}`}>
      {category}
    </span>
  );
}
