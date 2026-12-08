import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import headerLogo from '../assets/LIGHT MODE.png';
import headerLogoDark from '../assets/DARK MODE.png';
import ProfileMenu from '../components/Admin/ProfileMenu';
import DarkModeToggle from '../components/Admin/DarkModeToggle';
import API_BASE_URL from '../../config';

export default function SuperadminDashboard() {
  const navigate = useNavigate();
  const [superAdminUser, setSuperAdminUser] = useState(null);
  const [isDark, setIsDark] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const [adminsList, setAdminsList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPhone, setNewAdminPhone] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [superAdminMsg, setSuperAdminMsg] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const fetchSuperadminData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [adminsRes, logsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/superadmin/admins`),
        fetch(`${API_BASE_URL}/api/superadmin/audit-logs`)
      ]);
      if (adminsRes.ok) setAdminsList(await adminsRes.json());
      if (logsRes.ok) setAuditLogs(await logsRes.json());
    } catch (error) {
      console.error('Failed to load superadmin data', error);
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      navigate('/login');
      return;
    }

    const user = JSON.parse(userStr);
    if (user.role !== 'superadmin') {
      navigate(user.role === 'superadmin' ? '/superadmin/dashboard' : '/login');
      return;
    } 

    setSuperAdminUser(user);
    fetchSuperadminData();

    const syncInterval = setInterval(() => {
      fetchSuperadminData(true);
    }, 5000);

    return () => clearInterval(syncInterval);
  }, [navigate]);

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
          phone: newAdminPhone,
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
        setNewAdminPhone('');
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
      alert('Failed to update admin status.');
    }
  };

  const handleLogout = () => {
    setShowLogoutConfirm(false);
    setIsLoggingOut(true);
    setTimeout(() => {
      localStorage.removeItem('user');
      navigate('/login');
    }, 3000);
  };

  const txtMain = isDark ? 'text-white' : 'text-[#03045E]';
  const txtMuted = isDark ? 'text-white/70' : 'text-[#03045E]/70';
  const cardBg = isDark ? 'bg-black' : 'bg-white';
  const surfaceBg = isDark ? 'bg-black' : 'bg-[#f4f4f4]';
  const bdrMain = isDark ? 'border-white/20' : 'border-[#03045E]/15';

  return (
    <div className={`min-h-screen flex flex-col ${isDark ? 'bg-black text-white' : 'bg-[#f4f4f4] text-[#03045E]'}`}>
      {isLoading && (
        <div
          className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 backdrop-blur-[1px]"
          style={{ backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(72, 71, 71, 0.6)' }}
        >
          <div className={`border-2 px-8 py-10 rounded-2xl flex flex-col items-center max-w-sm w-full ${isDark ? 'bg-black border-[#2C7FFF]' : 'bg-white border-[#03045E]/20'}`}>
            <div className="w-12 h-12 rounded-full border-4 border-t-[#2C7FFF] border-r-transparent border-b-[#03045E] border-l-transparent animate-spin mb-4" />
            <h3 className={`text-lg font-black ${txtMain}`}>Loading Superadmin</h3>
            <p className={`text-xs font-bold ${txtMuted}`}>Fetching admin roster and audit logs...</p>
          </div>
        </div>
      )}

      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 backdrop-blur-[1px]"
          style={{ backgroundColor: isDark ? 'rgba(0, 0, 0, 0.75)' : 'rgba(72, 71, 71, 0.6)' }}
        >
          <div className={`w-full max-w-md rounded-2xl p-6 sm:p-8 border-2 text-center ${isDark ? 'bg-black border-white' : 'bg-white border-[#2C7FFF]'}`}>
            <h2 className={`text-2xl font-black mb-2 ${txtMain}`}>Are you sure to logout?</h2>
            <p className={`text-sm font-bold mb-6 ${txtMuted}`}>You will be signed out and returned to the login page.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 py-3 rounded-xl font-black text-xs uppercase border-2 border-[#4c4d5b] text-[#4c4d5b] cursor-pointer"
              >
                No, Stay
              </button>
              <button
                onClick={handleLogout}
                className="flex-1 py-3 rounded-xl font-black text-xs uppercase border-2 border-[#DC2626] text-[#DC2626] cursor-pointer"
              >
                Yes, Logout
              </button>
            </div>
          </div>
        </div>
      )}

      <header className={`w-full ${cardBg} border-b-2 ${bdrMain} fixed top-0 left-0 z-50 shadow-sm`}>
        <div className="w-full h-16 px-4 md:px-8 flex items-center justify-between">
          <img
            src={isDark ? headerLogoDark : headerLogo}
            alt="AbleWork Logo"
            className="h-12 w-auto object-contain"
          />
          <div className="flex items-center gap-3">
            <DarkModeToggle isDark={isDark} onToggle={handleToggleDark} />
            <ProfileMenu
              adminUser={superAdminUser}
              isLoggingOut={isLoggingOut}
              onLogoutClick={() => setShowLogoutConfirm(true)}
              onSettingsClick={() => {}}
              onProfileClick={() => {}}
              isDark={isDark}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 pt-24 pb-10 px-4 sm:px-6 md:px-10 max-w-6xl w-full mx-auto flex flex-col gap-6">
        <div className={`pb-5 border-b-2 ${bdrMain}`}>
          <h1 className={`text-3xl font-black tracking-tight ${txtMain}`}>Superadmin Control Center</h1>
          <p className={`text-sm font-bold mt-1 ${txtMuted}`}>
            Provision operational admin accounts, manage access, and review system audit logs.
          </p>
        </div>

        {/* Create Admin */}
        <div className={`${cardBg} p-4 sm:p-6 rounded-xl sm:rounded-2xl border-2 ${bdrMain} shadow-sm`}>
          <h2 className={`text-lg font-black ${txtMain}`}>Create Admin Account</h2>
          <p className={`text-xs font-bold mt-0.5 mb-4 ${txtMuted}`}>Provision a new operational admin account.</p>

          <form onSubmit={handleCreateAdmin} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="email"
              required
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="Admin email"
              className={`px-3 py-2.5 rounded-lg border-2 text-xs font-bold ${isDark ? 'bg-black border-white/25 text-white' : 'bg-[#f4f4f4] border-[#03045E]/20 text-[#03045E]'}`}
            />
            <input
              type="text"
              value={newAdminPhone}
              onChange={(e) => setNewAdminPhone(e.target.value)}
              placeholder="Phone (optional)"
              className={`px-3 py-2.5 rounded-lg border-2 text-xs font-bold ${isDark ? 'bg-black border-white/25 text-white' : 'bg-[#f4f4f4] border-[#03045E]/20 text-[#03045E]'}`}
            />
            <input
              type="password"
              required
              value={newAdminPassword}
              onChange={(e) => setNewAdminPassword(e.target.value)}
              placeholder="Strong password"
              className={`px-3 py-2.5 rounded-lg border-2 text-xs font-bold ${isDark ? 'bg-black border-white/25 text-white' : 'bg-[#f4f4f4] border-[#03045E]/20 text-[#03045E]'}`}
            />
            <button
              type="submit"
              disabled={creatingAdmin}
              className="px-4 py-2.5 rounded-lg bg-[#2C7FFF] text-white font-black text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {creatingAdmin ? 'Creating...' : 'Create Admin'}
            </button>
          </form>

          {superAdminMsg && <p className={`mt-3 text-xs font-black ${txtMain}`}>{superAdminMsg}</p>}
        </div>

        {/* Admin Roster */}
        <div className={`${cardBg} p-4 sm:p-6 rounded-xl sm:rounded-2xl border-2 ${bdrMain} shadow-sm`}>
          <h2 className={`text-lg font-black mb-3 ${txtMain}`}>Admin Accounts ({adminsList.length})</h2>
          <div className="flex flex-col gap-2.5">
            {adminsList.map((adm) => (
              <div
                key={adm.id}
                className={`p-3.5 rounded-xl border-2 ${surfaceBg} ${isDark ? 'border-white/15' : 'border-[#03045E]/15'} flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <p className={`text-xs sm:text-sm font-black ${txtMain}`}>{adm.email}</p>
                  <p className={`text-[11px] font-bold ${txtMuted}`}>
                    Status: {adm.account_status} • Created: {new Date(adm.created_at).toLocaleDateString()}
                  </p>
                </div>
                {adm.account_status === 'Disabled' ? (
                  <button
                    onClick={() => handleToggleAdminStatus(adm.id, 'Active')}
                    className="px-3 py-1.5 rounded-lg bg-[#10B981] text-white font-black text-xs cursor-pointer"
                  >
                    Enable Admin
                  </button>
                ) : (
                  <button
                    onClick={() => handleToggleAdminStatus(adm.id, 'Disabled')}
                    className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white font-black text-xs cursor-pointer"
                  >
                    Disable Admin
                  </button>
                )}
              </div>
            ))}
            {adminsList.length === 0 && <p className={`text-xs font-bold ${txtMuted}`}>No admin accounts found.</p>}
          </div>
        </div>

        {/* System Audit Logs */}
        <div className={`${cardBg} p-4 sm:p-6 rounded-xl sm:rounded-2xl border-2 ${bdrMain} shadow-sm`}>
          <h2 className={`text-lg font-black mb-3 ${txtMain}`}>System Audit Logs</h2>
          <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className={`p-3 rounded-xl border ${surfaceBg} ${isDark ? 'border-white/15' : 'border-[#03045E]/15'} flex flex-col gap-1`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-black ${txtMain}`}>{log.action}</span>
                  <span className={`text-[10px] font-bold ${txtMuted}`}>{new Date(log.created_at).toLocaleString()}</span>
                </div>
                <p className={`text-[11px] font-bold ${txtMuted}`}>
                  Actor: {log.actor_email || 'N/A'} ({log.actor_role}) • Target User ID: {log.target_user_id ?? 'N/A'}
                </p>
              </div>
            ))}
            {auditLogs.length === 0 && <p className={`text-xs font-bold ${txtMuted}`}>No audit log entries recorded yet.</p>}
          </div>
        </div>
      </main>
    </div>
  );
}