import { useState, useEffect } from 'react';
import headerLogo from '../assets/LIGHT MODE.png';
import headerLogoDark from '../assets/DARK MODE.png';
import DarkModeToggle from '../components/Admin/DarkModeToggle';
import API_BASE_URL from '../../config';

export default function SuperadminDashboard() {
  const [superAdminUser, setSuperAdminUser] = useState(null);
  const [isDark, setIsDark] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [adminsList, setAdminsList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [errorLogs, setErrorLogs] = useState([]);
  const [systemHealth, setSystemHealth] = useState({
    status: 'Checking...',
    database: 'Checking...',
    latencyMs: null,
    error: null
  });
  const [isSubdomainAllowed, setIsSubdomainAllowed] = useState(true);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [superAdminMsg, setSuperAdminMsg] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const isSuperadminSubdomain = () => {
    if (typeof window === 'undefined') return false;
    const host = (window.location.hostname || '').toLowerCase();
    const prefix = (import.meta.env?.VITE_SUPERADMIN_SUBDOMAIN || 'superadmin.').toLowerCase();
    return host.startsWith(prefix);
  };

  const fetchSuperadminData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [adminsRes, logsRes, errLogsRes, healthRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/superadmin/admins`),
        fetch(`${API_BASE_URL}/api/superadmin/audit-logs`),
        fetch(`${API_BASE_URL}/api/superadmin/error-logs`),
        fetch(`${API_BASE_URL}/api/superadmin/system-health`)
      ]);

      if (adminsRes.ok) setAdminsList(await adminsRes.json());
      if (logsRes.ok) setAuditLogs(await logsRes.json());
      if (errLogsRes.ok) setErrorLogs(await errLogsRes.json());

      if (healthRes.ok || healthRes.status === 503) {
        setSystemHealth(await healthRes.json());
      } else {
        setSystemHealth({
          status: 'Degraded',
          database: 'Error / Unreachable',
          error: `Health check returned HTTP ${healthRes.status}`,
          latencyMs: null
        });
      }
    } catch (error) {
      setSystemHealth({
        status: 'Degraded',
        database: 'Disconnected / Error',
        error: error.message || 'Database or backend unreachable',
        latencyMs: null
      });
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isSuperadminSubdomain()) {
      setIsSubdomainAllowed(false);
      setIsLoading(false);
      return;
    }

    setIsSubdomainAllowed(true);
    setSuperAdminUser({ email: window.location.hostname, role: 'superadmin' });
    fetchSuperadminData();

    const syncInterval = setInterval(() => {
      fetchSuperadminData(true);
    }, 5000);

    return () => clearInterval(syncInterval);
  }, []);

  const handleToggleDark = () => {
    setIsDark((prev) => {
      const next = !prev;
      const root = document.documentElement;
      if (next) {
        root.classList.add('dark-mode');
        root.setAttribute('data-theme', 'dark');
      } else {
        root.classList.remove('dark-mode');
        root.setAttribute('data-theme', 'light');
      }
      return next;
    });
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setSuperAdminMsg('');
    setCreatingAdmin(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/superadmin/admins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newAdminEmail,
          password: newAdminPassword,
          actor_id: superAdminUser?.id || null,
          actor_email: superAdminUser?.email || null
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setSuperAdminMsg(data.message || 'Failed to create admin.');
      } else {
        setSuperAdminMsg('Admin account created successfully.');
        setNewAdminEmail('');
        setNewAdminPassword('');
        fetchSuperadminData(true);
      }
    } catch (err) {
      setSuperAdminMsg('Network error creating admin.');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleToggleAdminStatus = async (adminId, nextStatus) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/superadmin/admins/${adminId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          account_status: nextStatus,
          actor_id: superAdminUser?.id || null,
          actor_email: superAdminUser?.email || null
        })
      });
      if (res.ok) {
        fetchSuperadminData(true);
      }
    } catch (err) {
      setSuperAdminMsg('Failed to update admin status.');
    }
  };

  const txtMain = isDark ? 'text-white' : 'text-[#0F172A]';
  const txtMuted = isDark ? 'text-slate-400' : 'text-slate-500';
  const cardBg = isDark ? 'bg-slate-950' : 'bg-white';
  const panelBg = isDark ? 'bg-slate-900/70' : 'bg-slate-50';
  const bdrMain = isDark ? 'border-slate-800' : 'border-slate-200';
  const rowHover = isDark ? 'hover:bg-slate-900/60' : 'hover:bg-slate-50/90';

  if (!isSubdomainAllowed) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-100 text-slate-900">
        <div className="max-w-md w-full bg-white border border-red-300 rounded-xl p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-red-600 mb-2">Subdomain Access Required</h1>
          <p className="text-xs text-slate-600">
            Superadmin is accessible on the superadmin subdomain only ({window.location.hostname}).
          </p>
        </div>
      </div>
    );
  }

  const activeAdminsCount = adminsList.filter((a) => a.account_status === 'Active').length;

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? 'bg-[#090D16] text-white' : 'bg-[#F8FAFC] text-[#0F172A]'}`}>
      {isLoading && (
        <div
          className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 backdrop-blur-[1px]"
          style={{ backgroundColor: isDark ? 'rgba(2, 6, 23, 0.75)' : 'rgba(15, 23, 42, 0.45)' }}
        >
          <div className={`border ${bdrMain} ${cardBg} px-8 py-8 rounded-xl flex flex-col items-center max-w-xs w-full shadow-lg`}>
            <div className="w-9 h-9 rounded-full border-2 border-t-[#2563EB] border-r-transparent border-b-[#0F172A] border-l-transparent animate-spin mb-3" />
            <h3 className={`text-sm font-bold ${txtMain}`}>Loading Superadmin Panel</h3>
            <p className={`text-xs mt-1 ${txtMuted}`}>Syncing admin roster & telemetry...</p>
          </div>
        </div>
      )}

      {/* Top Console Header (No Logout or Standard Admin Badge) */}
      <header className={`w-full ${cardBg} border-b ${bdrMain} fixed top-0 left-0 z-50`}>
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={isDark ? headerLogoDark : headerLogo}
              alt="AbleWork Logo"
              className="h-9 w-auto object-contain"
            />
            <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold tracking-wide uppercase bg-blue-500/10 text-blue-500 border border-blue-500/20">
              Superadmin Console
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className={`hidden md:inline-block text-xs font-mono ${txtMuted}`}>
              {superAdminUser?.email}
            </span>
            <DarkModeToggle isDark={isDark} onToggle={handleToggleDark} />
          </div>
        </div>
      </header>

      <main className="flex-1 pt-24 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto flex flex-col gap-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${txtMain}`}>Superadmin Control Panel</h1>
            <p className={`text-xs sm:text-sm mt-0.5 ${txtMuted}`}>
              Create and manage admin accounts, monitor database health, and inspect system logs. Auto-syncs every 5 seconds.
            </p>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className={`${cardBg} border ${bdrMain} rounded-xl p-4`}>
            <p className={`text-[11px] font-semibold uppercase tracking-wider ${txtMuted}`}>Total Admins</p>
            <p className={`text-2xl font-bold mt-1 ${txtMain}`}>{adminsList.length}</p>
            <p className="text-xs text-emerald-500 font-medium mt-1">{activeAdminsCount} active</p>
          </div>

          <div className={`${cardBg} border ${bdrMain} rounded-xl p-4`}>
            <p className={`text-[11px] font-semibold uppercase tracking-wider ${txtMuted}`}>Database Health</p>
            <p className={`text-lg font-bold mt-1 ${systemHealth.status === 'Healthy' ? 'text-emerald-500' : 'text-red-500'}`}>
              {systemHealth.status}
            </p>
            <p className={`text-xs mt-1 ${txtMuted}`}>
              {systemHealth.database}
              {systemHealth.latencyMs !== null && systemHealth.latencyMs !== undefined ? ` (${systemHealth.latencyMs}ms)` : ''}
            </p>
          </div>

          <div className={`${cardBg} border ${bdrMain} rounded-xl p-4`}>
            <p className={`text-[11px] font-semibold uppercase tracking-wider ${txtMuted}`}>System Error Logs</p>
            <p className={`text-2xl font-bold mt-1 ${errorLogs.length > 0 ? 'text-red-500' : txtMain}`}>
              {errorLogs.length}
            </p>
            <p className={`text-xs mt-1 ${txtMuted}`}>Captured runtime & DB issues</p>
          </div>

          <div className={`${cardBg} border ${bdrMain} rounded-xl p-4`}>
            <p className={`text-[11px] font-semibold uppercase tracking-wider ${txtMuted}`}>Audit Events</p>
            <p className={`text-2xl font-bold mt-1 ${txtMain}`}>{auditLogs.length}</p>
            <p className={`text-xs mt-1 ${txtMuted}`}>Recorded admin actions</p>
          </div>
        </div>

        {/* Create Admin Account */}
        <section className={`${cardBg} border ${bdrMain} rounded-xl p-5`}>
          <div className="mb-4">
            <h2 className={`text-base font-bold ${txtMain}`}>Create Admin Account</h2>
            <p className={`text-xs mt-0.5 ${txtMuted}`}>Provision a new administrator account for operational access.</p>
          </div>

          <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="email"
              required
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="Admin email address"
              className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/40 ${
                isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            />
            <input
              type="password"
              required
              value={newAdminPassword}
              onChange={(e) => setNewAdminPassword(e.target.value)}
              placeholder="Strong password"
              className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500/40 ${
                isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            />
            <button
              type="submit"
              disabled={creatingAdmin}
              className="px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-xs whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50"
            >
              {creatingAdmin ? 'Creating Admin...' : '+ Create Admin'}
            </button>
          </form>

          {superAdminMsg && (
            <p className={`mt-3 text-xs font-semibold ${txtMain}`}>{superAdminMsg}</p>
          )}
        </section>

        {/* Admin Accounts Data Table */}
        <section className={`${cardBg} border ${bdrMain} rounded-xl overflow-hidden`}>
          <div className={`px-5 py-4 border-b ${bdrMain} flex items-center justify-between`}>
            <div>
              <h2 className={`text-base font-bold ${txtMain}`}>Admin Accounts</h2>
              <p className={`text-xs ${txtMuted}`}>Enable or disable administrator access</p>
            </div>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-md ${panelBg} ${txtMuted}`}>
              {adminsList.length} total
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b ${bdrMain} ${panelBg} text-[11px] font-semibold uppercase tracking-wider ${txtMuted}`}>
                  <th className="py-3 px-5">Admin ID</th>
                  <th className="py-3 px-5">Email</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Created</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${bdrMain} text-xs`}>
                {adminsList.map((adm) => {
                  const isDisabled = adm.account_status === 'Disabled';
                  return (
                    <tr key={adm.id} className={rowHover}>
                      <td className={`py-3.5 px-5 font-mono ${txtMuted}`}>#{adm.id}</td>
                      <td className={`py-3.5 px-5 font-semibold ${txtMain}`}>{adm.email}</td>
                      <td className="py-3.5 px-5">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                            isDisabled
                              ? 'bg-red-600 text-white'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {adm.account_status}
                        </span>
                      </td>
                      <td className={`py-3.5 px-5 ${txtMuted}`}>
                        {adm.created_at ? new Date(adm.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {isDisabled ? (
                          <button
                            type="button"
                            onClick={() => handleToggleAdminStatus(adm.id, 'Active')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs whitespace-nowrap cursor-pointer transition-colors"
                          >
                            Enable Admin
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleAdminStatus(adm.id, 'Disabled')}
                            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs whitespace-nowrap cursor-pointer transition-colors"
                          >
                            Disable Admin
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {adminsList.length === 0 && (
                  <tr>
                    <td colSpan={5} className={`py-8 px-5 text-center text-xs ${txtMuted}`}>
                      No admin accounts found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* System & Database Error Logs Table */}
        <section
          className={`rounded-xl overflow-hidden border ${
            systemHealth.status === 'Healthy'
              ? `${cardBg} ${bdrMain}`
              : isDark
                ? 'bg-slate-950 border-red-500'
                : 'bg-white border-red-600'
          }`}
        >
          <div
            className={`px-5 py-4 border-b flex flex-wrap items-center justify-between gap-2 ${
              systemHealth.status === 'Healthy'
                ? bdrMain
                : isDark
                  ? 'border-red-500/40 bg-red-950/30'
                  : 'border-red-200 bg-red-50'
            }`}
          >
            <div>
              <h2 className={`text-base font-bold ${txtMain}`}>System & Database Error Logs</h2>
              <p className={`text-xs ${txtMuted}`}>
                DB:{' '}
                <span
                  className={
                    systemHealth.status === 'Healthy'
                      ? 'text-emerald-600 font-bold'
                      : 'text-red-600 font-bold'
                  }
                >
                  {systemHealth.database}
                </span>
                {systemHealth.latencyMs !== null && systemHealth.latencyMs !== undefined
                  ? ` • Latency: ${systemHealth.latencyMs}ms`
                  : ''}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                systemHealth.status === 'Healthy'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-red-600 text-white'
              }`}
            >
              {systemHealth.status}
            </span>
          </div>

          {Boolean(systemHealth.error) && (
            <div
              className={`mx-5 mt-4 px-4 py-3 rounded-lg border text-xs font-semibold ${
                isDark
                  ? 'bg-red-950/60 border-red-500/50 text-red-200'
                  : 'bg-red-50 border-red-300 text-red-900'
              }`}
            >
              Active Issue: {systemHealth.error}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className={`border-b text-[11px] font-bold uppercase tracking-wider ${
                    isDark
                      ? 'bg-slate-900 border-slate-800 text-slate-300'
                      : 'bg-slate-100 border-slate-200 text-slate-700'
                  }`}
                >
                  <th className="py-3 px-5">Severity</th>
                  <th className="py-3 px-5">Source</th>
                  <th className="py-3 px-5">Message</th>
                  <th className="py-3 px-5">Timestamp</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${bdrMain} text-xs`}>
                {errorLogs.map((errLog) => (
                  <tr key={errLog.id} className={rowHover}>
                    <td className="py-3 px-5 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-red-600 text-white font-bold text-[11px]">
                        {errLog.level}
                      </span>
                    </td>
                    <td className={`py-3 px-5 font-mono font-semibold ${txtMain}`}>{errLog.source}</td>
                    <td className={`py-3 px-5 ${txtMain}`}>
                      <p className="font-semibold">{errLog.message}</p>
                      {errLog.details && (
                        <p className={`text-[11px] font-mono mt-0.5 break-all ${txtMuted}`}>{errLog.details}</p>
                      )}
                    </td>
                    <td className={`py-3 px-5 whitespace-nowrap ${txtMuted}`}>
                      {new Date(errLog.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
                {errorLogs.length === 0 && (
                  <tr>
                    <td colSpan={4} className={`py-8 px-5 text-center text-xs font-medium ${txtMuted}`}>
                      No system or database errors recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>


### Why This Fixes the Visuals
* **Active Issue banner**: Uses a soft light-red tint (`bg-red-50 border-red-300 text-red-900`) instead of a solid dark-red bar, so any error message inside is dark and easy to read[cite: 20, 21].
* **Header & badges**: Gives the table header and severity pills explicit light/dark background and text pairs so nothing gets washed out or hidden[cite: 20, 21].

        {/* System Audit Logs Table */}
        <section className={`${cardBg} border ${bdrMain} rounded-xl overflow-hidden`}>
          <div className={`px-5 py-4 border-b ${bdrMain} flex items-center justify-between`}>
            <div>
              <h2 className={`text-base font-bold ${txtMain}`}>Audit Logs</h2>
              <p className={`text-xs ${txtMuted}`}>Chronological record of admin provisioning and status changes</p>
            </div>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-md ${panelBg} ${txtMuted}`}>
              {auditLogs.length} entries
            </span>
          </div>

          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b ${bdrMain} ${panelBg} text-[11px] font-semibold uppercase tracking-wider ${txtMuted}`}>
                  <th className="py-3 px-5">Action</th>
                  <th className="py-3 px-5">Actor</th>
                  <th className="py-3 px-5">Target ID</th>
                  <th className="py-3 px-5">Timestamp</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${bdrMain} text-xs`}>
                {auditLogs.map((log) => (
                  <tr key={log.id} className={rowHover}>
                    <td className={`py-3 px-5 font-semibold ${txtMain}`}>{log.action}</td>
                    <td className={`py-3 px-5 ${txtMuted}`}>
                      {log.actor_email || (log.actor_id ? `User #${log.actor_id}` : 'Superadmin Subdomain')}
                      {log.actor_role ? ` (${log.actor_role})` : ''}
                    </td>
                    <td className={`py-3 px-5 font-mono ${txtMuted}`}>{log.target_user_id ?? '—'}</td>
                    <td className={`py-3 px-5 whitespace-nowrap ${txtMuted}`}>
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={4} className={`py-8 px-5 text-center text-xs ${txtMuted}`}>
                      No audit log entries recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
