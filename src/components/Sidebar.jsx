import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, Boxes, Settings, Wrench, X } from 'lucide-react';

const menu = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, testId: 'nav-dashboard' },
  { to: '/kasir', label: 'Kasir & Invoice', icon: ShoppingCart, testId: 'nav-kasir' },
  { to: '/inventori', label: 'Inventori & Stock Opname', icon: Boxes, testId: 'nav-inventori' },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings, testId: 'nav-pengaturan' },
];

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && (
        <div
          data-testid="sidebar-overlay"
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        data-testid="sidebar"
        className={`no-print fixed lg:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-300 ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-amber-500 flex items-center justify-center text-white">
              <Wrench size={18} />
            </div>
            <span className="font-bold text-slate-900 tracking-tight">Bengkel POS</span>
          </div>
          <button data-testid="sidebar-close-btn" onClick={onClose} className="lg:hidden text-slate-400">
            <X size={20} />
          </button>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {menu.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              data-testid={item.testId}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-amber-50 text-amber-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="px-5 py-4 text-xs text-slate-400 border-t border-slate-200">
          Bengkel POS &copy; {new Date().getFullYear()}
        </div>
      </aside>
    </>
  );
}
