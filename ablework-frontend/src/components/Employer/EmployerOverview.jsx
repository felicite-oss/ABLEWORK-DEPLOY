import React, { useContext, useState, useEffect } from 'react';
import { AccessibilityContext } from '../../context/AccessibilityContext';
import { useColorPalette } from '../../context/ColorPaletteContext';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import API_BASE_URL from '../../../config';

const mockChartData = [
  { name: 'Mon', applications: 4 },
  { name: 'Tue', applications: 7 },
  { name: 'Wed', applications: 2 },
  { name: 'Thu', applications: 12 },
  { name: 'Fri', applications: 8 },
  { name: 'Sat', applications: 3 },
  { name: 'Sun', applications: 9 },
];

const mockDisabilityData = [
  { name: 'Motor & Neuromuscular', value: 30, color: 'var(--color-accent)' },
  { name: 'Vision Impairments',     value: 25, color: 'var(--color-primary)' },
  { name: 'Hearing & Speech',       value: 20, color: 'color-mix(in srgb, var(--color-accent) 60%, var(--color-primary))' },
  { name: 'Amputation',             value: 10, color: 'color-mix(in srgb, var(--color-accent) 75%, var(--color-background))' },
  { name: 'Polio',                  value: 10, color: 'color-mix(in srgb, var(--color-primary) 65%, var(--color-accent))' },
  { name: 'Deafblindness',          value: 5,  color: 'color-mix(in srgb, var(--color-primary) 40%, var(--color-background))' },
];

const getLogoUrl = (logoPath) => {
  if (!logoPath) return '';
  const cleanPath = String(logoPath).trim();
  if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
    return cleanPath;
  }
  const strippedPath = cleanPath.replace(/^\/+/, '').replace(/\\/g, '/');
  return `${API_BASE_URL}/uploads/${strippedPath}`;
};

export default function EmployerOverview({ profile, stats, setActiveTab }) {
  const { mode } = useContext(AccessibilityContext);
  const { paletteKey } = useColorPalette();
  const isContrast = mode && typeof mode === 'string' && mode.toLowerCase().includes('contrast');
  const isDarkMode = mode && typeof mode === 'string' && (mode.toLowerCase().includes('dark') || mode.toLowerCase().includes('comfort'));
  const isHighContrastOrDarkComfort = paletteKey === 'highContrast' || paletteKey === 'darkComfort';

  const [analyticsExpanded, setAnalyticsExpanded] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setAnalyticsExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (analyticsExpanded) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [analyticsExpanded]);

  const renderChart = (expanded = false) => (
    <>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0 mb-1">
        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-[var(--color-accent)] border-2 border-[var(--color-accent)]/40 shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent)_35%,transparent)]"
            style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 30%, transparent), var(--color-background))' }}
          >
            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <h3 className="text-base sm:text-lg font-black text-[var(--color-primary)]">Application Trends</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] sm:text-xs font-black text-[var(--color-accent)] bg-[var(--color-accentSoft)] border-2 border-[var(--color-accent)]/40 px-2 sm:px-3 py-1 rounded-full shadow-[0_0_12px_-4px_color-mix(in_srgb,var(--color-accent)_50%,transparent)]">
            Weekly Report
          </span>
          <button
            type="button"
            onClick={() => setAnalyticsExpanded(prev => !prev)}
            aria-label={analyticsExpanded ? 'Exit fullscreen analytics' : 'Expand analytics to fullscreen'}
            title={analyticsExpanded ? 'Exit fullscreen' : 'Expand analytics'}
            className="relative flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-full bg-[var(--color-background)] border-2 border-[var(--color-accent)]/40 shadow-[0_0_16px_-4px_color-mix(in_srgb,var(--color-accent)_45%,transparent)] hover:border-[var(--color-accent)] hover:shadow-[0_0_22px_-2px_color-mix(in_srgb,var(--color-accent)_65%,transparent)] transition-all cursor-pointer"
          >
            <span
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-[var(--color-accent)] border border-[var(--color-accent)]/50 shrink-0"
              style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 30%, transparent), var(--color-background))' }}
            >
              {analyticsExpanded ? (
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              )}
            </span>
            <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-[var(--color-accent)] whitespace-nowrap">
              {analyticsExpanded ? 'Exit' : 'Expand'}
            </span>
          </button>
        </div>
      </div>
      <p className="text-[10px] sm:text-sm font-bold text-[var(--color-textMuted)] mb-4 sm:mb-6">
        Volume of candidate applications received over the last 7 days.
      </p>

      <div
        className={`flex-1 w-full ${expanded ? 'h-[calc(100vh-200px)]' : 'h-full'} min-h-[180px] sm:min-h-[200px]`}
        role="img"
        aria-label="Bar chart showing application trends for the last 7 days."
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={stats.chartData || mockChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-primary)" strokeOpacity={0.15} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: expanded ? 14 : 11, fill: 'var(--color-primary)', fontWeight: 'bold' }}
              axisLine={false}
              tickLine={false}
              dy={10}
            />
            <YAxis
              tick={{ fontSize: expanded ? 14 : 11, fill: 'var(--color-primary)', fontWeight: 'bold' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-accent)', opacity: 0.12 }}
              contentStyle={{
                borderRadius: '14px',
                border: '2px solid var(--color-accent)',
                boxShadow: '0 10px 30px -10px color-mix(in srgb, var(--color-accent) 45%, transparent)',
                backgroundColor: 'var(--color-surface)',
                color: 'var(--color-primary)',
                fontWeight: 'bold',
                fontSize: expanded ? '16px' : '12px'
              }}
            />
            <Bar
              dataKey="applications"
              fill="var(--color-accent)"
              radius={[8, 8, 0, 0]}
              barSize={expanded ? 60 : 28}
              animationDuration={1500}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );

  return (
    <div className="animate-fadeIn max-w-9xl mx-auto pb-6 sm:pb-10 px-1 sm:px-0">

      {/* ============ HEADER BANNER ============ */}
      <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-3 sm:gap-4 mb-6 sm:mb-8 p-4 sm:p-6 rounded-2xl overflow-hidden bg-[var(--color-background)] border-2 border-[var(--color-accent)]/30 shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--color-accent)_35%,transparent)]">
        <div
          className="absolute top-0 right-0 w-40 h-40 rounded-bl-full pointer-events-none"
          style={{ background: 'radial-gradient(circle at top right, color-mix(in srgb, var(--color-accent) 25%, transparent), transparent 70%)' }}
        ></div>

        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2">
            <span
              className="text-[10px] sm:text-xs font-black px-3 py-1 rounded-full uppercase tracking-[0.15em] text-[var(--color-background)] border-2 border-[var(--color-accent)]/60 shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent)_45%,transparent)]"
              style={{ background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }}
            >
              Employer Hub
            </span>
            <span className="text-[10px] sm:text-xs font-black text-[var(--color-accent)] bg-[var(--color-surface)] border-2 border-[var(--color-accent)]/45 px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-[0_0_14px_color-mix(in_srgb,var(--color-accent)_30%,transparent)]">
              <span className="w-2 h-2 rounded-full bg-[var(--color-accent)] animate-pulse shadow-[0_0_8px_var(--color-accent)]"></span>
              Live System
            </span>
          </div>

          <div className="flex items-center gap-3 mb-1">
            {profile?.company_logo && !imageError ? (
              <img
                src={getLogoUrl(profile.company_logo)}
                alt={`${profile.company_name} logo`}
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg object-cover border-2 border-[var(--color-accent)]/50 bg-[var(--color-surface)] shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent)_45%,transparent)]"
                onError={() => setImageError(true)}
              />
            ) : (
              <div
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg text-[var(--color-background)] flex items-center justify-center font-black text-lg border-2 border-[var(--color-accent)]/40 shadow-[0_0_22px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]"
                style={{ background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }}
              >
                {profile?.company_name?.[0]?.toUpperCase() || 'E'}
              </div>
            )}

            <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-[var(--color-primary)]">
              Dashboard Overview
            </h1>
          </div>
          <p className="text-xs sm:text-sm font-bold text-[var(--color-textMuted)] mt-0.5">
            Real-time statistics, geofenced recruitment zone, and candidate pipelines for{' '}
            <span className="font-black text-[var(--color-accent)]">{profile.company_name}</span>.
          </p>
        </div>
      </div>

      {/* ============ MAIN GRID: STATS + CHART ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">

        {/* --- STAT CARDS --- */}
        <div className="lg:col-span-1 grid grid-cols-3 gap-2 sm:gap-4 lg:flex lg:flex-col lg:gap-6">

          {/* Active Postings */}
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('jobs')}
            aria-label={`Active Postings, ${stats.activeJobs}. Click to view your job listings.`}
            className="text-left relative overflow-hidden p-2 sm:p-6 rounded-xl sm:rounded-2xl bg-[var(--color-background)] border-2 border-[var(--color-accent)]/30 shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--color-accent)_25%,transparent)] hover:shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--color-accent)_55%,transparent)] hover:-translate-y-0.5 flex flex-col lg:flex-row items-center justify-between group transition-all duration-300 cursor-pointer"
          >
            <div
              className="absolute top-0 right-0 w-16 sm:w-32 h-16 sm:h-32 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"
              style={{ background: 'radial-gradient(circle at top right, color-mix(in srgb, var(--color-accent) 25%, transparent), transparent 70%)' }}
            ></div>
            <div className="flex flex-col lg:flex-row items-center gap-1.5 sm:gap-4 relative z-10 w-full">
              <div
                className="w-7 h-7 sm:w-16 sm:h-16 rounded-md sm:rounded-lg flex items-center justify-center group-hover:rotate-6 transition-transform shrink-0 text-[var(--color-accent)] border-2 border-[var(--color-accent)]/40 shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent)_30%,transparent)]"
                style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 25%, transparent), var(--color-background))' }}
              >
                <svg className="w-3.5 h-3.5 sm:w-8 sm:h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              </div>
              <div className="text-center lg:text-left flex-1 min-w-0">
                <div className="flex items-center justify-center lg:justify-start gap-1.5 mb-0.5 sm:mb-1">
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--color-accent)] shadow-[0_0_6px_var(--color-accent)]"></span>
                  <p className="text-[7px] sm:text-xs font-black tracking-[0.15em] text-[var(--color-textMuted)] uppercase leading-tight truncate">
                    Active Postings
                  </p>
                </div>
                <p className="text-base sm:text-4xl font-black tracking-tight text-[var(--color-accent)] font-['JetBrains_Mono',monospace] drop-shadow-[0_0_12px_color-mix(in_srgb,var(--color-accent)_45%,transparent)]">
                  {stats.activeJobs}
                </p>
              </div>
            </div>
          </button>

          {/* Pending Review */}
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('applications')}
            aria-label={`Pending Review, ${stats.pendingApps}. Click to view applications.`}
            className="text-left relative overflow-hidden p-2 sm:p-6 rounded-xl sm:rounded-2xl bg-[var(--color-background)] border-2 border-[var(--color-accent)]/30 shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--color-accent)_25%,transparent)] hover:shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--color-accent)_55%,transparent)] hover:-translate-y-0.5 flex flex-col lg:flex-row items-center justify-between group transition-all duration-300 cursor-pointer"
          >
            <div
              className="absolute top-0 right-0 w-16 sm:w-32 h-16 sm:h-32 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"
              style={{ background: 'radial-gradient(circle at top right, color-mix(in srgb, var(--color-accent) 25%, transparent), transparent 70%)' }}
            ></div>
            <div className="flex flex-col lg:flex-row items-center gap-1.5 sm:gap-4 relative z-10 w-full">
              <div
                className="w-7 h-7 sm:w-16 sm:h-16 rounded-md sm:rounded-lg flex items-center justify-center group-hover:rotate-6 transition-transform shrink-0 text-[var(--color-accent)] border-2 border-[var(--color-accent)]/40 shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent)_30%,transparent)]"
                style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 25%, transparent), var(--color-background))' }}
              >
                <svg className="w-3.5 h-3.5 sm:w-8 sm:h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="text-center lg:text-left flex-1 min-w-0">
                <div className="flex items-center justify-center lg:justify-start gap-1.5 mb-0.5 sm:mb-1">
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--color-accent)] shadow-[0_0_6px_var(--color-accent)]"></span>
                  <p className="text-[7px] sm:text-xs font-black tracking-[0.15em] text-[var(--color-textMuted)] uppercase leading-tight truncate">
                    Pending Review
                  </p>
                </div>
                <p className="text-base sm:text-4xl font-black tracking-tight text-[var(--color-primary)] font-['JetBrains_Mono',monospace]">
                  {stats.pendingApps}
                </p>
              </div>
            </div>
          </button>

          {/* Shortlisted */}
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('applications')}
            aria-label={`Shortlisted, ${stats.shortlistedApps}. Click to view applications.`}
            className="text-left relative overflow-hidden p-2 sm:p-6 rounded-xl sm:rounded-2xl bg-[var(--color-background)] border-2 border-[var(--color-accent)]/30 shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--color-accent)_25%,transparent)] hover:shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--color-accent)_55%,transparent)] hover:-translate-y-0.5 flex flex-col lg:flex-row items-center justify-between group transition-all duration-300 cursor-pointer"
          >
            <div
              className="absolute top-0 right-0 w-16 sm:w-32 h-16 sm:h-32 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"
              style={{ background: 'radial-gradient(circle at top right, color-mix(in srgb, var(--color-accent) 25%, transparent), transparent 70%)' }}
            ></div>
            <div className="flex flex-col lg:flex-row items-center gap-1.5 sm:gap-4 relative z-10 w-full">
              <div
                className="w-7 h-7 sm:w-16 sm:h-16 rounded-md sm:rounded-lg flex items-center justify-center group-hover:rotate-6 transition-transform shrink-0 text-[var(--color-accent)] border-2 border-[var(--color-accent)]/40 shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent)_30%,transparent)]"
                style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 25%, transparent), var(--color-background))' }}
              >
                <svg className="w-3.5 h-3.5 sm:w-8 sm:h-8" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </div>
              <div className="text-center lg:text-left flex-1 min-w-0">
                <div className="flex items-center justify-center lg:justify-start gap-1.5 mb-0.5 sm:mb-1">
                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[var(--color-accent)] shadow-[0_0_6px_var(--color-accent)]"></span>
                  <p className="text-[7px] sm:text-xs font-black tracking-[0.15em] text-[var(--color-textMuted)] uppercase leading-tight truncate">
                    Shortlisted
                  </p>
                </div>
                <p className="text-base sm:text-4xl font-black tracking-tight text-[var(--color-accent)] font-['JetBrains_Mono',monospace] drop-shadow-[0_0_12px_color-mix(in_srgb,var(--color-accent)_45%,transparent)]">
                  {stats.shortlistedApps}
                </p>
              </div>
            </div>
          </button>

        </div>

        {/* --- TREND CHART CARD --- */}
        <div className="lg:col-span-2">
          <div className="p-4 sm:p-8 rounded-xl sm:rounded-2xl bg-[var(--color-background)] border-2 border-[var(--color-accent)]/35 shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--color-accent)_35%,transparent)] flex flex-col h-[380px] sm:h-full min-h-[380px] relative">
            {renderChart(false)}
          </div>
        </div>

      </div>

      {/* ============ DISABILITY BREAKDOWN ============ */}
      <div className="mt-4 sm:mt-6 p-4 sm:p-8 rounded-xl sm:rounded-2xl bg-[var(--color-background)] border-2 border-[var(--color-accent)]/35 shadow-[0_10px_30px_-10px_color-mix(in_srgb,var(--color-accent)_35%,transparent)] flex flex-col h-auto">

        {/* Header */}
        <div className="flex items-center justify-between gap-2 sm:gap-2.5 mb-1 w-full">
          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-[var(--color-accent)] border-2 border-[var(--color-accent)]/40 shadow-[0_0_18px_color-mix(in_srgb,var(--color-accent)_35%,transparent)]"
              style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 30%, transparent), var(--color-background))' }}
            >
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
              </svg>
            </div>
            <h3 className="text-base sm:text-lg font-black text-[var(--color-primary)]">Applicant Disability Breakdown</h3>
          </div>
          <span className="text-[10px] sm:text-xs font-black text-[var(--color-accent)] bg-[var(--color-accentSoft)] border-2 border-[var(--color-accent)]/40 px-3 py-1 rounded-full whitespace-nowrap shadow-[0_0_12px_-4px_color-mix(in_srgb,var(--color-accent)_50%,transparent)]">
            Monthly
          </span>
        </div>
        <p className="text-[10px] sm:text-sm font-bold text-[var(--color-textMuted)] mb-6">
          Percentage breakdown of applicant demographics for this month.
        </p>

        {(() => {
          const liveDisabilityData = stats?.disabilityData || mockDisabilityData;
          const activePieSlices = liveDisabilityData.filter(d => d.value > 0);
          const hasData = activePieSlices.length > 0;
          const topCategory = liveDisabilityData[0];

          return (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-12 items-center w-full">

                {/* Pie chart */}
                <div
                  className="w-full h-[360px] sm:h-[450px] relative flex items-center justify-center"
                  role="img"
                  aria-label="Pie chart showing the monthly percentage breakdown of applicant disabilities."
                >
                  {hasData ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={activePieSlices}
                          cx="50%"
                          cy="50%"
                          outerRadius={165}
                          dataKey="value"
                          stroke="var(--color-background)"
                          strokeWidth={4}
                        >
                          {activePieSlices.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color || 'var(--color-accent)'} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value, name, props) => [
                            `${value}% (${props.payload.count || 0} applicant${props.payload.count === 1 ? '' : 's'})`,
                            name
                          ]}
                          contentStyle={{
                            borderRadius: '14px',
                            border: '2px solid var(--color-accent)',
                            boxShadow: '0 10px 30px -10px color-mix(in srgb, var(--color-accent) 45%, transparent)',
                            backgroundColor: 'var(--color-surface)',
                            color: 'var(--color-primary)',
                            fontWeight: 'bold',
                            fontSize: '14px'
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="w-64 h-64 sm:w-80 sm:h-80 rounded-full border-4 border-dashed border-[var(--color-accent)]/30 flex flex-col items-center justify-center p-6 text-center text-[var(--color-textMuted)]">
                      <svg className="w-10 h-10 mb-2 opacity-50" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                      </svg>
                      <p className="text-xs sm:text-sm font-black uppercase tracking-wider text-[var(--color-primary)]">No Applicant Data Yet</p>
                      <p className="text-[10px] sm:text-xs font-bold mt-1">
                        Demographics will appear here once candidates apply to your job postings.
                      </p>
                    </div>
                  )}
                </div>

                {/* Progress bars + insight */}
                <div className="flex flex-col gap-5 w-full">

                  <div className="flex flex-col gap-4">
                    {liveDisabilityData.map((item, index) => (
                      <div key={index} className="w-full">
                        <div className="flex justify-between items-center mb-1.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: item.color, boxShadow: `0 0 8px ${item.color}` }}
                            ></span>
                            <span className="text-sm font-black text-[var(--color-primary)]">{item.name}</span>
                          </div>
                          <span className="text-sm font-black text-[var(--color-accent)] font-['JetBrains_Mono',monospace]">
                            {item.value}%
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full overflow-hidden bg-[color-mix(in_srgb,var(--color-primary)_15%,transparent)]">
                          <div
                            className="h-full rounded-full transition-all duration-1000 ease-out"
                            style={{
                              width: `${item.value}%`,
                              backgroundColor: item.color,
                              boxShadow: `0 0 10px ${item.color}`
                            }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-2 p-4 rounded-xl border-2 flex items-start gap-3 bg-[var(--color-accentSoft)] border-[var(--color-accent)]/50 shadow-[0_0_20px_-8px_color-mix(in_srgb,var(--color-accent)_50%,transparent)]">
                    <div
                      className="p-2 rounded-lg shrink-0 text-[var(--color-background)] shadow-[0_0_14px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]"
                      style={{ background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-[var(--color-primary)]">Key Insight</h4>
                      {hasData ? (
                        <p className="text-xs font-bold mt-1 leading-relaxed text-[var(--color-textMuted)]">
                          The majority of your applicants identify with{' '}
                          <span className="font-black text-[var(--color-accent)] underline decoration-2 underline-offset-2 decoration-[var(--color-accent)]">
                            {topCategory?.name}
                          </span>{' '}
                          disabilities ({topCategory?.value}%).
                        </p>
                      ) : (
                        <p className="text-xs font-bold mt-1 leading-relaxed text-[var(--color-textSubtle)]">
                          No applications received yet. Post an inclusive job opening to start gathering candidate demographic insights!
                        </p>
                      )}
                    </div>
                  </div>

                </div>
              </div>

              {/* Horizontal bar chart */}
              <div className="mt-8 pt-6 border-t-2 border-dashed w-full border-[var(--color-accent)]/25">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-sm sm:text-base font-black text-[var(--color-primary)]">
                    Detailed Percentage Distribution
                  </h4>
                </div>

                <div
                  className="w-full h-[300px] sm:h-[350px]"
                  role="img"
                  aria-label="Horizontal bar chart showing the exact percentages of each disability category."
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={liveDisabilityData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--color-primary)" strokeOpacity={0.15} />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: 'var(--color-primary)', fontWeight: 'bold' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val) => `${val}%`}
                      />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={130}
                        tick={{ fontSize: 10, fill: 'var(--color-primary)', fontWeight: 'bold' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'var(--color-accent)', opacity: 0.12 }}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '2px solid var(--color-accent)',
                          boxShadow: '0 10px 30px -10px color-mix(in srgb, var(--color-accent) 45%, transparent)',
                          backgroundColor: 'var(--color-surface)',
                          color: 'var(--color-primary)',
                          fontWeight: 'bold',
                          fontSize: '12px'
                        }}
                        formatter={(value, name, props) => [
                          `${value}% (${props.payload.count || 0} applicants)`,
                          props.payload.name
                        ]}
                      />
                      <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={20} animationDuration={1500}>
                        {liveDisabilityData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color || 'var(--color-accent)'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          );
        })()}

      </div>

      {/* ============ FULLSCREEN OVERLAY ============ */}
      {analyticsExpanded && (
        <div className="fixed inset-0 z-[9999] bg-[var(--color-background)]">
          <div className="w-full h-full p-4 sm:p-8 bg-[var(--color-background)] flex flex-col">
            {renderChart(true)}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   ACCESSIBILITY TOOLBAR (gamified)
   ============================================================ */
export function AccessibilityToolbar() {
  const { mode, setMode } = useContext(AccessibilityContext);
  const [isOpen, setIsOpen] = useState(false);
  const [fontSize, setFontSize] = useState('normal');

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('high-contrast', 'standard');
    if (mode === 'High Contrast') {
      root.classList.add('high-contrast');
    } else {
      root.classList.add('standard');
    }
  }, [mode]);

  const handleFontSizeChange = (size) => {
    setFontSize(size);
    const root = document.documentElement;
    root.classList.remove('font-normal', 'font-large', 'font-xlarge');
    root.classList.add(`font-${size}`);
  };

  const handleThemeChange = (newMode) => {
    setMode(newMode);
  };

  return (
    <div className="fixed bottom-6 left-4 sm:left-6 z-[9999] flex flex-col items-start">
      {isOpen && (
        <div
          className="mb-3 w-[calc(100vw-2rem)] max-w-72 sm:w-72 bg-[var(--color-surface)] backdrop-blur-xl border-2 border-[var(--color-accent)]/50 rounded-2xl shadow-[0_10px_40px_-10px_color-mix(in_srgb,var(--color-accent)_55%,transparent)] p-4 flex flex-col gap-4 text-[var(--color-primary)]"
          role="region"
          aria-label="Accessibility Control Panel"
        >
          <div className="flex justify-between items-center border-b-2 border-[var(--color-accent)]/30 pb-2">
            <h3 className="font-black text-sm tracking-[0.15em] uppercase text-[var(--color-accent)]">
              Accessibility Controls
            </h3>
            <button
              onClick={() => setIsOpen(false)}
              className="w-7 h-7 rounded-lg border-2 border-[var(--color-accent)]/40 text-[var(--color-accent)] hover:border-[var(--color-accent)] font-black text-lg flex items-center justify-center cursor-pointer transition-all"
              aria-label="Close accessibility menu"
            >
              &times;
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-[var(--color-textSubtle)]">Display Theme</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleThemeChange('Standard')}
                className={`py-2 text-xs font-black rounded-lg border-2 transition-all cursor-pointer ${
                  mode === 'Standard'
                    ? 'text-[var(--color-background)] border-[var(--color-accent)] shadow-[0_0_16px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]'
                    : 'bg-[var(--color-accentSoft)] text-[var(--color-accent)] border-[var(--color-accent)]/30 hover:border-[var(--color-accent)]'
                }`}
                style={mode === 'Standard'
                  ? { background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }
                  : undefined}
                aria-label="Standard Mode"
              >
                Standard
              </button>
              <button
                onClick={() => handleThemeChange('High Contrast')}
                className={`py-2 text-xs font-black rounded-lg border-2 transition-all cursor-pointer ${
                  mode === 'High Contrast'
                    ? 'text-[var(--color-background)] border-[var(--color-accent)] shadow-[0_0_16px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]'
                    : 'bg-[var(--color-accentSoft)] text-[var(--color-accent)] border-[var(--color-accent)]/30 hover:border-[var(--color-accent)]'
                }`}
                style={mode === 'High Contrast'
                  ? { background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }
                  : undefined}
                aria-label="High Contrast Mode"
              >
                Contrast
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-black uppercase tracking-wider text-[var(--color-textSubtle)]">Font Size Adjustment</span>
            <div className="grid grid-cols-3 gap-1.5">
              {['normal', 'large', 'xlarge'].map((size) => (
                <button
                  key={size}
                  onClick={() => handleFontSizeChange(size)}
                  className={`py-1.5 font-black rounded-lg border-2 transition-all cursor-pointer flex items-center justify-center ${
                    size === 'normal' ? 'text-xs' : 'text-sm'
                  } ${
                    fontSize === size
                      ? 'text-[var(--color-background)] border-[var(--color-accent)] shadow-[0_0_16px_color-mix(in_srgb,var(--color-accent)_55%,transparent)]'
                      : 'bg-[var(--color-accentSoft)] text-[var(--color-accent)] border-[var(--color-accent)]/30 hover:border-[var(--color-accent)]'
                  }`}
                  style={fontSize === size
                    ? { background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }
                    : undefined}
                  aria-label={
                    size === 'normal' ? 'Normal Font Size' :
                    size === 'large' ? 'Large Font Size' : 'Extra Large Font Size'
                  }
                >
                  {size === 'normal' ? 'A' : size === 'large' ? 'A+' : 'A++'}
                </button>
              ))}
            </div>
          </div>

        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-4 rounded-2xl text-[var(--color-background)] shadow-[0_0_28px_color-mix(in_srgb,var(--color-accent)_65%,transparent)] flex items-center justify-center transition-transform hover:scale-110 border-[3px] border-[var(--color-accent)]/40 cursor-pointer"
        style={{ background: 'linear-gradient(to bottom right, var(--color-accent), color-mix(in srgb, var(--color-accent) 60%, var(--color-primary)))' }}
        aria-label="Open Accessibility Menu"
        aria-expanded={isOpen}
      >
        <span className="absolute inset-0 rounded-2xl bg-[var(--color-accent)] opacity-40 animate-ping pointer-events-none"></span>
        <svg xmlns="http://www.w3.org/2000/svg" className="relative h-7 w-7" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="4" r="2" />
          <path d="M19 13h-2v-3c0-1.1-.9-2-2-2h-3.5c-.3-.6-.9-1-1.5-1h-2c-1.1 0-2 .9-2 2v5c0 1.1.9 2 2 2h2v4h2v-4h1v4h2v-5.5c0-.8-.7-1.5-1.5-1.5z" />
        </svg>
      </button>

    </div>
  );
}