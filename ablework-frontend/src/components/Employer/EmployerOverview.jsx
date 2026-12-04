import React, { useContext, useState, useEffect } from 'react';
import { AccessibilityContext } from '../../context/AccessibilityContext';
import { useColorPalette } from '../../context/ColorPaletteContext';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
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
  { name: 'Motor & Neuromuscular', value: 30, color: '#2C7FFF' },
  { name: 'Vision Impairments', value: 25, color: '#10B981' },
  { name: 'Hearing & Speech', value: 20, color: '#F59E0B' },
  { name: 'Amputation', value: 10, color: '#8B5CF6' },
  { name: 'Polio', value: 10, color: '#EC4899' },
  { name: 'Deafblindness', value: 5, color: '#6B7280' }, 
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
  const isDark = isContrast || isDarkMode;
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
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0 mb-4">
        <div className="flex items-center gap-3">
          <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Application Trends</h3>
        </div>
        <div className="flex items-center gap-3">
          <div className={`flex items-center gap-1 p-1 rounded-lg ${isDark ? 'bg-black' : 'bg-[#F4F4F4]'}`}>
            <span className={`text-xs font-semibold px-3 py-1.5 rounded-md ${isDark ? 'bg-white/10 text-white' : 'bg-white text-[#2C7FFF] shadow-sm'}`}>7 Days</span>
            <span className={`text-xs font-semibold px-3 py-1.5 rounded-md ${isDark ? 'text-white/50' : 'text-[#03045E]/50'}`}>30 Days</span>
            <span className={`text-xs font-semibold px-3 py-1.5 rounded-md ${isDark ? 'text-white/50' : 'text-[#03045E]/50'}`}>12 Months</span>
          </div>
          <button
            type="button"
            onClick={() => setAnalyticsExpanded(prev => !prev)}
            className={`flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer transition-colors ${isDark ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-[#F4F4F4] hover:bg-[#E5E5E5] text-[#03045E]'}`}
            title={analyticsExpanded ? 'Exit fullscreen' : 'Expand analytics'}
          >
            {analyticsExpanded ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
            )}
          </button>
        </div>
      </div>
      
      <div className={`flex-1 w-full ${expanded ? 'h-[calc(100vh-200px)]' : 'h-[300px] min-h-[300px]'}`} role="img" aria-label="Bar chart showing application trends.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={stats.chartData || mockChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#ffffff' : '#03045E'} strokeOpacity={0.1} />
            <XAxis 
              dataKey="name" 
              tick={{ fontSize: expanded ? 14 : 12, fill: isDark ? '#ffffff' : '#03045E', fontWeight: '600' }} 
              axisLine={false} 
              tickLine={false} 
              dy={10} 
            />
            <YAxis 
              tick={{ fontSize: expanded ? 14 : 12, fill: isDark ? '#ffffff' : '#03045E', fontWeight: '600' }} 
              axisLine={false} 
              tickLine={false} 
            />
            <Tooltip 
              cursor={{ fill: '#2C7FFF', opacity: 0.1 }}
              contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)', backgroundColor: isDark ? '#000000' : '#ffffff', color: isDark ? '#ffffff' : '#03045E', fontWeight: 'bold' }}
            />
            <Bar 
              dataKey="applications" 
              fill={isDark ? '#ffffff' : '#2C7FFF'} 
              radius={[6, 6, 0, 0]} 
              barSize={expanded ? 60 : 40} 
              animationDuration={1500} 
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );

  return (
    <div className={`animate-fadeIn min-h-screen pb-10 ${isDark ? 'bg-black' : 'bg-[#F4F4F4]'}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#03045E]'}`}>
              Dashboard Overview
            </h1>
            <p className={`text-sm font-medium mt-1 ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>
              Welcome back, {profile.company_name}
            </p>
          </div>
          
          <div className="flex items-center gap-4">
            <div className={`hidden sm:flex items-center gap-2 px-4 py-2.5 rounded-xl border ${isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-white border-[#03045E]/10 text-[#03045E]/50'}`}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <span className="text-sm font-medium">Search</span>
            </div>
            
            <button className={`p-2.5 rounded-xl border ${isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-white border-[#03045E]/10 text-[#03045E]'}`}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
            </button>

            <button className={`p-2.5 rounded-xl flex items-center justify-center ${isDark ? 'bg-white text-black' : 'bg-[#03045E] text-white'}`}>
               {profile?.company_logo && !imageError ? (
                <img src={getLogoUrl(profile.company_logo)} alt="Logo" className="w-5 h-5 rounded object-cover" onError={() => setImageError(true)} />
              ) : (
                <span className="font-bold text-sm">{profile?.company_name?.[0]?.toUpperCase() || 'E'}</span>
              )}
            </button>
          </div>
        </div>

        {/* KPI Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-6">
          <button
            onClick={() => setActiveTab && setActiveTab('jobs')}
            className={`text-left p-6 rounded-2xl border transition-all duration-200 hover:-translate-y-1 ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#03045E]/5 shadow-[0_4px_20px_rgba(3,4,94,0.03)]'}`}
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <p className={`text-sm font-semibold mb-1 ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>Active Postings</p>
                <h2 className={`text-3xl font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{stats.activeJobs}</h2>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#2C7FFF]/20 text-[#2C7FFF]' : 'bg-[#2C7FFF]/10 text-[#2C7FFF]'}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
              </div>
            </div>
            <div className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-md ${isDark ? 'bg-[#2C7FFF]/20 text-[#2C7FFF]' : 'bg-[#2C7FFF]/10 text-[#2C7FFF]'}`}>
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 10l7-7m0 0l7 7m-7-7v18" /></svg>
              Live Now
            </div>
          </button>

          <button
            onClick={() => setActiveTab && setActiveTab('applications')}
            className={`text-left p-6 rounded-2xl border transition-all duration-200 hover:-translate-y-1 ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#03045E]/5 shadow-[0_4px_20px_rgba(3,4,94,0.03)]'}`}
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <p className={`text-sm font-semibold mb-1 ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>Pending Review</p>
                <h2 className={`text-3xl font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{stats.pendingApps}</h2>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#2C7FFF]/20 text-[#2C7FFF]' : 'bg-[#2C7FFF]/10 text-[#2C7FFF]'}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
            </div>
            <div className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-md ${isDark ? 'bg-[#03045E] text-white' : 'bg-[#F4F4F4] text-[#03045E]'}`}>
              Action Required
            </div>
          </button>

          <button
            onClick={() => setActiveTab && setActiveTab('applications')}
            className={`text-left p-6 rounded-2xl border transition-all duration-200 hover:-translate-y-1 ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#03045E]/5 shadow-[0_4px_20px_rgba(3,4,94,0.03)]'}`}
          >
            <div className="flex justify-between items-start mb-4">
              <div>
                <p className={`text-sm font-semibold mb-1 ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>Shortlisted</p>
                <h2 className={`text-3xl font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{stats.shortlistedApps}</h2>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#2C7FFF]/20 text-[#2C7FFF]' : 'bg-[#2C7FFF]/10 text-[#2C7FFF]'}`}>
                 <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
              </div>
            </div>
            <div className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-md ${isDark ? 'bg-[#03045E] text-white' : 'bg-[#F4F4F4] text-[#03045E]'}`}>
              Top Talent
            </div>
          </button>
        </div>

        {/* Main Chart Section */}
        <div className={`p-6 sm:p-8 rounded-2xl border mb-6 ${isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#03045E]/5 shadow-[0_4px_20px_rgba(3,4,94,0.03)]'}`}>
          {renderChart(false)}
        </div>

        {/* --- DO NOT TOUCH SECTION: DISABILITY BREAKDOWN --- */}
        {/* --- NEW DISABILITY BREAKDOWN CHART SECTION --- */}
        <div className={`mt-4 sm:mt-6 p-4 sm:p-8 rounded-xl sm:rounded-2xl ${isDark ? 'bg-black border-white' : 'bg-[#f4f4f4] border-[#03045E]/20'} shadow-[0_10px_30px_rgba(3,4,94,0.06)] border flex flex-col h-auto`}>
          
          {/* Header */}
          <div className="flex items-center justify-between gap-2 sm:gap-2.5 mb-1 w-full">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shadow-sm" style={{ backgroundColor: 'color-mix(in srgb, var(--color-primary, #2C7FFF) 15%, transparent)', border: '1px solid color-mix(in srgb, var(--color-primary, #2C7FFF) 30%, transparent)', color: 'var(--color-primary, #2C7FFF)' }}>
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                </svg>
              </div>
              <h3 className={`text-base sm:text-lg font-extrabold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Applicant Disability Breakdown</h3>
            </div>
            <span className={`text-[10px] sm:text-xs font-bold ${isDark ? 'text-white bg-black border-white' : 'text-[#03045E] bg-[#f4f4f4] border-[#03045E]/20'} px-2 sm:px-3 py-0.5 sm:py-1 rounded-full border whitespace-nowrap`}>Monthly</span>
          </div>
          <p className={`text-[10px] sm:text-sm font-semibold ${isDark ? 'text-gray-300' : 'text-[#03045E]/80'} mb-6`}>Percentage breakdown of applicant demographics for this month.</p>
          
          {/* 2-Column Layout for Chart and Details */}
          {(() => {
            const liveDisabilityData = stats?.disabilityData || mockDisabilityData;
            const activePieSlices = liveDisabilityData.filter(d => d.value > 0);
            const hasData = activePieSlices.length > 0;
            const topCategory = liveDisabilityData[0];

            return (
              <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-12 items-center w-full">
                
                {/* Left Side: Pie Chart */}
                <div className="w-full h-[360px] sm:h-[450px] relative flex items-center justify-center" role="img" aria-label="Pie chart showing the monthly percentage breakdown of applicant disabilities.">
                  {hasData ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={activePieSlices}
                          cx="50%"
                          cy="50%" 
                          outerRadius={165}
                          dataKey="value"
                          stroke={isDark ? '#000000' : '#ffffff'}
                          strokeWidth={3}
                        >
                          {activePieSlices.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color || '#2C7FFF'} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value, name, props) => [`${value}% (${props.payload.count || 0} applicant${props.payload.count === 1 ? '' : 's'})`, name]}
                          contentStyle={{ 
                            borderRadius: '16px', 
                            border: isDark ? '2px solid #ffffff' : '1px solid rgba(3,4,94,0.1)', 
                            boxShadow: '0 10px 30px rgba(3,4,94,0.1)', 
                            backgroundColor: isDark ? '#000000' : '#fff', 
                            color: isDark ? '#ffffff' : '#03045E', 
                            fontWeight: 'bold',
                            fontSize: '14px'
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className={`w-64 h-64 sm:w-80 sm:h-80 rounded-full border-4 border-dashed flex flex-col items-center justify-center p-6 text-center ${isDark ? 'border-white/20 text-white/60' : 'border-[#03045E]/20 text-[#03045E]/60'}`}>
                      <svg className="w-10 h-10 mb-2 opacity-50" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                      </svg>
                      <p className="text-xs sm:text-sm font-black uppercase tracking-wider">No Applicant Data Yet</p>
                      <p className="text-[10px] sm:text-xs font-semibold mt-1">Demographics will appear here once candidates apply to your job postings.</p>
                    </div>
                  )}
                </div>

                {/* Right Side: Detailed Breakdown & Insight */}
                <div className="flex flex-col gap-5 w-full">
                  
                  {/* Progress Bars List */}
                  <div className="flex flex-col gap-4">
                    {liveDisabilityData.map((item, index) => (
                      <div key={index} className="w-full">
                        <div className="flex justify-between items-center mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: item.color }}></span>
                            <span className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{item.name}</span>
                          </div>
                          <span className={`text-sm font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{item.value}%</span>
                        </div>
                        {/* Progress Bar Background */}
                        <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-zinc-800' : 'bg-gray-200'}`}>
                          {/* Progress Bar Fill */}
                          <div 
                            className="h-full rounded-full transition-all duration-1000 ease-out"
                            style={{ width: `${item.value}%`, backgroundColor: item.color }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Insight Box */}
                  <div className={`mt-2 p-4 rounded-xl border-2 flex items-start gap-3 ${isDark ? 'bg-zinc-900 border-[#2C7FFF]/40' : 'bg-[#f4f4f4] border-[#03045E]'}`}>
                    <div className={`p-2 rounded-lg shrink-0 ${isDark ? 'bg-[#2C7FFF]' : 'bg-[#03045E]'}`}>
                      <svg className="w-5 h-5" fill="none" stroke={isDark ? '#000000' : '#FFFFFF'} strokeWidth="2.5" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <h4 className={`text-sm font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Key Insight</h4>
                      {hasData ? (
                        <p className={`text-xs font-semibold mt-1 leading-relaxed ${isDark ? 'text-white' : 'text-[#03045E]'}`}>
                          The majority of your applicants identify with <span className={`font-bold underline decoration-2 underline-offset-2 ${isDark ? 'text-white decoration-[#2C7FFF]' : 'text-[#03045E] decoration-[#03045E]'}`}>{topCategory?.name}</span> disabilities ({topCategory?.value}%).
                        </p>
                      ) : (
                        <p className={`text-xs font-semibold mt-1 leading-relaxed ${isDark ? 'text-white/80' : 'text-[#03045E]/80'}`}>
                          No applications received yet. Post an inclusive job opening to start gathering candidate demographic insights!
                        </p>
                      )}
                    </div>
                  </div>

                </div>
              </div>

              {/* --- NEW: BOTTOM DATA VISUALIZATION (Horizontal Bar Chart) --- */}
              <div className={`mt-8 pt-6 border-t-2 border-dashed w-full ${isDark ? 'border-white/20' : 'border-[#03045E]/20'}`}>
                <div className="flex items-center justify-between mb-4">
                  <h4 className={`text-sm sm:text-base font-extrabold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>
                    Detailed Percentage Distribution
                  </h4>
                </div>
                
                <div className="w-full h-[300px] sm:h-[350px]" role="img" aria-label="Horizontal bar chart showing the exact percentages of each disability category.">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={liveDisabilityData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#ffffff' : '#03045E'} strokeOpacity={0.15} />
                      <XAxis 
                        type="number" 
                        tick={{ fontSize: 11, fill: (isDark || isHighContrastOrDarkComfort) ? '#ffffff' : '#03045E', fontWeight: 'bold' }} 
                        axisLine={false} 
                        tickLine={false} 
                        tickFormatter={(val) => `${val}%`}
                      />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        width={130}
                        tick={{ fontSize: 10, fill: (isDark || isHighContrastOrDarkComfort) ? '#ffffff' : '#03045E', fontWeight: 'bold' }} 
                        axisLine={false} 
                        tickLine={false} 
                      />
                      <Tooltip 
                        cursor={{ fill: 'var(--color-primary, #2C7FFF)', opacity: 0.1 }}
                        contentStyle={{ 
                          borderRadius: '12px', 
                          border: isDark ? '2px solid #ffffff' : '1px solid rgba(3,4,94,0.1)', 
                          boxShadow: '0 10px 30px rgba(3,4,94,0.1)', 
                          backgroundColor: isDark ? '#000000' : '#fff', 
                          color: isDark ? '#ffffff' : '#03045E', 
                          fontWeight: 'bold',
                          fontSize: '12px'
                        }}
                        formatter={(value, name, props) => [`${value}% (${props.payload.count || 0} applicants)`, props.payload.name]}
                      />
                      <Bar 
                        dataKey="value" 
                        radius={[0, 8, 8, 0]} 
                        barSize={20}
                        animationDuration={1500}
                      >
                        {liveDisabilityData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color || '#2C7FFF'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              {/* ------------------------------------------------------------- */}
              </>
            );
          })()}
        </div>
        {/* --- END OF DO NOT TOUCH SECTION --- */}

        {analyticsExpanded && (
          <div className="fixed inset-0 z-[9999] bg-white">
            <div className={`w-full h-full p-4 sm:p-8 ${isDark ? 'bg-black' : 'bg-[#F4F4F4]'} flex flex-col`}>
              {renderChart(true)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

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
        className="mb-3 w-[calc(100vw-2rem)] max-w-72 sm:w-72 bg-white border-2 border-[#2C7FFF] rounded-2xl shadow-2xl p-4 flex flex-col gap-4 text-[#03045E]"
          role="region"
          aria-label="Accessibility Control Panel"
        >
          <div className="flex justify-between items-center border-b pb-2 border-[#03045E]/10">
            <h3 className="font-bold text-sm tracking-wide uppercase text-[#2C7FFF]">Accessibility Controls</h3>
            <button 
              onClick={() => setIsOpen(false)}
              className="text-[#03045E]/50 hover:text-[#03045E] font-bold text-lg px-2 cursor-pointer"
              aria-label="Close accessibility menu"
            >
              &times;
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#03045E]/60">Display Theme</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleThemeChange('Standard')}
                className={`py-2 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                  mode === 'Standard' ? 'bg-[#2C7FFF] text-white border-[#2C7FFF]' : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]/10'
                }`}
                aria-label="Standard Mode"
              >
                Standard
              </button>
              <button
                onClick={() => handleThemeChange('High Contrast')}
                className={`py-2 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                  mode === 'High Contrast' ? 'bg-[#2C7FFF] text-white border-[#2C7FFF]' : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]/10'
                }`}
                aria-label="High Contrast Mode"
              >
                Contrast
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#03045E]/60">Font Size Adjustment</span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => handleFontSizeChange('normal')}
                className={`py-1.5 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                  fontSize === 'normal' ? 'bg-[#2C7FFF] text-white border-[#2C7FFF]' : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]/10'
                }`}
                aria-label="Normal Font Size"
              >
                A
              </button>
              <button
                onClick={() => handleFontSizeChange('large')}
                className={`py-1.5 text-sm font-bold rounded-lg border cursor-pointer transition-colors ${
                  fontSize === 'large' ? 'bg-[#2C7FFF] text-white border-[#2C7FFF]' : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]/10'
                }`}
                aria-label="Large Font Size"
              >
                A+
              </button>
              <button
                onClick={() => handleFontSizeChange('xlarge')}
                className={`py-1.5 px-1 text-sm font-bold rounded-lg border cursor-pointer flex items-center justify-center whitespace-nowrap transition-colors ${
                  fontSize === 'xlarge' ? 'bg-[#2C7FFF] text-white border-[#2C7FFF]' : 'bg-[#F4F4F4] text-[#03045E] border-[#03045E]/10'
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
        className="bg-[#2C7FFF] hover:bg-[#2C7FFF]/90 text-white p-4 rounded-full shadow-2xl flex items-center justify-center transition-transform hover:scale-110 border-2 border-white cursor-pointer"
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