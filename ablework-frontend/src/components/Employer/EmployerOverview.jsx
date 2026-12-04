import React, { useContext, useState, useEffect } from 'react';
import { AccessibilityContext } from '../../context/AccessibilityContext';
import { useColorPalette } from '../../context/ColorPaletteContext';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  ReferenceLine,
} from 'recharts';
import API_BASE_URL from '../../../config';

/* ============================================================================
   GAME PALETTE  —  STRICTLY  #03045E  /  #2C7FFF  /  #F4F4F4
   Everything below is one of those three colors, or a blend of them.
   ============================================================================ */
const NAVY = '#03045E';
const BLUE = '#2C7FFF';
const LIGHT = '#F4F4F4';

// Ramp built ONLY from the three approved colors
const GAME_COLORS = [NAVY, '#1E54C7', BLUE, '#68A2FC', '#9ABFF9', '#C2D7F7'];

const XP_PER_LEVEL = 500;
const RANKS = [
  'Rookie Recruiter',
  'Talent Scout',
  'Hiring Hero',
  'Recruitment Ranger',
  'Employer Legend',
];

/* ============================================================================
   MOCK DATA
   ============================================================================ */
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
  { name: 'Motor & Neuromuscular', value: 30 },
  { name: 'Vision Impairments', value: 25 },
  { name: 'Hearing & Speech', value: 20 },
  { name: 'Amputation', value: 10 },
  { name: 'Polio', value: 10 },
  { name: 'Deafblindness', value: 5 },
];

const getLogoUrl = (logoPath) => {
  if (!logoPath) return '';

  // 1. Trim any hidden whitespace
  const cleanPath = String(logoPath).trim();

  // 2. If it's a Cloudinary/external URL, return it as-is
  if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
    return cleanPath;
  }

  // 3. Fallback for relative paths (if you ever store them locally)
  const strippedPath = cleanPath.replace(/^\/+/, '').replace(/\\/g, '/');
  return `${API_BASE_URL}/uploads/${strippedPath}`;
};

/* ============================================================================
   SMALL GAME UI PRIMITIVES
   ============================================================================ */

/** Chunky striped XP / progress bar */
function GameBar({ pct, isDark, height = 'h-3' }) {
  const safe = Math.max(0, Math.min(100, Math.round(pct || 0)));
  return (
    <div
      className={`w-full ${height} rounded-full overflow-hidden border-2 ${
        isDark ? 'border-[#F4F4F4] bg-[#03045E]' : 'border-[#03045E] bg-[#F4F4F4]'
      }`}
    >
      <div
        className="h-full rounded-full transition-all duration-1000 ease-out"
        style={{
          width: `${safe}%`,
          backgroundImage: `repeating-linear-gradient(45deg, ${BLUE} 0 8px, #1E54C7 8px 16px)`,
        }}
      />
    </div>
  );
}

/** Achievement medal */
function AchievementBadge({ label, unlocked, isDark, children }) {
  return (
    <div
      className={`flex flex-col items-center gap-1.5 min-w-[68px] transition-all duration-300 ${
        unlocked ? '' : 'opacity-40'
      }`}
    >
      <div
        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl border-4 flex items-center justify-center ${
          isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
        } ${
          unlocked
            ? 'bg-[#2C7FFF] text-[#F4F4F4]'
            : isDark
            ? 'bg-[#03045E] text-[#F4F4F4]'
            : 'bg-[#F4F4F4] text-[#03045E]'
        }`}
        style={unlocked ? { boxShadow: `3px 3px 0 0 ${isDark ? LIGHT : NAVY}` } : undefined}
      >
        {unlocked ? (
          children
        ) : (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
        )}
      </div>
      <span className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-center leading-tight">
        {label}
      </span>
    </div>
  );
}

/* ============================================================================
   MAIN COMPONENT
   ============================================================================ */
export default function EmployerOverview({ profile, stats = {}, setActiveTab }) {
  const { mode } = useContext(AccessibilityContext);
  const { paletteKey } = useColorPalette();
  const isContrast =
    mode && typeof mode === 'string' && mode.toLowerCase().includes('contrast');
  const isDarkMode =
    mode &&
    typeof mode === 'string' &&
    (mode.toLowerCase().includes('dark') || mode.toLowerCase().includes('comfort'));
  const isDark = isContrast || isDarkMode;
  const isHighContrastOrDarkComfort =
    paletteKey === 'highContrast' || paletteKey === 'darkComfort';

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
    return () => {
      document.body.style.overflow = '';
    };
  }, [analyticsExpanded]);

  /* ---------------- GAME STATE DERIVED FROM REAL STATS ---------------- */
  const activeJobs = Number(stats?.activeJobs) || 0;
  const pendingApps = Number(stats?.pendingApps) || 0;
  const shortlistedApps = Number(stats?.shortlistedApps) || 0;

  const xp = pendingApps * 10 + shortlistedApps * 25 + activeJobs * 50;
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const xpInLevel = xp % XP_PER_LEVEL;
  const xpPct = (xpInLevel / XP_PER_LEVEL) * 100;
  const rank = RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 2))];

  const chartData = stats.chartData || mockChartData;
  const weeklyTotal = chartData.reduce((s, d) => s + (Number(d.applications) || 0), 0);
  const dailyGoal = Math.max(
    5,
    Math.round(chartData.reduce((s, d) => s + (Number(d.applications) || 0), 0) / 7) + 2
  );

  /* ---------------- SHARED CLASS TOKENS ---------------- */
  const CARD = `relative rounded-3xl border-4 transition-all duration-300 ${
    isDark
      ? 'bg-[#03045E] border-[#F4F4F4] text-[#F4F4F4] shadow-[6px_6px_0_0_#F4F4F4]'
      : 'bg-[#F4F4F4] border-[#03045E] text-[#03045E] shadow-[6px_6px_0_0_#03045E]'
  }`;

  const CARD_HOVER = `hover:-translate-y-1 hover:shadow-[9px_9px_0_0_#2C7FFF] active:translate-y-0 active:shadow-[4px_4px_0_0_#2C7FFF]`;

  const INK = isDark ? '#F4F4F4' : '#03045E';
  const PAPER = isDark ? '#03045E' : '#F4F4F4';

  /* ---------------- CHART RENDERER (normal + fullscreen) ---------------- */
  const renderChart = (expanded = false) => (
    <>
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center border-4 shrink-0"
            style={{
              borderColor: INK,
              backgroundColor: BLUE,
              color: LIGHT,
              boxShadow: `3px 3px 0 0 ${INK}`,
            }}
          >
            <svg
              className="w-4 h-4 sm:w-5 sm:h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
              />
            </svg>
          </div>
          <div>
            <h3 className="text-base sm:text-xl font-black uppercase tracking-wide leading-none">
              Application Arena
            </h3>
            <p className="text-[10px] sm:text-xs font-bold mt-1 opacity-70">
              {weeklyTotal} applications looted this week
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <span
            className={`text-[9px] sm:text-[11px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border-2 ${
              isDark ? 'border-[#F4F4F4] text-[#F4F4F4]' : 'border-[#03045E] text-[#03045E]'
            }`}
          >
            Weekly Quest
          </span>
          <button
            type="button"
            onClick={() => setAnalyticsExpanded((prev) => !prev)}
            aria-label={analyticsExpanded ? 'Exit fullscreen analytics' : 'Expand analytics to fullscreen'}
            title={analyticsExpanded ? 'Exit fullscreen' : 'Expand analytics'}
            className={`flex items-center gap-1.5 pl-1.5 pr-3 py-1.5 rounded-full border-4 cursor-pointer transition-all duration-200 ${
              isDark
                ? 'border-[#F4F4F4] bg-[#03045E] text-[#F4F4F4] shadow-[3px_3px_0_0_#F4F4F4] hover:shadow-[5px_5px_0_0_#2C7FFF] hover:-translate-y-0.5'
                : 'border-[#03045E] bg-[#F4F4F4] text-[#03045E] shadow-[3px_3px_0_0_#03045E] hover:shadow-[5px_5px_0_0_#2C7FFF] hover:-translate-y-0.5'
            }`}
          >
            <span
              className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 border-2"
              style={{ backgroundColor: BLUE, borderColor: INK, color: LIGHT }}
            >
              {analyticsExpanded ? (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
                  />
                </svg>
              )}
            </span>
            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest whitespace-nowrap">
              {analyticsExpanded ? 'Exit' : 'Expand'}
            </span>
          </button>
        </div>
      </div>

      <p className="text-[10px] sm:text-sm font-bold mb-4 opacity-70">
        Volume of candidate applications received over the last 7 days.
      </p>

      <div
        className={`flex-1 w-full ${expanded ? 'h-[calc(100vh-220px)]' : 'h-full'} min-h-[180px] sm:min-h-[200px]`}
        role="img"
        aria-label="Bar chart showing application trends for the last 7 days. The chart displays the volume of candidate applications received over the last week."
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 20, right: 10, left: -25, bottom: 0 }}>
            <CartesianGrid
              strokeDasharray="6 6"
              vertical={false}
              stroke={isDark ? LIGHT : NAVY}
              strokeOpacity={0.2}
            />
            <XAxis
              dataKey="name"
              tick={{
                fontSize: expanded ? 14 : 10,
                fill: INK,
                fontWeight: '900',
              }}
              axisLine={false}
              tickLine={false}
              dy={10}
            />
            <YAxis
              tick={{
                fontSize: expanded ? 14 : 10,
                fill: INK,
                fontWeight: '900',
              }}
              axisLine={false}
              tickLine={false}
            />
            <ReferenceLine
              y={dailyGoal}
              stroke={isDark ? LIGHT : NAVY}
              strokeDasharray="8 6"
              strokeWidth={2.5}
              label={{
                value: 'DAILY GOAL',
                position: 'insideTopRight',
                fill: INK,
                fontSize: expanded ? 13 : 10,
                fontWeight: 900,
              }}
            />
            <Tooltip
              cursor={{ fill: BLUE, opacity: 0.12 }}
              contentStyle={{
                borderRadius: '16px',
                border: `3px solid ${INK}`,
                boxShadow: `5px 5px 0 0 ${BLUE}`,
                backgroundColor: PAPER,
                color: INK,
                fontWeight: '900',
                fontSize: expanded ? '16px' : '12px',
              }}
            />
            <Bar
              dataKey="applications"
              fill={BLUE}
              stroke={INK}
              strokeWidth={expanded ? 3 : 2}
              radius={[8, 8, 0, 0]}
              barSize={expanded ? 60 : 26}
              animationDuration={1500}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );

  /* ======================= RENDER ======================= */
  return (
    <div
      className="animate-fadeIn max-w-9xl mx-auto pb-6 sm:pb-10 px-1 sm:px-0"
      style={{
        backgroundImage: `radial-gradient(${isDark ? 'rgba(244,244,244,0.16)' : 'rgba(3,4,94,0.14)'} 1.5px, transparent 1.5px)`,
        backgroundSize: '22px 22px',
      }}
    >
      {/* ============================================================
          PLAYER CARD (HEADER)
          ============================================================ */}
      <div className={`${CARD} p-4 sm:p-6 mb-5 sm:mb-7 overflow-hidden`}>
        {/* Decorative corner blobs */}
        <div
          className="absolute -top-10 -right-10 w-32 h-32 rounded-full pointer-events-none"
          style={{ backgroundColor: BLUE, opacity: 0.18 }}
        />
        <div
          className="absolute -bottom-14 -left-10 w-40 h-40 rounded-full pointer-events-none"
          style={{ backgroundColor: BLUE, opacity: 0.1 }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* --- Identity --- */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="relative shrink-0">
              {profile?.company_logo && !imageError ? (
                <img
                  src={getLogoUrl(profile.company_logo)}
                  alt={`${profile.company_name} logo`}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-4 ${
                    isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                  }`}
                  style={{ backgroundColor: LIGHT, boxShadow: `4px 4px 0 0 ${BLUE}` }}
                  onError={() => setImageError(true)}
                />
              ) : (
                <div
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center font-black text-xl sm:text-2xl border-4 ${
                    isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                  }`}
                  style={{ backgroundColor: BLUE, color: LIGHT, boxShadow: `4px 4px 0 0 ${BLUE}` }}
                >
                  {profile?.company_name?.[0]?.toUpperCase() || 'E'}
                </div>
              )}

              {/* LEVEL CHIP */}
              <span
                className={`absolute -bottom-2.5 -right-2.5 px-2 py-0.5 rounded-lg border-2 text-[9px] sm:text-[10px] font-black uppercase tracking-wider ${
                  isDark
                    ? 'bg-[#03045E] text-[#F4F4F4] border-[#F4F4F4]'
                    : 'bg-[#03045E] text-[#F4F4F4] border-[#F4F4F4]'
                }`}
              >
                LV {level}
              </span>
            </div>

            <div className="min-w-0">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.22em] opacity-70">
                Employer Hub · {rank}
              </p>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-black uppercase tracking-tight leading-tight">
                Dashboard Overview
              </h1>
              <p className="text-[11px] sm:text-sm font-bold opacity-70 truncate">
                Welcome back,{' '}
                <span className="underline decoration-2 underline-offset-2">
                  {profile?.company_name || 'Employer'}
                </span>
                !
              </p>
            </div>
          </div>

          {/* --- XP + Streak --- */}
          <div className="w-full lg:w-[360px] shrink-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest opacity-70">
                Level {level} → {level + 1}
              </span>
              <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest">
                {xpInLevel} / {XP_PER_LEVEL} XP
              </span>
            </div>
            <GameBar pct={xpPct} isDark={isDark} height="h-4" />

            <div className="flex flex-wrap items-center gap-2 mt-3">
              {/* Streak chip */}
              <span
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border-2 text-[9px] sm:text-[10px] font-black uppercase tracking-wider ${
                  isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                }`}
                style={{ backgroundColor: BLUE, color: LIGHT }}
              >
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2c.5 3.5-2 5.5-3.5 7.5S6 14 6 15.5a6 6 0 1012 0c0-2-1-3.5-2-5-.3 1.2-1 2-2 2.5.5-3.5-1-6-2-8-.5 1.5-1 2.5-2 3.5C10.5 6 12 4 12 2z" />
                </svg>
                7-Day Streak
              </span>

              {/* Total XP chip */}
              <span
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border-2 text-[9px] sm:text-[10px] font-black uppercase tracking-wider ${
                  isDark ? 'border-[#F4F4F4] text-[#F4F4F4]' : 'border-[#03045E] text-[#03045E]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full animate-pulse"
                  style={{ backgroundColor: BLUE }}
                />
                {xp} Total XP
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================
          QUESTS + ARENA CHART
          ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* ---- QUEST COLUMN ---- */}
        <div className="lg:col-span-1 grid grid-cols-3 gap-2 sm:gap-4 lg:flex lg:flex-col lg:gap-5">
          {/* QUEST 1 — ACTIVE POSTINGS */}
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('jobs')}
            aria-label={`Quest: Active Postings. ${activeJobs} open. Click to view your job listings.`}
            className={`${CARD} ${CARD_HOVER} text-left p-2.5 sm:p-5 cursor-pointer overflow-hidden group`}
          >
            <div className="flex items-start justify-between gap-1">
              <div
                className={`w-8 h-8 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center border-4 shrink-0 group-hover:rotate-6 transition-transform ${
                  isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                }`}
                style={{ backgroundColor: BLUE, color: LIGHT }}
              >
                <svg
                  className="w-4 h-4 sm:w-6 sm:h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                  />
                </svg>
              </div>
              <span
                className={`text-[7px] sm:text-[9px] font-black uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full border-2 whitespace-nowrap ${
                  isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                }`}
              >
                +50 XP
              </span>
            </div>

            <p className="mt-2 sm:mt-3 text-[8px] sm:text-[10px] font-black uppercase tracking-widest opacity-70 leading-tight">
              Active Postings
            </p>
            <p className="text-lg sm:text-4xl font-black leading-none mt-0.5">{activeJobs}</p>

            <div className="mt-2">
              <GameBar pct={(activeJobs / 10) * 100} isDark={isDark} height="h-2 sm:h-3" />
            </div>
            <p className="hidden sm:block text-[9px] font-black uppercase tracking-wider opacity-60 mt-1.5">
              Quest goal: 10 postings
            </p>
          </button>

          {/* QUEST 2 — PENDING REVIEW */}
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('applications')}
            aria-label={`Quest: Pending Review. ${pendingApps} waiting. Click to view applications.`}
            className={`${CARD} ${CARD_HOVER} text-left p-2.5 sm:p-5 cursor-pointer overflow-hidden group`}
          >
            <div className="flex items-start justify-between gap-1">
              <div
                className={`w-8 h-8 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center border-4 shrink-0 group-hover:rotate-6 transition-transform ${
                  isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                }`}
                style={{ backgroundColor: BLUE, color: LIGHT }}
              >
                <svg
                  className="w-4 h-4 sm:w-6 sm:h-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <span
                className={`text-[7px] sm:text-[9px] font-black uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full border-2 whitespace-nowrap ${
                  isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                }`}
              >
                +10 XP
              </span>
            </div>

            <p className="mt-2 sm:mt-3 text-[8px] sm:text-[10px] font-black uppercase tracking-widest opacity-70 leading-tight">
              Pending Review
            </p>
            <p className="text-lg sm:text-4xl font-black leading-none mt-0.5">{pendingApps}</p>

            <div className="mt-2">
              <GameBar pct={(pendingApps / 20) * 100} isDark={isDark} height="h-2 sm:h-3" />
            </div>
            <p className="hidden sm:block text-[9px] font-black uppercase tracking-wider opacity-60 mt-1.5">
              Quest goal: clear 20
            </p>
          </button>

          {/* QUEST 3 — SHORTLISTED */}
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('applications')}
            aria-label={`Quest: Shortlisted. ${shortlistedApps} shortlisted. Click to view applications.`}
            className={`${CARD} ${CARD_HOVER} text-left p-2.5 sm:p-5 cursor-pointer overflow-hidden group`}
          >
            <div className="flex items-start justify-between gap-1">
              <div
                className={`w-8 h-8 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center border-4 shrink-0 group-hover:rotate-6 transition-transform ${
                  isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                }`}
                style={{ backgroundColor: BLUE, color: LIGHT }}
              >
                <svg className="w-4 h-4 sm:w-6 sm:h-6" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              </div>
              <span
                className={`text-[7px] sm:text-[9px] font-black uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full border-2 whitespace-nowrap ${
                  isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                }`}
              >
                +25 XP
              </span>
            </div>

            <p className="mt-2 sm:mt-3 text-[8px] sm:text-[10px] font-black uppercase tracking-widest opacity-70 leading-tight">
              Shortlisted
            </p>
            <p className="text-lg sm:text-4xl font-black leading-none mt-0.5">{shortlistedApps}</p>

            <div className="mt-2">
              <GameBar pct={(shortlistedApps / 10) * 100} isDark={isDark} height="h-2 sm:h-3" />
            </div>
            <p className="hidden sm:block text-[9px] font-black uppercase tracking-wider opacity-60 mt-1.5">
              Quest goal: 10 heroes
            </p>
          </button>
        </div>

        {/* ---- ARENA CHART ---- */}
        <div className="lg:col-span-2">
          <div
            className={`${CARD} p-4 sm:p-7 flex flex-col h-[400px] sm:h-full min-h-[400px]`}
          >
            {renderChart(false)}
          </div>
        </div>
      </div>

      {/* ============================================================
          ACHIEVEMENT SHELF
          ============================================================ */}
      <div className={`${CARD} mt-4 sm:mt-6 p-4 sm:p-6`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center border-4 ${
                isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
              }`}
              style={{ backgroundColor: BLUE, color: LIGHT }}
            >
              <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 21h8v-2H8v2zm4-18a6 6 0 00-3 11.2V17h6v-2.8A6 6 0 0012 3z" />
              </svg>
            </div>
            <h3 className="text-sm sm:text-lg font-black uppercase tracking-wide">
              Trophy Shelf
            </h3>
          </div>
          <span
            className={`text-[9px] sm:text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border-2 ${
              isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
            }`}
          >
            4 / 6 Unlocked
          </span>
        </div>

        <div className="flex items-start gap-3 sm:gap-6 overflow-x-auto pb-2">
          <AchievementBadge label="First Post" unlocked={activeJobs > 0} isDark={isDark}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
          </AchievementBadge>

          <AchievementBadge label="Reviewer" unlocked={pendingApps > 0} isDark={isDark}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </AchievementBadge>

          <AchievementBadge label="Shortlister" unlocked={shortlistedApps > 0} isDark={isDark}>
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
          </AchievementBadge>

          <AchievementBadge label="Streaker" unlocked={weeklyTotal > 0} isDark={isDark}>
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2c.5 3.5-2 5.5-3.5 7.5S6 14 6 15.5a6 6 0 1012 0c0-2-1-3.5-2-5-.3 1.2-1 2-2 2.5.5-3.5-1-6-2-8-.5 1.5-1 2.5-2 3.5C10.5 6 12 4 12 2z" />
            </svg>
          </AchievementBadge>

          <AchievementBadge label="Level 5" unlocked={level >= 5} isDark={isDark}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </AchievementBadge>

          <AchievementBadge label="Inclusive" unlocked={false} isDark={isDark}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </AchievementBadge>
        </div>
      </div>

      {/* ============================================================
          DISABILITY BREAKDOWN — "TALENT DEX"
          ============================================================ */}
      <div className={`${CARD} mt-4 sm:mt-6 p-4 sm:p-7 flex flex-col h-auto overflow-hidden`}>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1 w-full">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border-4 ${
                isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
              }`}
              style={{ backgroundColor: BLUE, color: LIGHT }}
            >
              <svg
                className="w-4 h-4 sm:w-5 sm:h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
              </svg>
            </div>
            <h3 className="text-sm sm:text-lg font-black uppercase tracking-wide">
              Talent Dex · Disability Breakdown
            </h3>
          </div>
          <span
            className={`self-start sm:self-auto text-[9px] sm:text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border-2 whitespace-nowrap ${
              isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
            }`}
          >
            Monthly Scan
          </span>
        </div>
        <p className="text-[10px] sm:text-sm font-bold mb-5 opacity-70">
          Percentage breakdown of applicant demographics for this month.
        </p>

        {(() => {
          const rawDisabilityData = stats?.disabilityData || mockDisabilityData;
          const liveDisabilityData = rawDisabilityData.map((d, i) => ({
            ...d,
            color: GAME_COLORS[i % GAME_COLORS.length],
          }));
          const activePieSlices = liveDisabilityData.filter((d) => d.value > 0);
          const hasData = activePieSlices.length > 0;
          const topCategory = liveDisabilityData[0];
          const totalApplicants = liveDisabilityData.reduce(
            (s, d) => s + (Number(d.count) || 0),
            0
          );

          return (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-center w-full">
                {/* ---------- LEFT: DONUT ---------- */}
                <div
                  className="w-full h-[340px] sm:h-[420px] relative flex items-center justify-center"
                  role="img"
                  aria-label="Donut chart showing the monthly percentage breakdown of applicant disabilities."
                >
                  {hasData ? (
                    <>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={activePieSlices}
                            cx="50%"
                            cy="50%"
                            innerRadius={82}
                            outerRadius={150}
                            paddingAngle={3}
                            dataKey="value"
                            stroke={PAPER}
                            strokeWidth={4}
                          >
                            {activePieSlices.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color || BLUE} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(value, name, props) => [
                              `${value}% (${props.payload.count || 0} applicant${
                                props.payload.count === 1 ? '' : 's'
                              })`,
                              name,
                            ]}
                            contentStyle={{
                              borderRadius: '16px',
                              border: `3px solid ${INK}`,
                              boxShadow: `5px 5px 0 0 ${BLUE}`,
                              backgroundColor: PAPER,
                              color: INK,
                              fontWeight: '900',
                              fontSize: '13px',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>

                      {/* Donut center HUD */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-[9px] font-black uppercase tracking-[0.25em] opacity-60">
                          Total
                        </span>
                        <span className="text-3xl sm:text-4xl font-black leading-none">
                          {totalApplicants > 0 ? totalApplicants : activePieSlices.length}
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-widest opacity-60 mt-1">
                          {totalApplicants > 0 ? 'Applicants' : 'Categories'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div
                      className={`w-60 h-60 sm:w-72 sm:h-72 rounded-full border-4 border-dashed flex flex-col items-center justify-center p-6 text-center ${
                        isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                      }`}
                      style={{ opacity: 0.6 }}
                    >
                      <svg
                        className="w-10 h-10 mb-2"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                      </svg>
                      <p className="text-xs sm:text-sm font-black uppercase tracking-wider">
                        No Applicant Data Yet
                      </p>
                      <p className="text-[10px] sm:text-xs font-bold mt-1">
                        Demographics will appear here once candidates apply to your job postings.
                      </p>
                    </div>
                  )}
                </div>

                {/* ---------- RIGHT: BARS + INSIGHT ---------- */}
                <div className="flex flex-col gap-4 w-full">
                  <div className="flex flex-col gap-3.5">
                    {liveDisabilityData.map((item, index) => (
                      <div key={index} className="w-full">
                        <div className="flex justify-between items-center mb-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-3 h-3 rounded-sm shrink-0 border-2 ${
                                isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                              }`}
                              style={{ backgroundColor: item.color }}
                            />
                            <span className="text-[11px] sm:text-sm font-black uppercase tracking-wide truncate">
                              {item.name}
                            </span>
                          </div>
                          <span className="text-[11px] sm:text-sm font-black ml-2">
                            {item.value}%
                          </span>
                        </div>
                        <GameBar pct={item.value} isDark={isDark} height="h-2.5" />
                      </div>
                    ))}
                  </div>

                  {/* Insight box */}
                  <div
                    className={`mt-1 p-3 sm:p-4 rounded-2xl border-4 flex items-start gap-3 ${
                      isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                    }`}
                  >
                    <div
                      className={`p-2 rounded-xl shrink-0 border-2 ${
                        isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                      }`}
                      style={{ backgroundColor: BLUE, color: LIGHT }}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-[11px] sm:text-sm font-black uppercase tracking-wider">
                        Power-Up Insight
                      </h4>
                      {hasData ? (
                        <p className="text-[10px] sm:text-xs font-bold mt-1 leading-relaxed">
                          The majority of your applicants identify with{' '}
                          <span className="underline decoration-2 underline-offset-2">
                            {topCategory?.name}
                          </span>{' '}
                          disabilities ({topCategory?.value}%). Build accessibility features around
                          this group to unlock the{' '}
                          <span className="font-black">Inclusive Employer</span> badge!
                        </p>
                      ) : (
                        <p className="text-[10px] sm:text-xs font-bold mt-1 leading-relaxed opacity-80">
                          No applications received yet. Post an inclusive job opening to start
                          gathering candidate demographic insights!
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* ---------- BOTTOM: HORIZONTAL BAR CHART ---------- */}
              <div
                className={`mt-8 pt-6 border-t-4 border-dashed w-full ${
                  isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                }`}
              >
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xs sm:text-base font-black uppercase tracking-wide">
                    Detailed Percentage Distribution
                  </h4>
                  <span
                    className={`text-[9px] sm:text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border-2 ${
                      isDark ? 'border-[#F4F4F4]' : 'border-[#03045E]'
                    }`}
                  >
                    Stats Board
                  </span>
                </div>

                <div
                  className="w-full h-[300px] sm:h-[350px]"
                  role="img"
                  aria-label="Horizontal bar chart showing the exact percentages of each disability category."
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={liveDisabilityData}
                      layout="vertical"
                      margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid
                        strokeDasharray="6 6"
                        horizontal={false}
                        stroke={isDark ? LIGHT : NAVY}
                        strokeOpacity={0.2}
                      />
                      <XAxis
                        type="number"
                        tick={{
                          fontSize: 11,
                          fill: isHighContrastOrDarkComfort ? LIGHT : INK,
                          fontWeight: '900',
                        }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val) => `${val}%`}
                      />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={130}
                        tick={{
                          fontSize: 10,
                          fill: isHighContrastOrDarkComfort ? LIGHT : INK,
                          fontWeight: '900',
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: BLUE, opacity: 0.12 }}
                        contentStyle={{
                          borderRadius: '12px',
                          border: `3px solid ${INK}`,
                          boxShadow: `5px 5px 0 0 ${BLUE}`,
                          backgroundColor: PAPER,
                          color: INK,
                          fontWeight: '900',
                          fontSize: '12px',
                        }}
                        formatter={(value, name, props) => [
                          `${value}% (${props.payload.count || 0} applicants)`,
                          props.payload.name,
                        ]}
                      />
                      <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={20} animationDuration={1500}>
                        {liveDisabilityData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color || BLUE} />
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

      {/* ============================================================
          FULLSCREEN ARENA MODE
          ============================================================ */}
      {analyticsExpanded && (
        <div className="fixed inset-0 z-[9999]" style={{ backgroundColor: PAPER }}>
          <div
            className="w-full h-full p-4 sm:p-8 flex flex-col"
            style={{ backgroundColor: PAPER, color: INK }}
          >
            {renderChart(true)}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   ACCESSIBILITY TOOLBAR  (same 3-color game theme)
   ============================================================================ */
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
          className="mb-3 w-[calc(100vw-2rem)] max-w-72 sm:w-72 rounded-3xl border-4 border-[#03045E] bg-[#F4F4F4] p-4 flex flex-col gap-4 text-[#03045E]"
          style={{ boxShadow: '7px 7px 0 0 #2C7FFF' }}
          role="region"
          aria-label="Accessibility Control Panel"
        >
          <div className="flex justify-between items-center border-b-4 border-dashed border-[#03045E] pb-2">
            <h3 className="font-black text-xs uppercase tracking-widest">
              Accessibility Controls
            </h3>
            <button
              onClick={() => setIsOpen(false)}
              className="w-7 h-7 rounded-lg border-2 border-[#03045E] bg-[#F4F4F4] font-black text-sm flex items-center justify-center cursor-pointer hover:bg-[#2C7FFF] hover:text-[#F4F4F4] transition-colors"
              aria-label="Close accessibility menu"
            >
              &times;
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-black uppercase tracking-widest opacity-70">
              Display Theme
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleThemeChange('Standard')}
                className={`py-2 text-[11px] font-black uppercase tracking-wider rounded-xl border-2 cursor-pointer transition-all ${
                  mode === 'Standard'
                    ? 'bg-[#2C7FFF] text-[#F4F4F4] border-[#03045E] shadow-[3px_3px_0_0_#03045E]'
                    : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]'
                }`}
                aria-label="Standard Mode"
              >
                Standard
              </button>
              <button
                onClick={() => handleThemeChange('High Contrast')}
                className={`py-2 text-[11px] font-black uppercase tracking-wider rounded-xl border-2 cursor-pointer transition-all ${
                  mode === 'High Contrast'
                    ? 'bg-[#03045E] text-[#F4F4F4] border-[#03045E] shadow-[3px_3px_0_0_#2C7FFF]'
                    : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]'
                }`}
                aria-label="High Contrast Mode"
              >
                Contrast
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] font-black uppercase tracking-widest opacity-70">
              Font Size
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => handleFontSizeChange('normal')}
                className={`py-1.5 text-xs font-black rounded-xl border-2 cursor-pointer transition-all ${
                  fontSize === 'normal'
                    ? 'bg-[#2C7FFF] text-[#F4F4F4] border-[#03045E] shadow-[3px_3px_0_0_#03045E]'
                    : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]'
                }`}
                aria-label="Normal Font Size"
              >
                A
              </button>
              <button
                onClick={() => handleFontSizeChange('large')}
                className={`py-1.5 text-sm font-black rounded-xl border-2 cursor-pointer transition-all ${
                  fontSize === 'large'
                    ? 'bg-[#2C7FFF] text-[#F4F4F4] border-[#03045E] shadow-[3px_3px_0_0_#03045E]'
                    : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]'
                }`}
                aria-label="Large Font Size"
              >
                A+
              </button>
              <button
                onClick={() => handleFontSizeChange('xlarge')}
                className={`py-1.5 px-1 text-sm font-black rounded-xl border-2 cursor-pointer flex items-center justify-center whitespace-nowrap transition-all ${
                  fontSize === 'xlarge'
                    ? 'bg-[#2C7FFF] text-[#F4F4F4] border-[#03045E] shadow-[3px_3px_0_0_#03045E]'
                    : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]'
                }`}
                aria-label="Extra Large Font Size"
              >
                A++
              </button>
            </div>
          </div>
        </div>
      )}

      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-16 h-16 rounded-2xl border-4 border-[#03045E] bg-[#2C7FFF] text-[#F4F4F4] flex items-center justify-center transition-transform hover:-translate-y-1 active:translate-y-0 cursor-pointer"
        style={{ boxShadow: '6px 6px 0 0 #03045E' }}
        aria-label="Open Accessibility Menu"
        aria-expanded={isOpen}
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="4" r="2" />
          <path d="M19 13h-2v-3c0-1.1-.9-2-2-2h-3.5c-.3-.6-.9-1-1.5-1h-2c-1.1 0-2 .9-2 2v5c0 1.1.9 2 2 2h2v4h2v-4h1v4h2v-5.5c0-.8-.7-1.5-1.5-1.5z" />
        </svg>
      </button>
    </div>
  );
}