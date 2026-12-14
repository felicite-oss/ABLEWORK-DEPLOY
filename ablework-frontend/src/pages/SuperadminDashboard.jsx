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

  // --- REDESIGNED UI TOKENS ---
  const pageText = isDark ? 'text-white' : 'text-[#03045E]';
  const muted = isDark ? 'text-white/70' : 'text-[#03045E]/70';
  const cardBg = isDark ? 'bg-black border-white' : 'bg-white border-[#03045E]/15';
  const panelBg = isDark ? 'bg-[#1A1A1A] border-white/20' : 'bg-[#f4f4f4] border-[#03045E]/10';
  const divider = isDark ? 'border-white/20' : 'border-[#03045E]/10';
  
  const inputCls = isDark
    ? 'w-full p-3 border-2 border-white rounded-xl bg-black text-white font-semibold placeholder-white/40 focus:outline-none focus:border-[#2C7FFF] transition-all text-sm'
    : 'w-full p-3 border-2 border-[#03045E]/20 rounded-xl bg-white text-[#03045E] font-semibold placeholder-[#03045E]/40 focus:outline-none focus:border-[#2C7FFF] transition-all text-sm';

  if (!isSubdomainAllowed) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${isDark ? 'bg-black' : 'bg-[#f4f4f4]'}`}>
        <div className={`max-w-md w-full border-2 rounded-3xl p-8 text-center shadow-xl ${isDark ? 'bg-black border-red-500' : 'bg-white border-red-500'}`}>
          <div className="w-16 h-16 mx-auto bg-red-500/10 rounded-full flex items-center justify-center mb-6 text-red-500">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
          </div>
          <h1 className={`text-2xl font-black mb-2 ${pageText}`}>Access Denied</h1>
          <p className={`text-sm font-semibold ${muted}`}>
            Superadmin is strictly accessible on the superadmin subdomain only ({window.location.hostname}).
          </p>
        </div>
      </div>
    );
  }

  const activeAdminsCount = adminsList.filter((a) => a.account_status === 'Active').length;

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ${isDark ? 'bg-black text-white' : 'bg-[#f4f4f4] text-[#03045E]'}`}>
      
      {/* LOADING OVERLAY */}
      {isLoading && (
        <div className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 backdrop-blur-sm" style={{ backgroundColor: isDark ? 'rgba(0,0,0,0.85)' : 'rgba(244,244,244,0.85)' }}>
          <div className={`border-2 ${cardBg} px-10 py-8 rounded-3xl flex flex-col items-center max-w-sm w-full shadow-2xl`}>
            <div className="w-12 h-12 rounded-full border-4 border-[#2C7FFF]/30 border-t-[#2C7FFF] animate-spin mb-4" />
            <h3 className={`text-lg font-black ${pageText}`}>Syncing Console...</h3>
            <p className={`text-xs font-semibold mt-1 ${muted}`}>Fetching admin roster & telemetry</p>
          </div>
        </div>
      )}

      {/* TOP HEADER */}
      <header className={`w-full fixed top-0 left-0 z-50 border-b-2 transition-colors duration-300 ${isDark ? 'bg-black border-white/20' : 'bg-white border-[#03045E]/15'} shadow-sm`}>
        <div className="w-full h-14 sm:h-16 pl-3 pr-3 sm:pl-4 sm:pr-4 md:pr-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img src={isDark ? headerLogoDark : headerLogo} alt="AbleWork Logo" className="h-9 sm:h-10 w-auto object-contain" />
            <span 
              className="hidden sm:inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase border-2"
              style={{
                backgroundColor: isDark ? 'rgba(44, 127, 255, 0.2)' : 'rgba(44, 127, 255, 0.1)',
                color: '#2C7FFF',
                borderColor: isDark ? '#2C7FFF' : 'rgba(44, 127, 255, 0.3)'
              }}
            >
              Superadmin Console
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className={`hidden md:inline-block text-xs font-bold ${muted}`}>
              {superAdminUser?.email}
            </span>
            <DarkModeToggle isDark={isDark} onToggle={handleToggleDark} />
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1 px-3 sm:px-6 md:px-10 pt-24 pb-12 w-full flex flex-col min-w-0 box-border">
        <div className="w-full flex-1 min-w-0 overflow-x-hidden flex flex-col gap-6 sm:gap-8">
          
          {/* Page Header */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className={`text-2xl sm:text-3xl font-black tracking-tight ${pageText}`}>Superadmin Control Panel</h1>
              <p className={`text-xs sm:text-sm font-semibold mt-1 ${muted}`}>
                Create admin accounts, monitor database health, and inspect system logs. Auto-syncs every 5 seconds.
              </p>
            </div>
          </div>

          {/* Summary KPI Strip - Redesigned to match EmployerOverview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            
            {/* Total Admins */}
            <div className={`text-left relative overflow-hidden p-2 sm:p-6 rounded-xl sm:rounded-2xl border shadow-sm flex flex-col lg:flex-row items-center justify-between group transition-all duration-300 ${isDark ? 'bg-black border-white/20' : 'bg-[#2C7FFF]/10 border-[#03045E]/10'}`}>
              <div className="absolute top-0 right-0 w-16 sm:w-32 h-16 sm:h-32 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform bg-[#2C7FFF]/10"></div>
              <div className="flex flex-col lg:flex-row items-center gap-1.5 sm:gap-4 relative z-10 w-full">
                <div className="w-7 h-7 sm:w-16 sm:h-16 rounded-md sm:rounded-lg flex items-center justify-center shadow-sm group-hover:rotate-6 transition-transform shrink-0 bg-[#2C7FFF] text-white">
                  <svg className="w-3.5 h-3.5 sm:w-8 sm:h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                </div>
                <div className="text-center lg:text-left flex-1 min-w-0">
                  <div className="flex items-center justify-center lg:justify-start gap-1 sm:gap-1.5 mb-0.5 sm:mb-1">
                    <span className="w-1 h-1 sm:w-2 sm:h-2 rounded-full bg-[#2C7FFF]"></span>
                    <p className={`text-[7px] sm:text-xs font-bold tracking-wider ${isDark ? 'text-gray-300' : 'text-[#03045E]'} uppercase leading-tight truncate`}>Total Admins</p>
                  </div>
                  <div className="flex items-center justify-center lg:justify-start gap-2">
                    <p className={`text-base sm:text-4xl font-black ${isDark ? 'text-white' : 'text-[#03045E]'} tracking-tight`}>{adminsList.length}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${isDark ? 'bg-emerald-900/40 text-emerald-300 border-emerald-700' : 'bg-emerald-100 text-emerald-800 border-emerald-300'}`}>
                      {activeAdminsCount} Active
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Database Health */}
            <div className={`text-left relative overflow-hidden p-2 sm:p-6 rounded-xl sm:rounded-2xl border shadow-sm flex flex-col lg:flex-row items-center justify-between group transition-all duration-300 ${isDark ? 'bg-black border-white/20' : 'bg-[#10B981]/10 border-[#03045E]/10'}`}>
              <div className="absolute top-0 right-0 w-16 sm:w-32 h-16 sm:h-32 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform bg-[#10B981]/10"></div>
              <div className="flex flex-col lg:flex-row items-center gap-1.5 sm:gap-4 relative z-10 w-full">
                <div className="w-7 h-7 sm:w-16 sm:h-16 rounded-md sm:rounded-lg flex items-center justify-center shadow-sm group-hover:rotate-6 transition-transform shrink-0 bg-[#10B981] text-white">
                  <svg className="w-3.5 h-3.5 sm:w-8 sm:h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4zm0 5c0 2.21 3.582 4 8 4s8-1.79 8-4" />
                  </svg>
                </div>
                <div className="text-center lg:text-left flex-1 min-w-0">
                  <div className="flex items-center justify-center lg:justify-start gap-1 sm:gap-1.5 mb-0.5 sm:mb-1">
                    <span className="w-1 h-1 sm:w-2 sm:h-2 rounded-full bg-[#10B981]"></span>
                    <p className={`text-[7px] sm:text-xs font-bold tracking-wider ${isDark ? 'text-gray-300' : 'text-[#03045E]'} uppercase leading-tight truncate`}>Database Health</p>
                  </div>
                  <p className={`text-base sm:text-3xl font-black ${systemHealth.status === 'Healthy' ? 'text-[#10B981]' : 'text-[#EF4444]'} tracking-tight`}>{systemHealth.status}</p>
                  <p className={`text-[10px] font-bold mt-1 truncate ${isDark ? 'text-gray-400' : 'text-[#03045E]/70'}`}>
                    {systemHealth.database}
                    {systemHealth.latencyMs !== null && systemHealth.latencyMs !== undefined ? ` (${systemHealth.latencyMs}ms)` : ''}
                  </p>
                </div>
              </div>
            </div>

            {/* System Errors */}
            <div className={`text-left relative overflow-hidden p-2 sm:p-6 rounded-xl sm:rounded-2xl border shadow-sm flex flex-col lg:flex-row items-center justify-between group transition-all duration-300 ${isDark ? 'bg-black border-white/20' : 'bg-[#EF4444]/10 border-[#03045E]/10'}`}>
              <div className="absolute top-0 right-0 w-16 sm:w-32 h-16 sm:h-32 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform bg-[#EF4444]/10"></div>
              <div className="flex flex-col lg:flex-row items-center gap-1.5 sm:gap-4 relative z-10 w-full">
                <div className="w-7 h-7 sm:w-16 sm:h-16 rounded-md sm:rounded-lg flex items-center justify-center shadow-sm group-hover:rotate-6 transition-transform shrink-0 bg-[#EF4444] text-white">
                  <svg className="w-3.5 h-3.5 sm:w-8 sm:h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div className="text-center lg:text-left flex-1 min-w-0">
                  <div className="flex items-center justify-center lg:justify-start gap-1 sm:gap-1.5 mb-0.5 sm:mb-1">
                    <span className="w-1 h-1 sm:w-2 sm:h-2 rounded-full bg-[#EF4444]"></span>
                    <p className={`text-[7px] sm:text-xs font-bold tracking-wider ${isDark ? 'text-gray-300' : 'text-[#03045E]'} uppercase leading-tight truncate`}>System Errors</p>
                  </div>
                  <p className={`text-base sm:text-4xl font-black ${errorLogs.length > 0 ? 'text-[#EF4444]' : (isDark ? 'text-white' : 'text-[#03045E]')} tracking-tight`}>{errorLogs.length}</p>
                  <p className={`text-[10px] font-bold mt-1 ${isDark ? 'text-gray-400' : 'text-[#03045E]/70'}`}>Captured runtime & DB issues</p>
                </div>
              </div>
            </div>

            {/* Audit Events */}
            <div className={`text-left relative overflow-hidden p-2 sm:p-6 rounded-xl sm:rounded-2xl border shadow-sm flex flex-col lg:flex-row items-center justify-between group transition-all duration-300 ${isDark ? 'bg-black border-white/20' : 'bg-[#F59E0B]/10 border-[#03045E]/10'}`}>
              <div className="absolute top-0 right-0 w-16 sm:w-32 h-16 sm:h-32 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform bg-[#F59E0B]/10"></div>
              <div className="flex flex-col lg:flex-row items-center gap-1.5 sm:gap-4 relative z-10 w-full">
                <div className="w-7 h-7 sm:w-16 sm:h-16 rounded-md sm:rounded-lg flex items-center justify-center shadow-sm group-hover:rotate-6 transition-transform shrink-0 bg-[#F59E0B] text-white">
                  <svg className="w-3.5 h-3.5 sm:w-8 sm:h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                  </svg>
                </div>
                <div className="text-center lg:text-left flex-1 min-w-0">
                  <div className="flex items-center justify-center lg:justify-start gap-1 sm:gap-1.5 mb-0.5 sm:mb-1">
                    <span className="w-1 h-1 sm:w-2 sm:h-2 rounded-full bg-[#F59E0B]"></span>
                    <p className={`text-[7px] sm:text-xs font-bold tracking-wider ${isDark ? 'text-gray-300' : 'text-[#03045E]'} uppercase leading-tight truncate`}>Audit Events</p>
                  </div>
                  <p className={`text-base sm:text-4xl font-black ${isDark ? 'text-white' : 'text-[#03045E]'} tracking-tight`}>{auditLogs.length}</p>
                  <p className={`text-[10px] font-bold mt-1 ${isDark ? 'text-gray-400' : 'text-[#03045E]/70'}`}>Recorded admin actions</p>
                </div>
              </div>
            </div>

          </div>

          {/* Create Admin Account */}
          <section className={`${cardBg} border-2 rounded-2xl p-6 sm:p-8 shadow-sm`}>
            <div className="mb-6">
              <h2 className={`text-lg sm:text-xl font-black ${pageText}`}>Create Admin Account</h2>
              <p className={`text-xs font-semibold mt-1 ${muted}`}>Provision a new administrator account for operational access.</p>
            </div>

            <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="Admin email address"
                className={inputCls}
              />
              <input
                type="password"
                required
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                placeholder="Strong password"
                className={inputCls}
              />
              <button
                type="submit"
                disabled={creatingAdmin}
                className={`px-6 py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all shadow-md disabled:opacity-50 cursor-pointer ${
                  isDark 
                    ? 'bg-white text-black hover:bg-[#2C7FFF] hover:text-white border-2 border-white hover:border-[#2C7FFF]' 
                    : 'bg-[#2C7FFF] text-white hover:bg-[#1a5ce6] border-2 border-[#2C7FFF] hover:border-[#1a5ce6]'
                }`}
              >
                {creatingAdmin ? 'Creating Admin...' : '+ Create Admin'}
              </button>
            </form>

            {superAdminMsg && (
              <div 
                className="mt-4 p-3 rounded-xl border-2 text-xs font-bold text-center"
                style={{
                  backgroundColor: superAdminMsg.includes('success')
                    ? (isDark ? '#064e3b' : '#d1fae5')
                    : (isDark ? '#7f1d1d' : '#fee2e2'),
                  color: superAdminMsg.includes('success')
                    ? (isDark ? '#6ee7b7' : '#065f46')
                    : (isDark ? '#fca5a5' : '#991b1b'),
                  borderColor: superAdminMsg.includes('success')
                    ? (isDark ? '#047857' : '#10b981')
                    : (isDark ? '#b91c1c' : '#f87171'),
                }}
              >
                {superAdminMsg}
              </div>
            )}
          </section>

          {/* Admin Accounts Data Table */}
          <section className={`${cardBg} border-2 rounded-2xl overflow-hidden shadow-sm`}>
            <div className={`px-6 py-5 border-b-2 ${divider} flex flex-col sm:flex-row sm:items-center justify-between gap-2`}>
              <div>
                <h2 className={`text-lg font-black ${pageText}`}>Admin Accounts</h2>
                <p className={`text-xs font-semibold ${muted}`}>Enable or disable administrator access</p>
              </div>
              <span className={`text-xs font-black px-3 py-1 rounded-lg border-2 ${panelBg} ${pageText}`}>
                {adminsList.length} Total
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className={`border-b-2 ${divider} ${panelBg} text-[11px] font-black uppercase tracking-wider ${pageText}`}>
                    <th className="py-4 px-6">Admin ID</th>
                    <th className="py-4 px-6">Email</th>
                    <th className="py-4 px-6">Status</th>
                    <th className="py-4 px-6">Created</th>
                    <th className="py-4 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className={`divide-y-2 ${divider} text-sm`}>
                  {adminsList.map((adm) => {
                    const isDisabled = adm.account_status === 'Disabled';
                    return (
                      <tr key={adm.id} className={`transition-colors ${isDark ? 'hover:bg-white/5' : 'hover:bg-[#f4f4f4]'}`}>
                        <td className={`py-4 px-6 font-mono font-bold ${muted}`}>#{adm.id}</td>
                        <td className={`py-4 px-6 font-bold ${pageText}`}>{adm.email}</td>
                        <td className="py-4 px-6">
                          <span
                            className="inline-flex items-center px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border-2"
                            style={{
                              backgroundColor: isDisabled 
                                ? (isDark ? '#7f1d1d' : '#fee2e2') 
                                : (isDark ? '#064e3b' : '#d1fae5'),
                              color: isDisabled 
                                ? (isDark ? '#fca5a5' : '#991b1b') 
                                : (isDark ? '#6ee7b7' : '#065f46'),
                              borderColor: isDisabled 
                                ? (isDark ? '#b91c1c' : '#f87171') 
                                : (isDark ? '#047857' : '#10b981'),
                            }}
                          >
                            {adm.account_status}
                          </span>
                        </td>
                        <td className={`py-4 px-6 font-semibold ${muted}`}>
                          {adm.created_at ? new Date(adm.created_at).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-4 px-6 text-right whitespace-nowrap">
                          {isDisabled ? (
                            <button
                              type="button"
                              onClick={() => handleToggleAdminStatus(adm.id, 'Active')}
                              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-black text-[10px] uppercase tracking-wider transition-colors shadow-sm cursor-pointer"
                            >
                              Enable
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleAdminStatus(adm.id, 'Disabled')}
                              className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-black text-[10px] uppercase tracking-wider transition-colors shadow-sm cursor-pointer"
                            >
                              Disable
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {adminsList.length === 0 && (
                    <tr>
                      <td colSpan={5} className={`py-10 px-6 text-center text-sm font-bold ${muted}`}>
                        No admin accounts found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* System & Database Error Logs Table */}
          <section className={`${cardBg} border-2 rounded-2xl overflow-hidden shadow-sm`}>
            <div className={`px-6 py-5 border-b-2 ${divider} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
              <div>
                <h2 className={`text-lg font-black ${pageText}`}>System & Database Error Logs</h2>
                <p className={`text-xs font-semibold mt-1 ${muted}`}>
                  DB: <span className={`font-bold ${pageText}`}>{systemHealth.database}</span>
                  {systemHealth.latencyMs !== null && systemHealth.latencyMs !== undefined ? ` • Latency: ${systemHealth.latencyMs}ms` : ''}
                </p>
              </div>
              <span 
                className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border-2 whitespace-nowrap"
                style={{
                  backgroundColor: systemHealth.status === 'Healthy'
                    ? (isDark ? '#064e3b' : '#d1fae5')
                    : (isDark ? '#7f1d1d' : '#fee2e2'),
                  color: systemHealth.status === 'Healthy'
                    ? (isDark ? '#6ee7b7' : '#065f46')
                    : (isDark ? '#fca5a5' : '#991b1b'),
                  borderColor: systemHealth.status === 'Healthy'
                    ? (isDark ? '#047857' : '#10b981')
                    : (isDark ? '#b91c1c' : '#f87171'),
                }}
              >
                {systemHealth.status}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className={`border-b-2 ${divider} ${panelBg} text-[11px] font-black uppercase tracking-wider ${pageText}`}>
                    <th className="py-4 px-6">Severity</th>
                    <th className="py-4 px-6">Source</th>
                    <th className="py-4 px-6">Message</th>
                    <th className="py-4 px-6">Timestamp</th>
                  </tr>
                </thead>
                <tbody className={`divide-y-2 ${divider} text-sm`}>
                  {(() => {
                    const combinedRows = [...errorLogs];
                    if (systemHealth.error) {
                      const alreadyListed = combinedRows.some((row) => row.message === systemHealth.error);
                      if (!alreadyListed) {
                        combinedRows.unshift({
                          id: 'live-health-error',
                          level: 'CRITICAL',
                          source: 'database',
                          message: systemHealth.error,
                          details: systemHealth.database || null,
                          created_at: new Date().toISOString()
                        });
                      }
                    }

                    if (combinedRows.length === 0) {
                      return (
                        <tr>
                          <td colSpan={4} className={`py-10 px-6 text-center text-sm font-bold ${muted}`}>
                            No system or database errors recorded.
                          </td>
                        </tr>
                      );
                    }

                    return combinedRows.map((errLog) => (
                      <tr key={errLog.id} className={`transition-colors ${isDark ? 'hover:bg-white/5' : 'hover:bg-[#f4f4f4]'}`}>
                        <td className="py-4 px-6 whitespace-nowrap">
                          <span 
                            className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border-2"
                            style={{
                              backgroundColor: errLog.level === 'CRITICAL'
                                ? (isDark ? '#7f1d1d' : '#fee2e2')
                                : (isDark ? '#78350f' : '#fef3c7'),
                              color: errLog.level === 'CRITICAL'
                                ? (isDark ? '#fca5a5' : '#991b1b')
                                : (isDark ? '#fcd34d' : '#92400e'),
                              borderColor: errLog.level === 'CRITICAL'
                                ? (isDark ? '#b91c1c' : '#f87171')
                                : (isDark ? '#b45309' : '#fbbf24'),
                            }}
                          >
                            {errLog.level}
                          </span>
                        </td>
                        <td className={`py-4 px-6 font-mono font-bold text-xs ${pageText}`}>{errLog.source}</td>
                        <td className={`py-4 px-6`}>
                          <p className={`font-bold text-sm ${pageText}`}>{errLog.message}</p>
                          {errLog.details && (
                            <p className={`text-[11px] font-mono font-semibold mt-1.5 p-2 rounded bg-black/5 dark:bg-white/5 break-all ${muted}`}>
                              {errLog.details}
                            </p>
                          )}
                        </td>
                        <td className={`py-4 px-6 whitespace-nowrap text-xs font-semibold ${muted}`}>
                          {errLog.created_at ? new Date(errLog.created_at).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>
          </section>

          {/* System Audit Logs Table */}
          <section className={`${cardBg} border-2 rounded-2xl overflow-hidden shadow-sm`}>
            <div className={`px-6 py-5 border-b-2 ${divider} flex flex-col sm:flex-row sm:items-center justify-between gap-2`}>
              <div>
                <h2 className={`text-lg font-black ${pageText}`}>Audit Logs</h2>
                <p className={`text-xs font-semibold mt-1 ${muted}`}>Chronological record of admin provisioning and status changes</p>
              </div>
              <span className={`text-xs font-black px-3 py-1 rounded-lg border-2 ${panelBg} ${pageText}`}>
                {auditLogs.length} Entries
              </span>
            </div>

            <div className="overflow-x-auto max-h-[400px]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className={`border-b-2 ${divider} ${panelBg} text-[11px] font-black uppercase tracking-wider ${pageText}`}>
                    <th className="py-4 px-6">Action</th>
                    <th className="py-4 px-6">Actor</th>
                    <th className="py-4 px-6">Target ID</th>
                    <th className="py-4 px-6">Timestamp</th>
                  </tr>
                </thead>
                <tbody className={`divide-y-2 ${divider} text-sm`}>
                  {auditLogs.map((log) => (
                    <tr key={log.id} className={`transition-colors ${isDark ? 'hover:bg-white/5' : 'hover:bg-[#f4f4f4]'}`}>
                      <td className={`py-4 px-6 font-bold ${pageText}`}>{log.action}</td>
                      <td className={`py-4 px-6 font-semibold text-xs ${muted}`}>
                        {log.actor_email || (log.actor_id ? `User #${log.actor_id}` : 'Superadmin')}
                        {log.actor_role ? ` (${log.actor_role})` : ''}
                      </td>
                      <td className={`py-4 px-6 font-mono font-bold text-xs ${pageText}`}>{log.target_user_id ?? '—'}</td>
                      <td className={`py-4 px-6 whitespace-nowrap text-xs font-semibold ${muted}`}>
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr>
                      <td colSpan={4} className={`py-10 px-6 text-center text-sm font-bold ${muted}`}>
                        No audit log entries recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}