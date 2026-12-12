import React, { useContext, useState, useEffect } from 'react';
import { AccessibilityContext } from '../../context/AccessibilityContext';
import { useColorPalette } from '../../context/ColorPaletteContext';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import API_BASE_URL from '../../../config';

const mockChartData = [
  { name: '01', applications: 4 },
  { name: '05', applications: 7 },
  { name: '10', applications: 2 },
  { name: '15', applications: 12 },
  { name: '20', applications: 8 },
  { name: '25', applications: 3 },
  { name: '30', applications: 9 },
];

const mockDisabilityData = [
  { name: 'Motor & Neuromuscular', value: 30, color: '#2C7FFF' },
  { name: 'Vision Impairments', value: 25, color: '#10B981' },
  { name: 'Hearing & Speech', value: 20, color: '#03045E' },
  { name: 'Amputation', value: 10, color: '#60A5FA' },
  { name: 'Polio', value: 10, color: '#34D399' },
  { name: 'Deafblindness', value: 5, color: '#93C5FD' }, 
];

const mockJobPositionData = [
  { name: 'Software Engineer', value: 45, count: 18, color: '#2C7FFF' },
  { name: 'Data Analyst', value: 30, count: 12, color: '#10B981' },
  { name: 'Customer Support', value: 15, count: 6, color: '#03045E' },
  { name: 'Graphic Designer', value: 10, count: 4, color: '#60A5FA' },
];

const mockTopSkillsData = [
  { name: 'React / Frontend', count: 25, color: '#2C7FFF' },
  { name: 'Customer Service', count: 18, color: '#10B981' },
  { name: 'Data Entry', count: 14, color: '#03045E' },
  { name: 'Python / Backend', count: 10, color: '#60A5FA' },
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

  const [imageError, setImageError] = useState(false);

  // Calculate total applicants for the 4th card
  const totalApplicants = (stats?.pendingApps || 0) + (stats?.shortlistedApps || 0) + (stats?.activeJobs || 0) * 2; 

  return (
    <div className={`animate-fadeIn max-w-[1600px] mx-auto pb-10 px-2 sm:px-6 ${isDark ? 'bg-black' : 'bg-[#f4f4f4]'}`}>
      
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#03045E]'}`}>
            Dashboard Overview
          </h1>
          <p className={`text-sm font-semibold mt-1 ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>
            Welcome back, <span className={`font-bold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{profile?.company_name || 'Employer'}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          {profile?.company_logo && !imageError ? (
            <img
              src={getLogoUrl(profile.company_logo)}
              alt="Logo"
              className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm bg-white"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#2C7FFF] text-white flex items-center justify-center font-black text-lg shadow-sm">
              {profile?.company_name?.[0]?.toUpperCase() || 'E'}
            </div>
          )}
        </div>
      </div>

      {/* TOP ROW: 4 STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6">
        
        {/* Card 1 */}
        <div className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between ${isDark ? 'bg-zinc-900 border-white/10' : 'bg-white border-[#03045E]/5'}`}>
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>Active Postings</p>
              <h3 className={`text-3xl font-black mt-1 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{stats?.activeJobs || 0}</h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#2C7FFF]/10 text-[#2C7FFF] flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#10B981]">
            <span className="bg-[#10B981]/10 px-2 py-1 rounded-md">+2 this week</span>
          </div>
        </div>

        {/* Card 2 */}
        <div className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between ${isDark ? 'bg-zinc-900 border-white/10' : 'bg-white border-[#03045E]/5'}`}>
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>Pending Review</p>
              <h3 className={`text-3xl font-black mt-1 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{stats?.pendingApps || 0}</h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#10B981]/10 text-[#10B981] flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#10B981]">
            <span className="bg-[#10B981]/10 px-2 py-1 rounded-md">Needs attention</span>
          </div>
        </div>

        {/* Card 3 */}
        <div className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between ${isDark ? 'bg-zinc-900 border-white/10' : 'bg-white border-[#03045E]/5'}`}>
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>Shortlisted</p>
              <h3 className={`text-3xl font-black mt-1 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{stats?.shortlistedApps || 0}</h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#03045E]/10 text-[#03045E] flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#2C7FFF]">
            <span className="bg-[#2C7FFF]/10 px-2 py-1 rounded-md">On track</span>
          </div>
        </div>

        {/* Card 4 (Solid Color) */}
        <div className={`p-5 rounded-2xl border shadow-sm flex flex-col justify-between bg-[#2C7FFF] border-[#2C7FFF] text-white`}>
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">Total Applicants</p>
              <h3 className="text-3xl font-black mt-1 text-white">{totalApplicants}</h3>
            </div>
            <div className="w-10 h-10 rounded-full bg-white/20 text-white flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="bg-white/20 px-2 py-1 rounded-md flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
              12% increase
            </span>
          </div>
        </div>

      </div>

      {/* MIDDLE ROW: Chart & Promo */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 mb-6">
        
        {/* Main Area Chart */}
        <div className={`lg:col-span-2 p-6 rounded-2xl border shadow-sm flex flex-col ${isDark ? 'bg-zinc-900 border-white/10' : 'bg-white border-[#03045E]/5'}`}>
          <div className="flex justify-between items-center mb-6">
            <h3 className={`text-lg font-extrabold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Application Trends</h3>
            <span className={`text-xs font-bold px-3 py-1 rounded-full border ${isDark ? 'bg-black border-white/20 text-white' : 'bg-[#f4f4f4] border-[#03045E]/10 text-[#03045E]'}`}>Monthly</span>
          </div>
          <div className="flex-1 w-full min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats?.chartData || mockChartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorApps" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2C7FFF" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#2C7FFF" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#ffffff' : '#03045E'} strokeOpacity={0.1} />
                <XAxis 
                  dataKey="name" 
                  tick={{ fontSize: 12, fill: isDark ? '#9CA3AF' : '#03045E', fontWeight: 'bold' }} 
                  axisLine={false} 
                  tickLine={false} 
                  dy={10} 
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: isDark ? '#9CA3AF' : '#03045E', fontWeight: 'bold' }} 
                  axisLine={false} 
                  tickLine={false} 
                />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)', backgroundColor: isDark ? '#000' : '#fff', color: isDark ? '#fff' : '#03045E', fontWeight: 'bold' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="applications" 
                  stroke="#2C7FFF" 
                  strokeWidth={4} 
                  fillOpacity={1} 
                  fill="url(#colorApps)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Promo Card & Skills */}
        <div className="flex flex-col gap-4 sm:gap-6">
          {/* Promo Card */}
          <div className="p-6 rounded-2xl shadow-sm bg-gradient-to-br from-[#03045E] to-[#2C7FFF] text-white relative overflow-hidden flex flex-col justify-center min-h-[160px]">
            <div className="relative z-10">
              <h3 className="text-xl font-black mb-2">Boost Your Hiring</h3>
              <p className="text-sm font-semibold text-white/80 mb-4 max-w-[200px]">Create a new job post and reach thousands of inclusive talents today.</p>
              <button 
                onClick={() => setActiveTab && setActiveTab('post-job')}
                className="bg-white text-[#03045E] px-4 py-2 rounded-lg font-bold text-sm shadow-md hover:bg-[#f4f4f4] transition"
              >
                Post a Job
              </button>
            </div>
            <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
            <div className="absolute top-0 right-0 w-24 h-24 bg-[#2C7FFF]/20 rounded-bl-full"></div>
          </div>

          {/* Top Skills List */}
          <div className={`p-6 rounded-2xl border shadow-sm flex-1 ${isDark ? 'bg-zinc-900 border-white/10' : 'bg-white border-[#03045E]/5'}`}>
            <h3 className={`text-lg font-extrabold mb-4 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Top Applied Skills</h3>
            <div className="flex flex-col gap-3">
              {(stats?.topSkillsData || mockTopSkillsData).slice(0, 4).map((skill, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-md flex items-center justify-center font-bold text-xs ${isDark ? 'bg-white/10 text-white' : 'bg-[#f4f4f4] text-[#03045E]'}`}>
                      {index + 1}
                    </span>
                    <span className={`text-sm font-bold ${isDark ? 'text-gray-300' : 'text-[#03045E]'}`}>{skill.name}</span>
                  </div>
                  <span className="text-xs font-black text-[#2C7FFF]">{skill.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM ROW: Table & Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        
        {/* Top Positions Table */}
        <div className={`p-6 rounded-2xl border shadow-sm ${isDark ? 'bg-zinc-900 border-white/10' : 'bg-white border-[#03045E]/5'}`}>
          <h3 className={`text-lg font-extrabold mb-6 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Applicants by Position</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b ${isDark ? 'border-white/10' : 'border-[#03045E]/10'}`}>
                  <th className={`py-3 text-xs font-bold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>Position</th>
                  <th className={`py-3 text-xs font-bold uppercase tracking-wider text-center ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>Apps</th>
                  <th className={`py-3 text-xs font-bold uppercase tracking-wider text-right ${isDark ? 'text-gray-400' : 'text-[#03045E]/60'}`}>Share</th>
                </tr>
              </thead>
              <tbody>
                {(stats?.jobPositionData || mockJobPositionData).map((item, index) => (
                  <tr key={index} className={`border-b last:border-0 ${isDark ? 'border-white/5' : 'border-[#03045E]/5'}`}>
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }}></span>
                        <span className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{item.name}</span>
                      </div>
                    </td>
                    <td className={`py-4 text-sm font-bold text-center ${isDark ? 'text-gray-300' : 'text-[#03045E]'}`}>{item.count}</td>
                    <td className="py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className={`w-16 h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-zinc-800' : 'bg-[#f4f4f4]'}`}>
                          <div className="h-full rounded-full" style={{ width: `${item.value}%`, backgroundColor: item.color }}></div>
                        </div>
                        <span className={`text-sm font-black w-8 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{item.value}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Disability Donut Chart */}
        <div className={`p-6 rounded-2xl border shadow-sm flex flex-col ${isDark ? 'bg-zinc-900 border-white/10' : 'bg-white border-[#03045E]/5'}`}>
          <h3 className={`text-lg font-extrabold mb-2 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Demographic Breakdown</h3>
          <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-6">
            
            {/* The Donut Chart */}
            <div className="w-full sm:w-1/2 h-[220px] relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={(stats?.disabilityData || mockDisabilityData).filter(d => d.value > 0)}
                    cx="50%"
                    cy="50%" 
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {(stats?.disabilityData || mockDisabilityData).filter(d => d.value > 0).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color || '#2C7FFF'} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value) => [`${value}%`, 'Share']}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 5px 15px rgba(0,0,0,0.1)', fontWeight: 'bold' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              {/* Center Text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className={`text-2xl font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>100%</span>
                <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-[#03045E]/50'}`}>Total</span>
              </div>
            </div>

            {/* Legend */}
            <div className="w-full sm:w-1/2 flex flex-col gap-3">
              {(stats?.disabilityData || mockDisabilityData).slice(0, 4).map((item, index) => (
                <div key={index} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></span>
                    <span className={`text-xs font-bold ${isDark ? 'text-gray-300' : 'text-[#03045E]'}`}>{item.name}</span>
                  </div>
                  <span className={`text-xs font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{item.value}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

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
        className="mb-3 w-[calc(100vw-2rem)] max-w-72 sm:w-72 bg-white border border-[#03045E]/20 rounded-2xl shadow-2xl p-4 flex flex-col gap-4 text-[#03045E]"
          role="region"
          aria-label="Accessibility Control Panel"
        >
          <div className="flex justify-between items-center border-b pb-2">
            <h3 className="font-bold text-sm tracking-wide uppercase text-[#2C7FFF]">Accessibility Controls</h3>
            <button 
              onClick={() => setIsOpen(false)}
              className="text-[#03045E] hover:text-[#2C7FFF] font-bold text-lg px-2 cursor-pointer"
              aria-label="Close accessibility menu"
            >
              &times;
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#03045E]/70">Display Theme</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleThemeChange('Standard')}
                className={`py-2 text-xs font-bold rounded-lg border cursor-pointer ${
                  mode === 'Standard' ? 'bg-[#2C7FFF] text-white border-transparent' : 'bg-[#f4f4f4] text-[#03045E] border-[#03045E]/20'
                }`}
                aria-label="Standard Mode"
              >
                Standard
              </button>
              <button
                onClick={() => handleThemeChange('High Contrast')}
                className={`py-2 text-xs font-bold rounded-lg border cursor-pointer ${
                  mode === 'High Contrast' ? 'bg-[#2C7FFF] text-white border-transparent' : 'bg-[#f4f4f4] text-[#03045E] border-[#03045E]/20'
                }`}
                aria-label="High Contrast Mode"
              >
                Contrast
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#03045E]/70">Font Size Adjustment</span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                onClick={() => handleFontSizeChange('normal')}
                className={`py-1.5 text-xs font-bold rounded-lg border cursor-pointer ${
                  fontSize === 'normal' ? 'bg-[#2C7FFF] text-white border-transparent' : 'bg-[#f4f4f4] text-[#03045E] border-[#03045E]/20'
                }`}
                aria-label="Normal Font Size"
              >
                A
              </button>
              <button
                onClick={() => handleFontSizeChange('large')}
                className={`py-1.5 text-sm font-bold rounded-lg border cursor-pointer ${
                  fontSize === 'large' ? 'bg-[#2C7FFF] text-white border-transparent' : 'bg-[#f4f4f4] text-[#03045E] border-[#03045E]/20'
                }`}
                aria-label="Large Font Size"
              >
                A+
              </button>
              <button
                onClick={() => handleFontSizeChange('xlarge')}
                className={`py-1.5 px-1 text-sm font-bold rounded-lg border cursor-pointer flex items-center justify-center whitespace-nowrap ${
                  fontSize === 'xlarge' ? 'bg-[#2C7FFF] text-white border-transparent' : 'bg-[#f4f4f4] text-[#03045E] border-[#03045E]/20'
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
        className="bg-[#2C7FFF] hover:bg-[#03045E] text-white p-4 rounded-full shadow-2xl flex items-center justify-center transition-transform hover:scale-110 border border-white cursor-pointer"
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