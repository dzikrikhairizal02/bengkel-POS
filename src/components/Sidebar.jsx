import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, Boxes, Settings, Wrench, X, LogOut, LockKeyhole, Coins, ClipboardCheck, PackagePlus, ArrowLeftRight } from 'lucide-react';
import { hasPlanFeature } from '../config/planFeatures';

const menu = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, testId: 'nav-dashboard' },
  { to: '/kasir', label: 'Kasir & Invoice', icon: ShoppingCart, testId: 'nav-kasir' },
  { to: '/inventori', label: 'Inventori & Stock Opname', icon: Boxes, testId: 'nav-inventori' },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings, testId: 'nav-pengaturan' },
  { to: '/laporan-komisi', label: 'Komisi Mekanik', icon: Coins, testId: 'nav-komisi' },
  { to: '/tutup-shift', label: 'Tutup Shift & Kas', icon: ClipboardCheck, testId: 'nav-tutup-shift', feature: 'shiftClosing' },
  { to: '/pembelian', label: 'Pembelian / Restok', icon: PackagePlus, testId: 'nav-pembelian', feature: 'supplierPO', ownerOnly: true },
  { to: '/transfer-stok', label: 'Transfer Stok Cabang', icon: ArrowLeftRight, testId: 'nav-transfer-stok', feature: 'multiBranch', ownerOnly: true },
  { to: '/keamanan', label: 'Keamanan Akun Saya', icon: LockKeyhole, testId: 'nav-keamanan' },
];

export default function Sidebar({ open, onClose, user, activePlan, onLogout, onLock }) {
  const visibleMenu = user?.role === 'kasir'
    ? menu.filter((item) => !['/inventori', '/pengaturan', '/laporan-komisi'].includes(item.to))
    : menu;
  const planMenu = visibleMenu.filter((item) => (
    (!item.ownerOnly || user?.role === 'owner')
    && (!item.feature || hasPlanFeature(activePlan, item.feature))
  ));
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
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-amber-500 flex items-center justify-center text-white">
              <Wrench size={18} />
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight">Bengkel POS</span>
              <span data-testid="active-plan-badge" className="mt-0.5 block w-fit rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                Paket {activePlan}
              </span>
            </div>
          </div>
          <button data-testid="sidebar-close-btn" onClick={onClose} className="lg:hidden text-slate-400">
            <X size={20} />
          </button>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {planMenu.map((item) => (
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
        <div className="border-t border-slate-200 px-4 py-4">
          <div className="mb-3 text-xs">
            <p className="font-semibold capitalize text-slate-700">{user?.name || user?.role}</p>
            <p className="mt-0.5 capitalize text-slate-400">{user?.role}</p>
          </div>
          <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-slate-500 hover:bg-slate-50 hover:text-rose-600">
            <LogOut size={16} /> Keluar
          </button>
          <button
            data-testid="sidebar-lock-btn"
            onClick={() => {
              onClose();
              onLock();
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-slate-500 hover:bg-slate-50 hover:text-amber-700"
          >
            <LockKeyhole size={16} /> Kunci Layar
          </button>
          <p className="mt-3 text-xs text-slate-400">Bengkel POS &copy; {new Date().getFullYear()}</p>
        </div>
      </aside>
    </>
  );
}
