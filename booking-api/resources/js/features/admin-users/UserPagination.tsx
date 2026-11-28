import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button/button';

interface Props {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  perPage: number;
  shown: number;
  onPage: (page: number) => void;
}

export function UserPagination({ currentPage, totalPages, totalItems, perPage, shown, onPage }: Props) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (page) => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1,
  );

  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-4 rounded-2xl border border-black/[0.06] bg-white px-4 py-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:flex-row">
      <div className="text-xs font-medium text-gray-600 sm:text-sm">
        Menampilkan <span className="font-bold text-blue-600">{shown > 0 ? (currentPage - 1) * perPage + 1 : 0}</span> -{' '}
        <span className="font-bold text-blue-600">{Math.min(currentPage * perPage, totalItems)}</span> dari{' '}
        <span className="font-bold text-blue-600">{totalItems}</span> entri
      </div>
      <div className="flex items-center gap-1 sm:gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(Math.max(currentPage - 1, 1))}
          disabled={currentPage === 1}
          className="h-8 border-gray-200 px-2 text-xs hover:bg-gray-50 sm:px-3 sm:text-sm"
        >
          <ChevronLeft className="mr-1 h-4 w-4 sm:mr-2" />
          Prev
        </Button>
        <div className="hidden items-center gap-1 md:flex">
          {pages.map((page, index) => (
            <div key={page} className="flex items-center gap-1">
              {index > 0 && pages[index - 1] !== page - 1 && <span className="px-1 text-gray-400">...</span>}
              <Button
                variant={currentPage === page ? 'default' : 'outline'}
                size="sm"
                onClick={() => onPage(page)}
                className={`h-8 w-8 text-xs font-medium ${currentPage === page ? 'bg-blue-600 hover:bg-blue-700' : 'border-gray-200 hover:bg-gray-50'}`}
              >
                {page}
              </Button>
            </div>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(Math.min(currentPage + 1, totalPages))}
          disabled={currentPage === totalPages}
          className="h-8 border-gray-200 px-2 text-xs hover:bg-gray-50 sm:px-3 sm:text-sm"
        >
          Next
          <ChevronRight className="ml-1 h-4 w-4 sm:ml-2" />
        </Button>
      </div>
    </div>
  );
}
