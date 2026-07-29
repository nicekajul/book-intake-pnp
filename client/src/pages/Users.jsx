import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useToast } from '../lib/ToastContext.jsx';
import { ROLES } from '../constants/bookOptions.js';

const emptyForm = { email: '', password: '', fullName: '', role: 'Editor' };

export default function Users() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get('/users')
      .then((res) => setUsers(res.users))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      await api.post('/users', form);
      toast.success('User created.');
      setForm(emptyForm);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (u) => {
    try {
      await api.patch(`/users/${u.Email}`, { isActive: !u.IsActive });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const changeRole = async (u, role) => {
    try {
      await api.patch(`/users/${u.Email}`, { role });
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const resetPassword = async (u) => {
    const password = window.prompt(`New password for ${u.Email} (min 8 characters):`);
    if (!password) return;
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters.');
      return;
    }
    try {
      await api.post(`/users/${u.Email}/reset-password`, { password });
      toast.success(`Password reset for ${u.Email}.`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <p className="eyebrow mb-1">Admin</p>
      <h1 className="page-title mb-6">Users</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form onSubmit={handleCreate} className="card p-5 space-y-3 lg:col-span-1 h-fit">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Add User</h2>
          {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
          <div>
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="label">Full Name</label>
            <input
              className="input"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="label">Temporary Password</label>
            <input
              className="input"
              type="password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              required
              minLength={8}
            />
          </div>
          <div>
            <label className="label">Role</label>
            <select className="input" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={creating}>
            {creating ? 'Creating…' : 'Create User'}
          </button>
        </form>

        <div className="card overflow-x-auto lg:col-span-2">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3">Password</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                    Loading…
                  </td>
                </tr>
              )}
              {!loading &&
                users.map((u) => (
                  <tr key={u.Email} className="hover:bg-gray-50">
                    <td className="px-4 py-3">{u.FullName}</td>
                    <td className="px-4 py-3 text-gray-500">{u.Email}</td>
                    <td className="px-4 py-3">
                      <select
                        className="input py-1"
                        value={u.Role}
                        onChange={(e) => changeRole(u, e.target.value)}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        className={u.IsActive ? 'btn-secondary' : 'btn-primary'}
                        onClick={() => toggleActive(u)}
                      >
                        {u.IsActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <button className="btn-secondary" onClick={() => resetPassword(u)}>
                        Reset Password
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
