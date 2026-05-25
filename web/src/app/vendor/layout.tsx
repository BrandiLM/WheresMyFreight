'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  tenant_id?: string;
}

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      const parsed = JSON.parse(userData);
      setUser(parsed);
      if (!['vendor_user', 'vendor_admin', 'super_admin'].includes(parsed.role)) {
        router.push('/login');
      }
    } else {
      router.push('/login');
    }
    setLoading(false);
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Loading...
      </div>
    );
  }

  const navItems = [
    { href: '/vendor/dashboard', label: 'Dashboard' },
    { href: '/vendor/shipments', label: 'Shipments' },
    { href: '/vendor/invoices', label: 'Invoices' },
    { href: '/vendor/customers', label: 'Customers' },
  ];

  return (
    <div style={{ minHeight: '100vh' }}>
      <header style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--border)', padding: '0 1rem' }}>
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '60px' }}>
          <div className="flex items-center gap-6">
            <Link href="/vendor/dashboard" style={{ fontSize: '1.125rem', fontWeight: '600', color: 'var(--primary)', textDecoration: 'none' }}>
              Where&apos;s My Freight?
            </Link>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', background: 'var(--background)', padding: '0.25rem 0.5rem', borderRadius: '4px' }}>
              Vendor Portal
            </span>
            <nav className="flex gap-4" style={{ fontSize: '0.875rem' }}>
              {navItems.map(item => (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    color: pathname === item.href ? 'var(--primary)' : 'var(--text-secondary)',
                    textDecoration: 'none',
                    fontWeight: pathname === item.href ? '500' : '400',
                    padding: '0.5rem 0',
                    borderBottom: pathname === item.href ? '2px solid var(--primary)' : 'none',
                  }}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              {user?.first_name} {user?.last_name}
            </span>
            <button onClick={handleLogout} className="btn btn-outline" style={{ padding: '0.375rem 0.75rem', fontSize: '0.75rem' }}>
              Logout
            </button>
          </div>
        </div>
      </header>
      <main style={{ padding: '2rem 0', background: 'var(--background)', minHeight: 'calc(100vh - 60px)' }}>
        <div className="container">{children}</div>
      </main>
    </div>
  );
}