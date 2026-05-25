'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, User } from '../../../lib/api';

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
    setLoading(false);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  if (loading) {
    return <div className="text-center" style={{ padding: '3rem' }}>Loading...</div>;
  }

  return (
    <div>
      <div className="mb-6">
        <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Profile</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Manage your account settings</p>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      <div className="card mb-6">
        <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Account Information</h2>
        <div className="grid gap-4" style={{ fontSize: '0.875rem' }}>
          <div className="flex justify-between">
            <span style={{ color: 'var(--text-secondary)' }}>Name</span>
            <span style={{ fontWeight: '500' }}>{user?.first_name} {user?.last_name}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: 'var(--text-secondary)' }}>Email</span>
            <span style={{ fontWeight: '500' }}>{user?.email}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: 'var(--text-secondary)' }}>Company</span>
            <span style={{ fontWeight: '500' }}>{user?.company_name || '—'}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: 'var(--text-secondary)' }}>Role</span>
            <span style={{ fontWeight: '500', textTransform: 'capitalize' }}>{user?.role?.replace('_', ' ')}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Security</h2>
        <div className="flex gap-4">
          <button className="btn btn-outline">Change Password</button>
          <button onClick={handleLogout} className="btn btn-outline" style={{ color: 'var(--error)', borderColor: 'var(--error)' }}>
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}