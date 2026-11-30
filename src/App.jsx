import { HashRouter, Routes, Route } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Kasir from './pages/Kasir';
import Inventori from './pages/Inventori';
import Pengaturan from './pages/Pengaturan';
import { seedDatabase } from './db/db';

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    seedDatabase().then(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <div className="h-screen flex items-center justify-center text-slate-400 text-sm">
        Memuat data bengkel...
      </div>
    );
  }

  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/kasir" element={<Kasir />} />
          <Route path="/inventori" element={<Inventori />} />
          <Route path="/pengaturan" element={<Pengaturan />} />
        </Routes>
      </Layout>
    </HashRouter>
  );
}
