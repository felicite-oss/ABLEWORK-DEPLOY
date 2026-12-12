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
  { name: 'Motor & Neuromuscular', value: 40, color: '#2C7FFF' },
  { name: 'Vision Impairments', value: 30, color: '#10B981' },
  { name: 'Hearing & Speech', value: 20, color: '#03045E' },
  { name: 'Amputation', value: 10, color: '#60A5FA' },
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

  const [imageError, setImageError] = useState(false);

  const renderBarChart = () => (
    <div className="flex-1 w-full h-full min-h-[250px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={stats.chartData || mockChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#ffffff' : '#03045E'} strokeOpacity={0.15} />
          <XAxis 
            dataKey="name" 
            tick={{ fontSize: 12, fill: isDark ? '#ffffff' : '#03045E', fontWeight: 'bold' }} 
            axisLine={false} 
            tickLine={false} 
            dy={10} 
          />
          <YAxis 
            tick={{ fontSize: 12, fill: isDark ? '#ffffff' : '#03045E', fontWeight: 'bold' }} 
            axisLine={false} 
            tickLine={false} 
          />
          <Tooltip 
            cursor={{ fill: '#03045E', opacity: 0.05 }}
            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 30px rgba(3,4,94,0.15)', backgroundColor: isDark ? '#000000' : '#ffffff', color: isDark ? '#ffffff' : '#03045E', fontWeight: 'bold' }}
          />
          <Bar 
            dataKey="applications" 
            radius={[6, 6, 0, 0]} 
            barSize={32} 
            animationDuration={1500} 
          >
            {(stats.chartData || mockChartData).map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={isDark ? '#ffffff' : (index % 2 === 0 ? '#2C7FFF' : '#03045E')} 
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <div className={`animate-fadeIn max-w-[1600px] mx-auto pb-10 px-2 sm:px-6 ${isDark ? 'bg-black' : 'bg-[#f4f4f4]'}`}>
      
      {/* HEADER BANNER - Solid Dark Blue with Bubbles */}
      <div className="relative overflow-hidden rounded-2xl shadow-md bg-[#03045E] p-6 sm:p-8 mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-[#2C7FFF] rounded-full blur-2xl opacity-50"></div>
        <div className="absolute -left-10 -bottom-10 w-32 h-32 bg-[#10B981] rounded-full blur-xl opacity-30"></div>
        
        <div className="relative z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Dashboard Overview
          </h1>
          <p className="text-sm font-semibold mt-1 text-white/80">
            Welcome back, <span className="font-bold text-white">{profile?.company_name || 'Employer'}</span>
          </p>
        </div>
        
        <div className="relative z-10 flex items-center gap-3">
          <span className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-full border border-white/20 text-white text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse"></span> Live System
          </span>
          {profile?.company_logo && !imageError ? (
            <img
              src={getLogoUrl(profile.company_logo)}
              alt="Logo"
              className="w-10 h-10 rounded-full object-cover border-2 border-[#2C7FFF] shadow-sm bg-white"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#2C7FFF] text-white flex items-center justify-center font-black text-lg shadow-sm border-2 border-white">
              {profile?.company_name?.[0]?.toUpperCase() || 'E'}
            </div>
          )}
        </div>
      </div>

      {/* TOP ROW: 3 SOLID COLORED CARDS (Like the reference image) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        
        {/* Card 1: Bright Blue (#2C7FFF) */}
        <button
          onClick={() => setActiveTab && setActiveTab('jobs')}
          className="relative overflow-hidden rounded-2xl shadow-md bg-[#2C7FFF] p-6 text-left group transition-transform hover:-translate-y-1"
        >
          {/* Background Bubbles */}
          <div className="absolute -right-6 -top-6 w-40 h-40 bg-white/10 rounded-full"></div>
          <div className="absolute right-10 top-10 w-24 h-24 bg-white/10 rounded-full"></div>
          
          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="flex justify-between items-start mb-6">
              <div>
                <p className="text-white/80 text-sm font-bold uppercase tracking-wider mb-1">Active Postings</p>
                <h2 className="text-4xl sm:text-5xl font-black text-white">{stats?.activeJobs || 0}</h2>
              </div>
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center text-white backdrop-blur-sm">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
              </div>
            </div>
            <p className="text-white/90 text-sm font-bold flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>
              Increased by 12%
            </p>
          </div>
        </button>

        {/* Card 2: Green (#10B981) */}
        <button
          onClick={() => setActiveTab && setActiveTab('applications')}
          className="relative overflow-hidden rounded-2xl shadow-md bg-[#10B981] p-6 text-left group transition-transform hover:-translate-y-1"
        >
          {/* Background Bubbles */}
          <div className="absolute -right-6 -top-6 w-40 h-40 bg-white/10 rounded-full"></div>
          <div className="absolute right-10 top-10 w-24 h-24 bg-white/10 rounded-full"></div>

          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="flex justify-between items-start mb-6">
              <div>
                <p className="text-white/80 text-sm font-bold uppercase tracking-wider mb-1">Pending Review</p>
                <h2 className="text-4xl sm:text-5xl font-black text-white">{stats?.pendingApps || 0}</h2>
              </div>
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center text-white backdrop-blur-sm">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
            </div>
            <p className="text-white/90 text-sm font-bold flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" /></svg>
              Needs your attention
            </p>
          </div>
        </button>

        {/* Card 3: Dark Blue (#03045E) */}
        <button
          onClick={() => setActiveTab && setActiveTab('applications')}
          className="relative overflow-hidden rounded-2xl shadow-md bg-[#03045E] p-6 text-left group transition-transform hover:-translate-y-1"
        >
          {/* Background Bubbles */}
          <div className="absolute -right-6 -top-6 w-40 h-40 bg-[#2C7FFF]/30 rounded-full"></div>
          <div className="absolute right-10 top-10 w-24 h-24 bg-[#2C7FFF]/30 rounded-full"></div>

          <div className="relative z-10 flex flex-col h-full justify-between">
            <div className="flex justify-between items-start mb-6">
              <div>
                <p className="text-white/80 text-sm font-bold uppercase tracking-wider mb-1">Shortlisted</p>
                <h2 className="text-4xl sm:text-5xl font-black text-white">{stats?.shortlistedApps || 0}</h2>
              </div>
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center text-white backdrop-blur-sm">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
              </div>
            </div>
            <p className="text-white/90 text-sm font-bold flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
              Top talent ready
            </p>
          </div>
        </button>

      </div>

      {/* MIDDLE ROW: Charts (Tinted Backgrounds) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        
        {/* Bar Chart Container - Light Blue Tint with Blue Border */}
        <div className={`lg:col-span-2 p-6 rounded-2xl shadow-sm border-2 ${isDark ? 'bg-[#18181b] border-[#2C7FFF]/50' : 'bg-[#2C7FFF]/5 border-[#2C7FFF]/20'}`}>
          <div className="flex justify-between items-center mb-6">
            <h3 className={`text-lg font-extrabold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Visit & Sales Statistics</h3>
            <span className={`text-xs font-bold px-3 py-1 rounded-full ${isDark ? 'bg-[#2C7FFF]/20 text-white' : 'bg-white text-[#2C7FFF] shadow-sm'}`}>Weekly</span>
          </div>
          {renderBarChart()}
        </div>

        {/* Donut Chart Container - Light Green Tint with Green Border */}
        <div className={`p-6 rounded-2xl shadow-sm border-2 flex flex-col ${isDark ? 'bg-[#18181b] border-[#10B981]/50' : 'bg-[#10B981]/5 border-[#10B981]/20'}`}>
          <h3 className={`text-lg font-extrabold mb-6 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Demographic Breakdown</h3>
          <div className="flex-1 flex items-center justify-center min-h-[250px] relative">
             <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={(stats?.disabilityData || mockDisabilityData).filter(d => d.value > 0)}
                    cx="50%"
                    cy="50%" 
                    innerRadius={70}
                    outerRadius={100}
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
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className={`text-3xl font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>100%</span>
              </div>
          </div>
          
          <div className="flex flex-col gap-3 mt-6">
            {(stats?.disabilityData || mockDisabilityData).slice(0, 4).map((item, index) => (
              <div key={index} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></span>
                  <span className={`text-sm font-bold ${isDark ? 'text-gray-300' : 'text-[#03045E]'}`}>{item.name}</span>
                </div>
                <span className={`text-sm font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{item.value}%</span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* BOTTOM ROW: Table & Skills (Tinted Backgrounds) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Table Container - Light Dark Blue Tint with Dark Blue Border */}
        <div className={`p-6 rounded-2xl shadow-sm border-2 ${isDark ? 'bg-[#18181b] border-[#03045E]' : 'bg-[#03045E]/5 border-[#03045E]/20'}`}>
          <h3 className={`text-lg font-extrabold mb-6 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Applicants by Position</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b-2 ${isDark ? 'border-white/10' : 'border-[#03045E]/10'}`}>
                  <th className={`py-3 text-xs font-bold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-[#03045E]/70'}`}>Position</th>
                  <th className={`py-3 text-xs font-bold uppercase tracking-wider text-center ${isDark ? 'text-gray-400' : 'text-[#03045E]/70'}`}>Apps</th>
                  <th className={`py-3 text-xs font-bold uppercase tracking-wider text-right ${isDark ? 'text-gray-400' : 'text-[#03045E]/70'}`}>Share</th>
                </tr>
              </thead>
              <tbody>
                {(stats?.jobPositionData || mockJobPositionData).map((item, index) => (
                  <tr key={index} className={`border-b last:border-0 ${isDark ? 'border-white/5' : 'border-[#03045E]/5'}`}>
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }}></span>
                        <span className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{item.name}</span>
                      </div>
                    </td>
                    <td className={`py-4 text-sm font-bold text-center ${isDark ? 'text-gray-300' : 'text-[#03045E]'}`}>{item.count}</td>
                    <td className="py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className={`w-16 h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-zinc-800' : 'bg-white shadow-inner'}`}>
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

        {/* Skills List Container - Light Blue Tint with Blue Border */}
        <div className={`p-6 rounded-2xl shadow-sm border-2 ${isDark ? 'bg-[#18181b] border-[#2C7FFF]/50' : 'bg-[#2C7FFF]/5 border-[#2C7FFF]/20'}`}>
          <h3 className={`text-lg font-extrabold mb-6 ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Top Applied Skills</h3>
          <div className="flex flex-col gap-4">
            {(stats?.topSkillsData || mockTopSkillsData).map((skill, index) => (
              <div key={index} className={`flex items-center justify-between p-4 rounded-xl shadow-sm ${isDark ? 'bg-black' : 'bg-white'}`}>
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-sm ${isDark ? 'bg-[#2C7FFF] text-white' : 'bg-[#2C7FFF] text-white shadow-sm'}`}>
                    #{index + 1}
                  </div>
                  <span className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#03045E]'}`}>{skill.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-black px-3 py-1.5 rounded-lg ${isDark ? 'bg-zinc-800 text-white' : 'bg-[#f4f4f4] text-[#03045E]'}`}>
                    {skill.count} applicants
                  </span>
                </div>
              </div>
            ))}
            
            <div className={`mt-2 p-4 rounded-xl border-2 flex items-start gap-3 shadow-sm ${isDark ? 'bg-zinc-900 border-[#10B981]' : 'bg-white border-[#10B981]'}`}>
              <div className={`p-2 rounded-lg shrink-0 bg-[#10B981]`}>
                <svg className="w-5 h-5" fill="none" stroke="#FFFFFF" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h4 className={`text-sm font-black ${isDark ? 'text-white' : 'text-[#03045E]'}`}>Talent Insight</h4>
                <p className={`text-xs font-semibold mt-1 leading-relaxed ${isDark ? 'text-gray-300' : 'text-[#03045E]/80'}`}>
                  The most in-demand skill among your applicants is <span className={`font-bold ${isDark ? 'text-white' : 'text-[#10B981]'}`}>{stats?.topSkillsData?.[0]?.name || mockTopSkillsData[0].name}</span>. Consider highlighting this in your next job post!
                </p>
              </div>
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