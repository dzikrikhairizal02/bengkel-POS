import { useState } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';

export default function Layout({ children }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print lg:hidden flex items-center h-16 px-4 bg-white border-b border-slate-200">
          <button data-testid="sidebar-open-btn" onClick={() => setOpen(true)} className="text-slate-600">
            <Menu size={22} />
          </button>
          <span className="ml-3 font-semibold text-slate-900">Bengkel POS</span>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
