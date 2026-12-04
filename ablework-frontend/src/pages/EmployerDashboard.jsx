import { useState, useEffect, useRef, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AccessibilityContext } from '../context/AccessibilityContext';
import { useColorPalette } from '../context/ColorPaletteContext';
import EmployerOverview from '../components/Employer/EmployerOverview';
import EmployerPostJob from '../components/Employer/EmployerPostJob';
import EmployerMyJobs from '../components/Employer/EmployerMyJobs';
import EmployerApplications from '../components/Employer/EmployerApplications';
import EmployerProfile from '../components/Employer/EmployerProfile';
import EmployerAccountSettings from '../components/Employer/EmployerAccountSettings';
import { EmployerPolicy, EmployerTerms, EmployerContact, EmployerFooter } from '../components/Employer/EmployerFooterPages';
import headerLogo from '../assets/LIGHT MODE.png';
import darkHeaderLogo from '../assets/DARK MODE.png';
import API_BASE_URL from '../../config';

const getLogoUrl = (logoPath) => {
  if (!logoPath) return '';
  const cleanPath = String(logoPath).trim();
  if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
    return cleanPath;
  }
  const strippedPath = cleanPath.replace(/^\/+/, '').replace(/\\/g, '/');
  return `${API_BASE_URL}/uploads/${strippedPath}`;
};

export default function EmployerDashboard() {
  const navigate = useNavigate();
  const { mode } = useContext(AccessibilityContext);
  const { paletteKey } = useColorPalette();
  const isContrast = mode && typeof mode === 'string' && mode.toLowerCase().includes('contrast');
  const isDarkMode = mode && typeof mode === 'string' && (mode.toLowerCase().includes('dark') || mode.toLowerCase().includes('comfort'));
  const dark = isContrast || isDarkMode;
  const isAccessibilityMode = paletteKey === 'highContrast' || paletteKey === 'darkComfort';
  const [activeTab, setActiveTab] = useState('overview');
  const [profile, setProfile] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState({ activeJobs: 0, pendingApps: 0, shortlistedApps: 0, recentActivity: [], disabilityData: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [settingsAuthOpen, setSettingsAuthOpen] = useState(false);
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [isAuthVerifying, setIsAuthVerifying] = useState(false);
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [authTargetTab, setAuthTargetTab] = useState('settings');
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showDesktopSidebar, setShowDesktopSidebar] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [notificationDropdownOpen, setNotificationDropdownOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);
  const notifPanelRef = useRef(null);
  const profilePanelRef = useRef(null);
  const logoutPanelRef = useRef(null);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSettingsAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    setIsAuthVerifying(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/users/${profile.user_id}/verify-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: authPassword })
      });
      const data = await res.json();
      if (res.ok) {
        setSettingsAuthOpen(false);
        setAuthPassword('');
        handleTabChange(authTargetTab);
      } else {
        setAuthError(data.message || 'Incorrect password.');
      }
    } catch (err) {
      setAuthError('Server connection error.');
    } finally {
      setIsAuthVerifying(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowProfileDropdown(false);
        setSettingsAuthOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotificationDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (notificationDropdownOpen && notifPanelRef.current) {
      const timer = setTimeout(() => {
        notifPanelRef.current.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [notificationDropdownOpen]);

  useEffect(() => {
    if (showProfileDropdown && profilePanelRef.current) {
      const timer = setTimeout(() => {
        profilePanelRef.current.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [showProfileDropdown]);

  useEffect(() => {
    const storedUser = JSON.parse(localStorage.getItem('user'));
    if (!storedUser || !storedUser.id) {
      navigate('/login');
      return;
    }

    const fetchData = async () => {
      try {
        const profileRes = await fetch(`${API_BASE_URL}/api/employer/${storedUser.id}/profile`);
        const profileData = await profileRes.json();
        if (profileRes.ok) setProfile({ ...profileData, user_id: storedUser.id });

        const jobsRes = await fetch(`${API_BASE_URL}/api/employer/${storedUser.id}/jobs`);
        const jobsData = await jobsRes.json();
        if (jobsRes.ok) setJobs(jobsData);

        const statsRes = await fetch(`${API_BASE_URL}/api/employer/${storedUser.id}/dashboard-stats`);
        const statsData = await statsRes.json();
        if (statsRes.ok) {
          setStats({
            ...statsData,
            disabilityData: statsData.disabilityData || []
          });
        }
        const notifRes = await fetch(`${API_BASE_URL}/api/users/${storedUser.id}/notifications`);
        const notifData = await notifRes.json();
        if (notifRes.ok) setNotifications(notifData);

      } catch (err) {
        setError('Cannot connect to the server.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [navigate]);

  useEffect(() => {
    const storedUser = JSON.parse(localStorage.getItem('user'));
    if (!storedUser || !storedUser.id) return;

    const fetchLatestJobs = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/employer/${storedUser.id}/jobs`);
        if (res.ok) {
          const latestJobs = await res.json();
          setJobs(prevJobs => {
            const hasNewJob = latestJobs.some(
              newJob => !prevJobs.find(oldJob => oldJob.id === newJob.id)
            );
            if (hasNewJob || latestJobs.length !== prevJobs.length) {
              return latestJobs;
            }
            return prevJobs;
          });
        }
      } catch (err) {
        // ignore network errors
      }
    };

    const interval = setInterval(fetchLatestJobs, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!profile || !profile.user_id) return;

    const checkStatus = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/users/${profile.user_id}/status`);
        if (res.ok) {
          const data = await res.json();

          if (data.verification_status !== profile.verification_status || data.account_status !== profile.account_status) {

            setProfile(prev => ({
              ...prev,
              verification_status: data.verification_status,
              account_status: data.account_status,
              rejection_reason: data.rejection_reason
            }));

            const storedUser = JSON.parse(localStorage.getItem('user'));
            if (storedUser) {
              localStorage.setItem('user', JSON.stringify({
                ...storedUser,
                verification_status: data.verification_status,
                account_status: data.account_status
              }));
            }

            if (data.account_status === 'Disabled' || data.account_status === 'Deactivated') {
              alert("Your account has been disabled by an administrator.");
              localStorage.removeItem('user');
              navigate('/login');
            }
          }
        }
      } catch (err) {
        // ignore network errors
      }
    };

    const interval = setInterval(checkStatus, 5000);
    return () => clearInterval(interval);
  }, [profile, navigate]);

  const refreshJobsAndStats = async () => {
    if (!profile) return;
    try {
      const profileRes = await fetch(`${API_BASE_URL}/api/employer/${profile.user_id}/profile`);
      if (profileRes.ok) setProfile({ ...await profileRes.json(), user_id: profile.user_id });

      const jobsRes = await fetch(`${API_BASE_URL}/api/employer/${profile.user_id}/jobs`);
      if (jobsRes.ok) setJobs(await jobsRes.json());

      const statsRes = await fetch(`${API_BASE_URL}/api/employer/${profile.user_id}/dashboard-stats`);
      if (statsRes.ok) setStats(await statsRes.json());
    } catch (err) {
      console.error("Failed to refresh data", err);
    }
  };

  const handleLogout = () => {
    setShowLogoutConfirm(false);
    setShowProfileDropdown(false);
    setShowMobileMenu(false);
    setIsLoggingOut(true);
    setTimeout(() => {
      localStorage.removeItem('user');
      navigate('/login');
    }, 3000);
  };

  if (isLoading) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[var(--color-background)] text-[var(--color-text)]">
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center text-[var(--color-accent)] border-2 border-[var(--color-accent)]/40 shadow-[0_0_24px_color-mix(in_srgb,var(--color-accent)_35%,transparent)]"
        style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 25%, transparent), var(--color-background))' }}
      >
        <svg className="w-8 h-8 animate-spin" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      </div>
      <p className="font-black uppercase tracking-[0.15em] text-sm text-[var(--color-accent)]">Loading Workspace...</p>
    </div>
  );
  if (error) return <div className="min-h-screen flex items-center justify-center font-black bg-[var(--color-background)] text-[var(--color-error)]">{error}</div>;

  const isRejected = profile?.verification_status === 'Rejected';

  let daysLeft = 0;
  let canResubmit = false;

  if (isRejected && profile?.rejection_timestamp) {
    const rejectDate = new Date(profile.rejection_timestamp);
    const today = new Date();
    const diffTime = Math.abs(today - rejectDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    daysLeft = 8 - diffDays;
    canResubmit = daysLeft <= 0;
  }

  const handleMarkAsRead = async (notifId) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/notifications/${notifId}/read`, { method: 'PUT' });
      if (res.ok) {
        setNotifications(notifications.map(n => n.id === notifId ? { ...n, is_read: 1 } : n));
      }
    } catch (err) {
      console.error("Failed to mark notification as read");
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const sidebarTabs = [
    { id: 'overview', label: 'Analytics Dashboard', desc: 'View metrics', icon: (
      <svg aria-hidden="true" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    )},
    { id: 'post-job', label: 'Post a New Job', desc: 'Create listing', icon: (
      <svg aria-hidden="true" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    )},
    { id: 'jobs', label: 'My Job Listings', desc: 'Manage jobs', icon: (
      <svg aria-hidden="true" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
      </svg>
    )},
    { id: 'applications', label: 'Review Applicants', desc: 'View candidates', icon: (
      <svg aria-hidden="true" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    )}
  ];

  return (
    <div className="min-h-screen flex flex-col w-full overflow-x-hidden bg-[var(--color-background)] text-[var(--color-text)]">

      {isLoggingOut && (
        <div
          className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 backdrop-blur-[2px] animate-in fade-in transition-all duration-300 bg-[color-mix(in_srgb,var(--color-primary)_55%,transparent)]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logging-title"
          aria-describedby="logging-desc"
          tabIndex="-1"
        >
          <div className="relative w-full max-w-md rounded-xl sm:rounded-2xl overflow-hidden animate-in zoom-in-95 duration-300 bg-[var(--color-surface)] border-2 border-[var(--color-accent)] shadow-[0_25px_60px_-15px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]">
            <div className="h-1.5 sm:h-2 w-full" style={{ background: 'linear-gradient(to right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }} />

            <div className="relative px-4 pt-6 pb-5 sm:px-8 sm:pt-10 sm:pb-8 flex flex-col items-center text-center">
              <div className="relative mb-3 sm:mb-5">
                <div className="w-14 h-14 sm:w-24 sm:h-24 rounded-full flex items-center justify-center border-4 border-[var(--color-accent)] text-[var(--color-accent)] shadow-[0_0_24px_color-mix(in_srgb,var(--color-accent)_45%,transparent)]"
                  style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 20%, transparent), var(--color-background))' }}>
                  <svg className="w-7 h-7 sm:w-12 sm:h-12 animate-spin [animation-direction:reverse]" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M12 12H4a8 8 0 018-8v8z"></path>
                  </svg>
                </div>
                <div className="absolute -top-1 -right-1 w-4 h-4 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[9px] sm:text-xs font-bold bg-[var(--color-primary)] text-[var(--color-background)] shadow-[0_0_10px_color-mix(in_srgb,var(--color-primary)_60%,transparent)]">✓</div>
              </div>

              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-0.5 sm:px-4 sm:py-1.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-widest mb-2.5 sm:mb-4 border-2 text-[var(--color-accent)] border-[var(--color-accent)] bg-[var(--color-accentSoft)]">
                <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-[var(--color-success)] shadow-[0_0_6px_var(--color-success)]"></span>
                Notice
              </span>

              <h2 id="logging-title" className="text-lg sm:text-3xl font-black tracking-tight mb-1 sm:mb-2 text-[var(--color-text)]">
                Logging Out...
              </h2>
              <p id="logging-desc" className="text-[11px] sm:text-sm font-bold leading-relaxed mb-5 sm:mb-8 max-w-xs text-[var(--color-textMuted)]">
                Please wait while we secure your account and end the session.
              </p>

              <div className="flex items-center gap-1 sm:gap-1.5" aria-label="Logging out">
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--color-accent)] animate-pulse shadow-[0_0_6px_var(--color-accent)]" />
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--color-accent)] animate-pulse [animation-delay:150ms] shadow-[0_0_6px_var(--color-accent)]" />
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--color-accent)] animate-pulse [animation-delay:300ms] shadow-[0_0_6px_var(--color-accent)]" />
              </div>
            </div>
          </div>
        </div>
      )}

      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 backdrop-blur-[2px] animate-in fade-in transition-all duration-300 bg-[color-mix(in_srgb,var(--color-primary)_55%,transparent)]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-title"
          aria-describedby="logout-desc"
          tabIndex="-1"
        >
          <div
            ref={logoutPanelRef}
            tabIndex={-1}
            className="relative w-full max-w-md rounded-xl sm:rounded-2xl overflow-hidden animate-in zoom-in-95 duration-300 focus:outline-none bg-[var(--color-surface)] border-2 border-[var(--color-accent)] shadow-[0_25px_60px_-15px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]"
          >
            <div className="h-1.5 sm:h-2 w-full" style={{ background: 'linear-gradient(to right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }} />

            <div className="relative px-4 pt-6 pb-5 sm:px-8 sm:pt-10 sm:pb-8 flex flex-col items-center text-center">
              <div className="relative mb-3 sm:mb-5">
                <div className="w-14 h-14 sm:w-24 sm:h-24 rounded-full flex items-center justify-center border-4 border-[var(--color-accent)] text-[var(--color-accent)] shadow-[0_0_24px_color-mix(in_srgb,var(--color-accent)_45%,transparent)]"
                  style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 20%, transparent), var(--color-background))' }}>
                  <svg className="w-7 h-7 sm:w-12 sm:h-12" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                  </svg>
                </div>
                <div className="absolute -top-1 -right-1 w-4 h-4 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[9px] sm:text-xs font-bold bg-[var(--color-primary)] text-[var(--color-background)] shadow-[0_0_10px_color-mix(in_srgb,var(--color-primary)_60%,transparent)]">!</div>
              </div>

              <span tabIndex="0" className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-0.5 sm:px-4 sm:py-1.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-widest mb-2.5 sm:mb-4 border-2 text-[var(--color-accent)] border-[var(--color-accent)] bg-[var(--color-accentSoft)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 transition-all focus:outline-none">
                <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-[var(--color-success)] shadow-[0_0_6px_var(--color-success)]"></span>
                Notice
              </span>

              <h2 id="logout-title" tabIndex="0" className="text-lg sm:text-3xl font-black tracking-tight mb-1 sm:mb-2 text-[var(--color-text)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 rounded-lg p-1 -m-1 w-fit transition-all focus:outline-none">
                Are you sure to logout?
              </h2>
              <p id="logout-desc" tabIndex="0" className="text-[11px] sm:text-sm font-bold leading-relaxed mb-5 sm:mb-8 max-w-xs text-[var(--color-textMuted)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 rounded-lg p-1 -m-1 w-fit transition-all focus:outline-none">
                You will be signed out of your account and returned to the login page.
              </p>

              <div className="flex flex-row gap-2 sm:gap-3 w-full">
                <button
                  onClick={() => setShowLogoutConfirm(false)}
                  aria-label="Cancel logout and stay on page"
                  className="flex-1 py-2.5 sm:py-4 rounded-lg sm:rounded-xl font-black text-[11px] sm:text-sm uppercase tracking-wider transition-all duration-300 cursor-pointer bg-[var(--color-surface)] text-[var(--color-textMuted)] border-2 border-[var(--color-border)] hover:border-[var(--color-accent)] hover:text-[var(--color-text)] focus:outline-none"
                >
                  No, Stay
                </button>
                <button
                  onClick={handleLogout}
                  aria-label="Confirm logout and end session"
                  className="flex-1 py-2.5 sm:py-4 rounded-lg sm:rounded-xl font-black text-[11px] sm:text-sm uppercase tracking-wider transition-all duration-300 cursor-pointer bg-[var(--color-surface)] text-[var(--color-error)] border-2 border-[var(--color-error)] shadow-[0_0_18px_-6px_var(--color-error)] hover:shadow-[0_0_22px_-4px_var(--color-error)] focus:outline-none"
                >
                  Yes, Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <header role="banner" className="w-full fixed top-0 left-0 z-50 bg-[var(--color-surface)]/95 backdrop-blur-xl border-b-2 border-[var(--color-accent)]/25 shadow-[0_2px_24px_-12px_color-mix(in_srgb,var(--color-accent)_35%,transparent)]">
        <div className="w-full h-14 sm:h-16 pl-3 pr-3 sm:pl-4 sm:pr-4 md:pr-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center flex-shrink-0 py-1">
              <img
                src={(dark || isAccessibilityMode) ? darkHeaderLogo : headerLogo}
                alt="AbleWork logo"
                role="img"
                aria-label="AbleWork logo"
                tabIndex="0"
                className="h-9 sm:h-12 md:h-14 w-auto object-contain max-h-full hover:opacity-95 transition-opacity"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">

            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotificationDropdownOpen(!notificationDropdownOpen)}
                aria-expanded={notificationDropdownOpen}
                aria-haspopup="true"
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications, no unread'}
                className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full border-2 transition-all duration-200 cursor-pointer flex items-center justify-center shrink-0 p-0 shadow-[0_0_14px_-4px_color-mix(in_srgb,var(--color-accent)_35%,transparent)] ${
                  notificationDropdownOpen
                    ? 'bg-[var(--color-accentSoft)] text-[var(--color-accent)] border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30'
                    : 'bg-[var(--color-background)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]'
                }`}
                title="Notifications"
              >
                <svg aria-hidden="true" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>

                {unreadCount > 0 && (
                  <span aria-hidden="true" className="absolute top-0 right-0 w-3 h-3 sm:w-3.5 sm:h-3.5 border-2 rounded-full bg-[var(--color-accent)] border-[var(--color-surface)] shadow-[0_0_8px_var(--color-accent)]"></span>
                )}
              </button>

              {notificationDropdownOpen && (
                <div
                  ref={notifPanelRef}
                  tabIndex={-1}
                  role="region"
                  aria-label={`Notifications panel. ${unreadCount} unread notifications.`}
                  className="fixed left-1/2 -translate-x-1/2 top-16 sm:top-20 w-[calc(100vw-2rem)] max-w-sm sm:absolute sm:left-auto sm:translate-x-0 sm:top-auto sm:right-0 sm:mt-3 sm:w-96 sm:max-w-none rounded-lg sm:rounded-xl shadow-[0_20px_50px_-15px_color-mix(in_srgb,var(--color-accent)_45%,transparent)] border-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200 overflow-hidden focus:outline-none bg-[var(--color-surface)] border-[var(--color-accent)]/40">
                  <div className="px-5 py-3.5 border-b-2 flex justify-between items-center rounded-t-lg sm:rounded-t-xl relative z-20 bg-[var(--color-background)] border-[var(--color-accent)]/30">
                    <div className="flex items-center gap-2">
                      <div aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-[var(--color-accent)] shadow-[0_0_8px_var(--color-accent)]"></div>
                      <h3 className="font-black text-base tracking-tight text-[var(--color-text)]">Notifications</h3>
                    </div>
                    {unreadCount > 0 ? (
                      <span className="text-[11px] font-black tracking-wide text-[var(--color-accent)] bg-[var(--color-accentSoft)] border border-[var(--color-accent)]/40 px-3 py-1 rounded-full uppercase shadow-[0_0_12px_-4px_color-mix(in_srgb,var(--color-accent)_50%,transparent)]">
                        {unreadCount} New
                      </span>
                    ) : (
                      <span className="text-[11px] font-black uppercase tracking-wider text-[var(--color-textSubtle)]">All Read</span>
                    )}
                  </div>

                  <div className="max-h-[340px] overflow-y-auto flex flex-col divide-y-2 divide-[var(--color-accent)]/15">
                    {notifications.length > 0 ? notifications.map(notif => (
                      <div
                        key={notif.id}
                        role="menuitem"
                        tabIndex={0}
                        aria-label={`Notification: ${notif.title}. Message: ${notif.message}. Status: ${!notif.is_read ? 'Unread' : 'Read'}. Received: ${new Date(notif.created_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`}
                        onClick={() => {
                          if (!notif.is_read) handleMarkAsRead(notif.id);
                          if (notif.type === 'application') {
                            handleTabChange('applications');
                          } else {
                            handleTabChange('overview');
                          }
                          setNotificationDropdownOpen(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (!notif.is_read) handleMarkAsRead(notif.id);
                            if (notif.type === 'application') {
                              handleTabChange('applications');
                            } else {
                              handleTabChange('overview');
                            }
                            setNotificationDropdownOpen(false);
                          }
                        }}
                        className={`p-4 sm:p-5 cursor-pointer relative focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:ring-inset ${
                          !notif.is_read ? 'bg-[var(--color-accentSoft)]' : 'bg-[var(--color-surface)] hover:bg-[var(--color-accentSoft)]/40'
                        }`}
                      >
                        {!notif.is_read && (
                          <div aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-1.5 bg-[var(--color-accent)] shadow-[0_0_8px_var(--color-accent)]"></div>
                        )}
                        <div className="flex items-start justify-between gap-2">
                          <h4 className={`text-sm tracking-tight ${!notif.is_read ? 'font-black text-[var(--color-text)]' : 'font-bold text-[var(--color-textMuted)]'}`}>
                            {notif.title}
                          </h4>
                          {!notif.is_read && (
                            <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-[var(--color-accent)] shrink-0 mt-1 shadow-[0_0_6px_var(--color-accent)]"></span>
                          )}
                        </div>
                        <p className={`text-xs mt-1.5 leading-relaxed ${!notif.is_read ? 'text-[var(--color-text)] font-bold' : 'text-[var(--color-textMuted)] font-semibold'}`}>
                          {notif.message}
                        </p>
                        <span className="text-[11px] text-[var(--color-accent)] font-black tracking-wider uppercase mt-2.5 block">
                          {new Date(notif.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    )) : (
                      <div className="p-10 text-center flex flex-col items-center justify-center bg-[var(--color-surface)]">
                        <div
                          aria-hidden="true"
                          className="w-14 h-14 rounded-xl flex items-center justify-center mb-3 text-[var(--color-accent)] border-2 border-[var(--color-accent)]/40 shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent)_30%,transparent)]"
                          style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 25%, transparent), var(--color-background))' }}
                        >
                          <svg aria-hidden="true" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"></path>
                          </svg>
                        </div>
                        <span className="text-sm font-black text-[var(--color-text)]">You're all caught up!</span>
                        <span className="text-xs font-bold mt-1 text-[var(--color-textMuted)]">No new notifications at the moment.</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden md:block relative" ref={dropdownRef}>
              <button
                onClick={() => {
                  setShowProfileDropdown(!showProfileDropdown);
                  if (settingsAuthOpen) setSettingsAuthOpen(false);
                }}
                aria-expanded={showProfileDropdown || settingsAuthOpen}
                aria-haspopup="true"
                aria-label={`Profile Menu for ${profile?.company_name || 'Employer'}`}
                className={`w-10 h-10 rounded-full overflow-hidden border-2 transition-all duration-200 cursor-pointer shadow-[0_0_14px_-4px_color-mix(in_srgb,var(--color-accent)_35%,transparent)] flex items-center justify-center shrink-0 p-0 ${
                  showProfileDropdown || settingsAuthOpen || activeTab === 'profile' || activeTab === 'settings'
                    ? 'border-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/30'
                    : 'bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-accent)]'
                }`}
                title="Profile Menu"
              >
                {profile?.company_logo ? (
                  <img src={getLogoUrl(profile.company_logo)} alt={`Company Logo of ${profile?.company_name || 'Employer'}`} className="w-full h-full object-cover" />
                ) : (
                  <div
                    aria-hidden="true"
                    className="w-full h-full flex items-center justify-center font-black text-sm text-[var(--color-background)]"
                    style={{ background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }}
                  >
                    {profile?.company_name ? profile.company_name.charAt(0).toUpperCase() : 'E'}
                  </div>
                )}
              </button>

              {(showProfileDropdown || settingsAuthOpen) && (
                <div
                  ref={profilePanelRef}
                  tabIndex={-1}
                  role="region"
                  aria-label={settingsAuthOpen ? "Security Check" : `Profile menu panel. Logged in as ${profile?.company_name || 'Employer'}.`}
                  className="absolute right-0 mt-3 w-72 rounded-lg sm:rounded-xl shadow-[0_20px_50px_-15px_color-mix(in_srgb,var(--color-accent)_45%,transparent)] border-2 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200 focus:outline-none bg-[var(--color-surface)] border-[var(--color-accent)]/40">

                  {settingsAuthOpen ? (
                    <div className="p-5">
                      <h3 className="text-lg font-black mb-2 text-center text-[var(--color-text)]">Security Check</h3>
                      <p className="text-xs text-center font-bold mb-4 text-[var(--color-textMuted)]">Please enter your password to access {authTargetTab === 'profile' ? 'Profile' : 'Settings'}.</p>
                      {authError && (
                        <div role="alert" aria-live="assertive" className="mb-3 p-2 rounded-lg text-xs text-center font-bold bg-[color-mix(in_srgb,var(--color-error)_12%,transparent)] text-[var(--color-error)] border-2 border-[var(--color-error)]/60">
                          {authError}
                        </div>
                      )}
                      <form onSubmit={handleSettingsAuth} className="flex flex-col gap-4">
                        <div className="relative">
                          <input
                            type={showAuthPassword ? "text" : "password"}
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            placeholder="Enter your password"
                            required
                            className="w-full p-3 border-2 rounded-xl font-bold outline-none transition text-sm bg-[var(--color-background)] border-[var(--color-border)] text-[var(--color-text)] focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent)]/25"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAuthPassword(!showAuthPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-textSubtle)] hover:text-[var(--color-accent)] transition-colors"
                          >
                            {showAuthPassword ? (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                            ) : (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>
                            )}
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => { setSettingsAuthOpen(false); setAuthError(''); setAuthPassword(''); }}
                            className="flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-wider border-2 transition-all cursor-pointer bg-[var(--color-surface)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-accent)]"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isAuthVerifying}
                            className="flex-1 py-3 rounded-xl font-black text-xs uppercase tracking-wider border-2 transition-all cursor-pointer disabled:opacity-50 text-[var(--color-background)] border-[var(--color-accent)] shadow-[0_0_22px_-6px_color-mix(in_srgb,var(--color-accent)_60%,transparent)] hover:shadow-[0_0_26px_-4px_color-mix(in_srgb,var(--color-accent)_80%,transparent)]"
                            style={{ background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }}
                          >
                            {isAuthVerifying ? 'Verifying...' : 'Unlock'}
                          </button>
                        </div>
                      </form>
                    </div>
                  ) : (
                    <>
                      <div className="relative p-4 pb-5 bg-[var(--color-background)] border-b border-[var(--color-border)]">
                        <div className="flex items-center gap-3.5">
                          <div className="relative shrink-0">
                            <div className="w-14 h-14 rounded-lg sm:rounded-xl overflow-hidden border-2 border-[var(--color-accent)] shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]">
                              {profile?.company_logo ? (
                                <img src={getLogoUrl(profile.company_logo)} alt={`Company Logo of ${profile?.company_name || 'Employer'}`} className="w-full h-full object-cover" />
                              ) : (
                                <div
                                  aria-hidden="true"
                                  className="w-full h-full flex items-center justify-center font-black text-lg text-[var(--color-background)]"
                                  style={{ background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }}
                                >
                                  {profile?.company_name ? profile.company_name.charAt(0).toUpperCase() : 'E'}
                                </div>
                              )}
                            </div>
                            <span aria-hidden="true" className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[var(--color-success)] border-2 border-[var(--color-surface)] shadow-[0_0_10px_var(--color-success)]"></span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-black uppercase tracking-[0.15em] text-[var(--color-accent)]">Welcome back</p>
                            <p className="text-sm font-black truncate leading-tight mt-0.5 text-[var(--color-text)]">
                              {profile?.company_name || 'Employer'}
                            </p>
                            <p className="text-[11px] font-semibold truncate mt-0.5 text-[var(--color-textMuted)]">
                              {profile?.email || 'Loading...'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="p-2">
                        <p aria-hidden="true" className="px-3 pt-1.5 pb-2 text-[10px] font-black uppercase tracking-[0.15em] text-[var(--color-textSubtle)]">Account</p>
                        <button
                          role="menuitem"
                          onClick={() => {
                            setShowProfileDropdown(false);
                            setSettingsAuthOpen(true);
                            setAuthTargetTab('profile');
                            setAuthPassword('');
                            setAuthError('');
                            setShowAuthPassword(false);
                          }}
                          aria-label="Edit Profile"
                          aria-current={activeTab === 'profile' ? 'page' : undefined}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg sm:rounded-xl text-sm font-black transition-all text-left cursor-pointer focus:outline-none ${
                            activeTab === 'profile'
                              ? 'bg-[var(--color-accent)] text-[var(--color-background)] shadow-[0_0_18px_-6px_color-mix(in_srgb,var(--color-accent)_60%,transparent)]'
                              : 'text-[var(--color-text)] hover:bg-[var(--color-accentSoft)]'
                          }`}
                        >
                          <div aria-hidden="true" className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            activeTab === 'profile'
                              ? 'bg-[var(--color-background)] text-[var(--color-accent)]'
                              : 'bg-[var(--color-accent)] text-[var(--color-background)]'
                          }`}>
                            <svg aria-hidden="true" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                          </div>
                          <div className="flex-1 min-w-0"><span className="truncate block">Edit Profile</span></div>
                          {activeTab === 'profile' && <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0 bg-[var(--color-background)]"></span>}
                        </button>

                        <button
                          role="menuitem"
                          onClick={() => {
                            setShowProfileDropdown(false);
                            setSettingsAuthOpen(true);
                            setAuthTargetTab('settings');
                            setAuthPassword('');
                            setAuthError('');
                            setShowAuthPassword(false);
                          }}
                          aria-label="Settings"
                          aria-current={activeTab === 'settings' ? 'page' : undefined}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg sm:rounded-xl text-sm font-black transition-all text-left cursor-pointer focus:outline-none ${
                            activeTab === 'settings'
                              ? 'bg-[var(--color-accent)] text-[var(--color-background)] shadow-[0_0_18px_-6px_color-mix(in_srgb,var(--color-accent)_60%,transparent)]'
                              : 'text-[var(--color-text)] hover:bg-[var(--color-accentSoft)]'
                          }`}
                        >
                          <div aria-hidden="true" className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            activeTab === 'settings'
                              ? 'bg-[var(--color-background)] text-[var(--color-accent)]'
                              : 'bg-[var(--color-accent)] text-[var(--color-background)]'
                          }`}>
                            <svg aria-hidden="true" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                          </div>
                          <div className="flex-1 min-w-0"><span className="truncate block">Settings</span></div>
                          {activeTab === 'settings' && <span aria-hidden="true" className="w-2 h-2 rounded-full shrink-0 bg-[var(--color-background)]"></span>}
                        </button>

                        <div aria-hidden="true" className="h-px my-2 mx-2 bg-[var(--color-border)]"></div>

                        <button
                          role="menuitem"
                          disabled={isLoggingOut}
                          onClick={() => { setShowProfileDropdown(false); setShowLogoutConfirm(true); }}
                          aria-label={isLoggingOut ? 'Logging out' : 'Log Out'}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg sm:rounded-xl text-sm font-black transition-colors text-left cursor-pointer text-[var(--color-error)] hover:bg-[color-mix(in_srgb,var(--color-error)_10%,transparent)] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[var(--color-error)] focus:ring-inset"
                        >
                          <div aria-hidden="true" className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[color-mix(in_srgb,var(--color-error)_15%,transparent)] text-[var(--color-error)]">
                            {isLoggingOut ? (
                              <svg aria-hidden="true" className="w-4 h-4 animate-spin shrink-0" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                              </svg>
                            ) : (
                              <svg aria-hidden="true" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                              </svg>
                            )}
                          </div>
                          <div className="flex-1 min-w-0"><span className="truncate block">{isLoggingOut ? 'Logging out...' : 'Log Out'}</span></div>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="block md:hidden relative">
              <button
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                aria-label={showMobileMenu ? "Close menu" : "Open menu"}
                aria-expanded={showMobileMenu}
                aria-controls="mobile-menu"
                className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border-2 shadow-[0_0_14px_-4px_color-mix(in_srgb,var(--color-accent)_35%,transparent)] transition-all flex items-center justify-center cursor-pointer shrink-0 bg-[var(--color-background)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
              >
                <svg aria-hidden="true" className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  {showMobileMenu ? (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>

              <div
                id="mobile-menu"
                aria-hidden={!showMobileMenu}
                className={`fixed left-2 right-2 top-16 sm:absolute sm:right-0 sm:left-auto sm:top-auto sm:mt-3 sm:w-[22rem] max-w-[calc(100vw-1rem)] rounded-lg sm:rounded-xl shadow-[0_20px_50px_-15px_color-mix(in_srgb,var(--color-accent)_45%,transparent)] border-2 p-3 sm:p-4 z-50 flex flex-col gap-2.5 sm:gap-3 overflow-hidden transition-all duration-300 ease-in-out bg-[var(--color-surface)] border-[var(--color-accent)]/40 ${showMobileMenu ? 'max-h-[calc(100vh-5rem)] opacity-100 overflow-y-auto' : 'max-h-0 opacity-0 pointer-events-none'}`}
              >

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    handleTabChange('profile');
                    setShowMobileMenu(false);
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleTabChange('profile'); setShowMobileMenu(false); } }}
                  aria-label="View and Edit Profile"
                  className="flex items-center gap-2 sm:gap-2.5 p-2 sm:p-2.5 rounded-md sm:rounded-lg cursor-pointer transition-all border-2 shrink-0 bg-[var(--color-background)] border-[var(--color-border)] hover:border-[var(--color-accent)]/50"
                >
                  <div
                    aria-hidden="true"
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-md sm:rounded-lg flex items-center justify-center font-bold overflow-hidden shadow-[0_0_12px_-4px_color-mix(in_srgb,var(--color-accent)_50%,transparent)] flex-shrink-0 border-2 border-[var(--color-accent)] text-[var(--color-background)]"
                    style={{ background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }}
                  >
                    {profile?.company_logo ? (
                      <img src={getLogoUrl(profile.company_logo)} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span>{profile?.company_name ? profile.company_name.charAt(0).toUpperCase() : 'E'}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] sm:text-xs font-extrabold truncate text-[var(--color-text)]">
                      {profile?.company_name || profile?.contact_person || 'Employer'}
                    </p>
                    <p className="text-[9px] sm:text-[10px] font-semibold text-[var(--color-accent)]">View & Edit Profile</p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    handleTabChange('settings');
                    setShowMobileMenu(false);
                  }}
                  aria-label="Account Settings"
                  aria-current={activeTab === 'settings' ? 'page' : undefined}
                  className={`flex items-center gap-2 sm:gap-2.5 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-md sm:rounded-lg font-bold transition-all text-[11px] sm:text-xs w-full border-2 cursor-pointer shrink-0 ${
                    activeTab === 'settings'
                      ? 'bg-[var(--color-accent)] text-[var(--color-background)] border-[var(--color-accent)] shadow-[0_0_18px_-6px_color-mix(in_srgb,var(--color-accent)_60%,transparent)]'
                      : 'bg-[var(--color-background)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-accent)]/50'
                  }`}
                >
                  <svg aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span className="flex-1 text-left">Account Settings</span>
                </button>

                <div className="flex flex-col gap-1.5 sm:gap-2 pr-0.5 sm:pr-1">
                  {sidebarTabs.map((tabItem) => {
                    const isActive = activeTab === tabItem.id;
                    return (
                      <button
                        key={tabItem.id}
                        onClick={() => {
                          handleTabChange(tabItem.id);
                          setShowMobileMenu(false);
                        }}
                        aria-label={tabItem.label}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex items-center gap-2 sm:gap-2.5 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-md sm:rounded-lg font-bold transition-all text-[11px] sm:text-xs w-full relative group border-2 cursor-pointer text-left shrink-0 ${
                          isActive
                            ? 'bg-[var(--color-accentSoft)] text-[var(--color-text)] border-[var(--color-accent)] shadow-[0_0_16px_-6px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]'
                            : 'bg-[var(--color-background)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-accent)]/50'
                        }`}
                      >
                        <div aria-hidden="true" className={`p-1 sm:p-1.5 rounded-md sm:rounded-lg transition-all shrink-0 ${
                          isActive
                            ? 'bg-[var(--color-accent)] text-[var(--color-background)]'
                            : 'bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)] text-[var(--color-accent)]'
                        }`}>
                          {tabItem.icon}
                        </div>
                        <span className="flex-1 leading-tight">{tabItem.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  disabled={isLoggingOut}
                  onClick={() => {
                    setShowMobileMenu(false);
                    setShowLogoutConfirm(true);
                  }}
                  aria-label={isLoggingOut ? "Logging out" : "Logout Account"}
                  className="w-full flex items-center justify-center gap-2 p-2.5 sm:p-3 rounded-md sm:rounded-lg font-extrabold text-[11px] sm:text-xs transition-all border-2 cursor-pointer disabled:opacity-50 shrink-0 bg-[color-mix(in_srgb,var(--color-error)_12%,transparent)] text-[var(--color-error)] border-[color-mix(in_srgb,var(--color-error)_45%,transparent)] hover:border-[var(--color-error)] shadow-[0_0_14px_-6px_color-mix(in_srgb,var(--color-error)_45%,transparent)]"
                >
                  {isLoggingOut ? (
                    <svg aria-hidden="true" className="w-4 h-4 flex-shrink-0 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                    </svg>
                  ) : (
                    <svg aria-hidden="true" className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                    </svg>
                  )}
                  {isLoggingOut ? 'Logging out...' : 'Logout Account'}
                </button>

              </div>
            </div>
          </div>
        </div>
      </header>

      {showDesktopSidebar ? (
        <button
          onClick={() => setShowDesktopSidebar(false)}
          aria-label="Close sidebar"
          aria-expanded={true}
          aria-controls="sidebar-navigation"
          title="Hide navigation"
          className="hidden md:flex fixed z-40 transition-all duration-300 cursor-pointer focus:outline-none items-center justify-center top-20 left-72 w-7 h-16 rounded-r-lg border-y-2 border-r-2 border-l-0 bg-[var(--color-surface)] text-[var(--color-accent)] border-[var(--color-accent)]/40 hover:border-[var(--color-accent)] shadow-[2px_0_18px_-6px_color-mix(in_srgb,var(--color-accent)_45%,transparent)] hover:shadow-[2px_0_22px_-4px_color-mix(in_srgb,var(--color-accent)_65%,transparent)]"
        >
          <svg aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      ) : (
        <button
          onClick={() => setShowDesktopSidebar(true)}
          aria-label="Open sidebar"
          aria-expanded={false}
          aria-controls="sidebar-navigation"
          title="Show navigation"
          className="hidden md:flex fixed z-40 transition-all duration-300 cursor-pointer focus:outline-none items-center justify-center top-[4.5rem] left-[1.125rem] w-11 h-11 rounded-lg border-2 bg-[var(--color-surface)] text-[var(--color-accent)] border-[var(--color-accent)]/40 hover:border-[var(--color-accent)] shadow-[0_0_18px_-6px_color-mix(in_srgb,var(--color-accent)_45%,transparent)] hover:shadow-[0_0_22px_-4px_color-mix(in_srgb,var(--color-accent)_65%,transparent)]"
        >
          <svg aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      )}

      <div className="flex flex-col md:flex-row flex-1 min-h-screen pt-20 transition-all duration-300 bg-[var(--color-background)]">

        <aside id="sidebar-navigation" role="complementary" aria-label="Sidebar navigation" className={`hidden md:flex flex-col z-10 border-r-2 pb-4 justify-between flex-shrink-0 fixed top-16 left-0 h-[calc(100vh-4rem)] overflow-y-auto overflow-x-hidden focus:outline-none transition-all duration-300 ease-in-out bg-[var(--color-surface)] border-[var(--color-accent)]/20 shadow-[2px_0_24px_-12px_color-mix(in_srgb,var(--color-accent)_35%,transparent)] ${showDesktopSidebar ? 'w-72 px-4 pt-10' : 'w-20 px-2 pt-16'}`}>
          <nav className="flex flex-col space-y-3 w-full" aria-label="Sidebar navigation links">
            {sidebarTabs.map((tabItem) => {
              const isActive = activeTab === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  onClick={() => handleTabChange(tabItem.id)}
                  aria-label={`${tabItem.label}. ${tabItem.desc}`}
                  title={!showDesktopSidebar ? tabItem.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex items-center py-3.5 rounded-lg font-extrabold transition-all duration-300 ease-in-out capitalize cursor-pointer border-2 group overflow-hidden focus:outline-none w-full ${
                    showDesktopSidebar ? 'justify-start pl-4 pr-3.5' : 'justify-center px-0'
                  } ${
                    isActive
                      ? 'bg-[var(--color-accentSoft)] text-[var(--color-text)] border-[var(--color-accent)] shadow-[0_0_18px_-6px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]'
                      : 'bg-[var(--color-background)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-accent)]/50 hover:-translate-y-0.5'
                  }`}
                >
                  {isActive && (
                    <span aria-hidden="true" className="absolute left-0 top-0 bottom-0 w-1.5 bg-[var(--color-accent)] shadow-[0_0_10px_var(--color-accent)] transition-all duration-300"></span>
                  )}
                  <div
                    aria-hidden="true"
                    className={`p-2.5 rounded-lg transition-all duration-300 shrink-0 flex items-center justify-center border-2 ${
                      isActive
                        ? 'bg-[var(--color-accent)] text-[var(--color-background)] border-[var(--color-accent)] shadow-[0_0_14px_-2px_color-mix(in_srgb,var(--color-accent)_60%,transparent)]'
                        : 'bg-[color-mix(in_srgb,var(--color-accent)_15%,transparent)] text-[var(--color-accent)] border-[var(--color-accent)]/30'
                    }`}
                  >
                    {tabItem.icon}
                  </div>
                  <div className={`flex flex-col text-left transition-all duration-300 ease-in-out overflow-hidden whitespace-nowrap ${
                    showDesktopSidebar ? 'opacity-100 max-w-full ml-3.5 flex-1 min-w-0' : 'opacity-0 max-w-0 ml-0 flex-none'
                  }`}>
                    <span className="text-[0.8125rem] tracking-wide font-black block leading-tight text-[var(--color-text)]">{tabItem.label}</span>
                    <span className="text-[0.625rem] font-bold uppercase tracking-widest block mt-0.5 truncate text-[var(--color-textMuted)]">
                      {tabItem.desc}
                    </span>
                  </div>
                  <svg
                    aria-hidden="true"
                    className={`shrink-0 transition-all duration-300 ease-in-out text-[var(--color-accent)] ${
                      showDesktopSidebar ? 'w-4 h-4 opacity-100 ml-2' : 'w-0 h-0 opacity-0 ml-0'
                    }`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              );
            })}
          </nav>
        </aside>

        <main role="main" aria-label="Dashboard content area" className={`flex-1 p-3 pt-4 sm:p-6 sm:pt-6 md:p-10 md:pt-5 relative min-w-0 transition-all duration-300 ease-in-out flex flex-col box-border bg-[var(--color-background)] ${showDesktopSidebar ? 'md:ml-72' : 'md:ml-20'}`}>
          <div className="flex items-start gap-4 w-full min-w-0">
            <div className="w-full flex-1 min-w-0 overflow-x-hidden">

              {isRejected && (
                <div
                  role="alert"
                  aria-live="assertive"
                  aria-label={`Account Verification Failed. ${profile.rejection_reason || "Your verification document did not meet platform standards."}`}
                  className="mb-8 p-6 sm:p-8 border-2 rounded-xl flex flex-col gap-5 animate-fadeIn transition-all shadow-[0_0_24px_-10px_color-mix(in_srgb,var(--color-error)_55%,transparent)]"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--color-error) 8%, var(--color-surface))',
                    borderColor: 'color-mix(in srgb, var(--color-error) 55%, transparent)'
                  }}
                >
                  <div className="flex items-start gap-4">
                    <div
                      aria-hidden="true"
                      className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 border-2 border-[var(--color-error)] text-[var(--color-error)] shadow-[0_0_18px_-4px_color-mix(in_srgb,var(--color-error)_55%,transparent)]"
                      style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-error) 25%, transparent), var(--color-background))' }}
                    >
                      <svg aria-hidden="true" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                    </div>
                    <div>
                      <h2 className="text-xl font-black tracking-tight text-[var(--color-error)]">Account Verification Failed</h2>
                      <p className="text-sm font-bold mt-0.5 text-[var(--color-textMuted)]">Your platform access is currently suspended. Please review the admin feedback below.</p>
                    </div>
                  </div>

                  <div
                    className="p-5 rounded-md sm:rounded-lg border-2"
                    style={{
                      backgroundColor: 'color-mix(in srgb, var(--color-error) 12%, var(--color-surface))',
                      borderColor: 'color-mix(in srgb, var(--color-error) 35%, transparent)'
                    }}
                  >
                    <h3 className="text-xs font-black uppercase tracking-wider mb-2 text-[var(--color-error)]">Admin Feedback</h3>
                    <p className="text-sm font-black text-[var(--color-text)]">
                      {profile.rejection_reason || "Your verification document did not meet platform standards."}
                    </p>
                  </div>

                  <hr aria-hidden="true" className="border-[color-mix(in_srgb,var(--color-error)_40%,transparent)]" />

                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <h3 className="text-sm font-black text-[var(--color-error)]">Ready to try again?</h3>
                      {!canResubmit ? (
                        <p className="text-xs font-bold mt-1 text-[var(--color-textMuted)]">
                          Due to security policies, you must wait <span className="font-black text-[var(--color-error)]">{daysLeft} days</span> before uploading a new document.
                        </p>
                      ) : (
                        <p className="text-xs font-bold mt-1 text-[var(--color-success)]">Your cooldown period has ended. You may now resubmit your documents.</p>
                      )}
                    </div>
                    <button
                      disabled={!canResubmit}
                      onClick={() => handleTabChange('settings')}
                      aria-label={canResubmit ? 'Go to Settings to Resubmit' : `Locked for ${daysLeft} Days`}
                      className="px-6 py-3 rounded-md sm:rounded-lg font-black text-sm transition-all shadow-[0_0_22px_-6px_color-mix(in_srgb,var(--color-error)_55%,transparent)] flex items-center gap-2 cursor-pointer border-2 disabled:opacity-50 disabled:shadow-none"
                      style={canResubmit
                        ? { backgroundColor: 'var(--color-error)', color: 'var(--color-background)', borderColor: 'var(--color-error)' }
                        : { backgroundColor: 'transparent', color: 'var(--color-textSubtle)', borderColor: 'var(--color-border)' }}
                    >
                      {!canResubmit && <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>}
                      {canResubmit ? 'Go to Settings to Resubmit' : `Locked for ${daysLeft} Days`}
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'overview' && profile && <EmployerOverview profile={profile} stats={stats} setActiveTab={handleTabChange} />}
              {activeTab === 'post-job' && <EmployerPostJob profile={profile} refreshData={refreshJobsAndStats} setActiveTab={handleTabChange} />}
              {activeTab === 'jobs' && <EmployerMyJobs jobs={jobs} refreshData={refreshJobsAndStats} />}
              {activeTab === 'applications' && profile && <EmployerApplications profile={profile} refreshStats={refreshJobsAndStats} />}
              {activeTab === 'profile' && profile && <EmployerProfile profile={profile} refreshData={refreshJobsAndStats} />}
              {activeTab === 'settings' && profile && <EmployerAccountSettings profile={profile} />}
              {activeTab === 'employer-policy' && <EmployerPolicy onBack={() => handleTabChange('overview')} />}
              {activeTab === 'employer-terms' && <EmployerTerms onBack={() => handleTabChange('overview')} />}
              {activeTab === 'employer-contact' && (
                <EmployerContact
                  onBack={() => handleTabChange('overview')}
                  profile={profile}
                />
              )}
            </div>
          </div>
        </main>
      </div>

      <div className={`transition-all duration-300 ease-in-out ${showDesktopSidebar ? 'md:ml-72' : 'md:ml-20'}`}>
        <EmployerFooter activeTab={activeTab} setActiveTab={handleTabChange} />
      </div>

    </div>
  );
}