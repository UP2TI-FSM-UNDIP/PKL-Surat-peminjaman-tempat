import { PropsWithChildren } from 'react';

export default function GuestLayout({ children }: PropsWithChildren) {
  return <div className="min-h-screen bg-white font-sans text-gray-900">{children}</div>;
}
