'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { api, User } from '../../lib/api';

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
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
    { href: '/customer/dashboard', label: 'Dashboard' },
    { href: '/customer/shipments', label: 'Shipments' },
    { href: '/customer/invoices', label: 'Invoices' },
    { href: '/customer/profile', label: 'Profile' },
  ];

  return (
    <div style={{ minHeight: '100vh' }}>
      <header style={{ background: 'white', borderBottom: '1px solid var(--border)', padding: '0 1rem' }}>
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '60px' }}>
          <div className="flex items-center gap-6">
            <Link href="/customer/dashboard" style={{ fontSize: '1.125rem', fontWeight: '600', color: 'var(--primary)', textDecoration: 'none' }}>
              Where&apos;s My Freight?
            </Link>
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
      <main style={{ padding: '2rem 0' }}>
        <div className="container">{children}</div>
      </main>
    </div>
  );
}