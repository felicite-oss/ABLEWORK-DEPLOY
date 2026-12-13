import React, { useState, useMemo, useEffect, useRef } from 'react';
import AbbyChatbot from '../AbbyChatbot';
import useApplicantTheme from '../../hooks/useApplicantTheme';
import { MapContainer, TileLayer, Marker, Circle, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
import API_BASE_URL from '../../../config';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

const safeParse = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  let parsed = data;
  while (typeof parsed === 'string' && (parsed.startsWith('[') || parsed.startsWith('"'))) {
    try { parsed = JSON.parse(parsed); } catch (e) { break; }
  }
  if (Array.isArray(parsed)) return parsed;
  if (typeof parsed === 'string') {
    const cleaned = parsed.replace(/[\[\]"\\]/g, ''); 
    return cleaned.split(',').map(item => item.trim()).filter(item => item);
  }
  return [];
};

const getDistanceBadgeStyles = (km, isDarkScreen) => {
  const distance = Number(km);
  if (isNaN(distance)) return `bg-[#2C7FFF]/15 ${isDarkScreen ? 'text-white' : 'text-[#03045E]'} border-${isDarkScreen ? 'white/40' : '[#03045E]/40'}`;
  
  if (distance <= 5) {
    return isDarkScreen 
      ? 'bg-[#1A1A1A] text-[#10B981] border-[#10B981]' 
      : 'bg-white text-[#10B981] border-[#10B981]';
  } else {
    return `bg-[#2C7FFF]/15 ${isDarkScreen ? 'text-white' : 'text-[#03045E]'} border-${isDarkScreen ? 'white/40' : '[#03045E]/40'}`;
  }
};

const getMatchColor = (percentage, isDarkScreen) => {
  if (isDarkScreen) {
    return 'bg-[#1A1A1A] text-white border-gray-400';
  }
  if (percentage >= 80) return 'bg-[#2C7FFF]/15 text-[#03045E] border-[#2C7FFF]';
  if (percentage >= 50) return 'bg-[#2C7FFF]/10 text-[#03045E] border-[#03045E]/40';
  return 'bg-[#f4f4f4] text-[#03045E] border-[#03045E]/20';
};
const CompanyLogo = ({ logoUrl, companyName, size = 'md' }) => {
  const [errored, setErrored] = useState(false);

  const dims =
    size === 'lg' ? 'w-14 h-14 sm:w-16 sm:h-16 text-lg sm:text-xl' :
    size === 'sm' ? 'w-8 h-8 text-xs' :
                   'w-10 h-10 sm:w-12 sm:h-12 text-sm sm:text-base';

  const initial = (companyName || '?').trim().charAt(0).toUpperCase() || '?';

  if (!logoUrl || errored) {
    return (
      <div
        aria-hidden="true"
        className={`${dims} shrink-0 rounded-xl bg-[#03045E] text-white font-black flex items-center justify-center shadow-sm border-2 border-[#03045E]/20`}
      >
        {initial}
      </div>
    );
  }

  return (
    <img
      src={logoUrl}
      alt={`${companyName} logo`}
      onError={() => setErrored(true)}
      className={`${dims} shrink-0 rounded-xl object-cover bg-white border-2 border-[#03045E]/20 shadow-sm`}
      loading="lazy"
    />
  );
};

const extractRoleOverview = (description) => {
  if (!description) return '';
  // Looks for common headers that indicate the end of the overview
  const match = description.match(/(Key Responsibilities:|Qualifications:|Workplace Accommodations:|What You Will Need)/i);
  if (match) {
    return description.substring(0, match.index).trim();
  }
  return description;
};

const JobCardDescription = ({ description, isExpanded, onToggle, isDarkScreen }) => {
  const textRef = useRef(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const overviewText = extractRoleOverview(description);

  useEffect(() => {
    const checkOverflow = () => {
      if (textRef.current) {
        setIsOverflowing(textRef.current.scrollHeight > textRef.current.clientHeight);
      }
    };
    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [overviewText, isExpanded]);

  return (
    <div className="flex-1 flex flex-col min-h-[80px] sm:min-h-[100px] mt-1">
       <p 
        ref={textRef}
        tabIndex="0"
        aria-label={`Role Overview: ${overviewText}`}
        onClick={(e) => {
          if ((isOverflowing || isExpanded)) {
            e.stopPropagation();
            onToggle();
          }
        }}
        className={`text-xs sm:text-sm font-semibold leading-relaxed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] rounded p-1 -m-1 break-words ${ /* Added break-words here */
          isDarkScreen ? 'text-white' : 'text-[#03045E]'
        } ${(isOverflowing || isExpanded) ? 'cursor-pointer' : ''} ${isExpanded ? '' : 'line-clamp-2'}`}
      >
        {overviewText}
      </p>
      
      {(isOverflowing || isExpanded) && (
        <button 
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          aria-label={isExpanded ? "Collapse role overview" : "Read full role overview"}
          className="text-[10px] sm:text-xs font-bold text-[#2C7FFF] hover:underline mt-1 cursor-pointer text-left w-fit focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] rounded"
        >
          {isExpanded ? 'Read less' : 'Read more'}
        </button>
      )}
    </div>
  );
};

export default function ApplicantExploreJobs({ profile, jobs, applications = [], refreshData, initialSelectedJob, clearJobFromMap, highlightId }) {
  const {
    isContrast,
    isDarkMode,
    isDarkScreen,
    isColorVisionPalette,
  } = useApplicantTheme();
  
  const isDeactivated = profile?.account_status === 'Deactivated' || profile?.status === 'Deactivated';
  const colorUI = isColorVisionPalette && !isDarkScreen;
  const [applyingTo, setApplyingTo] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [modalView, setModalView] = useState('details'); 
  const [resumeFile, setResumeFile] = useState(null);
  const [certificateDoc, setCertificateDoc] = useState(null);
  const [useExistingResume, setUseExistingResume] = useState(false);
  const [coverLetter, setCoverLetter] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [sweetAlert, setSweetAlert] = useState({ isOpen: false, title: '', text: '', type: 'notice' });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSalary, setSelectedSalary] = useState('Any');
  const [selectedIndustry, setSelectedIndustry] = useState('Any');
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [selectedAccs, setSelectedAccs] = useState([]);
  const [radiusFilter, setRadiusFilter] = useState(() => {
    const profileRadius = Number(profile?.travel_radius_km);
    return !Number.isNaN(profileRadius) && profileRadius > 0 ? profileRadius : 100;
  });
  const [showFilters, setShowFilters] = useState(false);
  const [distanceOpen, setDistanceOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const jobsPerPage = 10;
  const jobListingsRef = useRef(null);
  const [expandedJobs, setExpandedJobs] = useState([]);
  const [activeTab, setActiveTab] = useState('available'); 
  const [weeklyUsage, setWeeklyUsage] = useState({ used: 0, softCap: 25, hardCap: 40 });
  
  // Cache applied jobs locally to bypass slow server refreshes
  const [locallyAppliedJobs, setLocallyAppliedJobs] = useState(() => {
    try {
      const saved = localStorage.getItem('applicantLocallyAppliedJobs');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.map(String) : []; 
    } catch {
      return [];
    }
  });
  
  const modalRef = useRef(null);
  const closeButtonRef = useRef(null);
  const radiusSaveTimer = useRef(null); // ← for debounced radius save

  useEffect(() => {
    try {
      localStorage.setItem('applicantLocallyAppliedJobs', JSON.stringify(locallyAppliedJobs));
    } catch {}
  }, [locallyAppliedJobs]);

  useEffect(() => {
    if (!profile?.user_id) return;
    fetch(`${API_BASE_URL}/api/applicant/${profile.user_id}/application-usage`)
      .then(r => r.json())
      .then(setWeeklyUsage)
      .catch(() => {});
  }, [profile?.user_id]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedSalary, selectedIndustry, selectedSkills, selectedAccs, activeTab]);

  // SYNC: profile.travel_radius_km → slider (when changed externally on Profile page)
  useEffect(() => {
    const profileRadius = Number(profile?.travel_radius_km);
    if (!Number.isNaN(profileRadius) && profileRadius > 0 && profileRadius !== radiusFilter) {
      setRadiusFilter(profileRadius);
    }
  }, [profile?.travel_radius_km]);

   // Robust check for applied jobs
  const checkHasApplied = (jobId) => {
    const targetId = String(jobId).trim();
    const appliedLocally = locallyAppliedJobs.some(id => String(id).trim() === targetId);
    const appliedOnServer = applications.some(app => {
      const appJobId = app.job_id || app.id || app.job?.id; 
      return String(appJobId).trim() === targetId;
    });
    return appliedLocally || appliedOnServer;
  };

  // NEW: Check if applicant is already hired for this specific job type
  const isHiredInJobType = (jobType) => {
    if (!jobType) return false;
    return applications.some(app => 
      app.status === 'Hired' && app.job_type === jobType
    );
  };
  
  useEffect(() => {
    if (applications && applications.length > 0) {
      // Extract all applied job IDs directly from the server
      const serverAppliedIds = applications.map(app => String(app.job_id || app.id || app.job?.id));
      
      setLocallyAppliedJobs(prev => {
        // Keep only the local IDs that the server ALSO knows about. 
        // (If it's not on the server yet, keep it so the UI doesn't flash).
        const cleaned = prev.filter(id => serverAppliedIds.includes(String(id)));
        
        // If nothing changed, don't trigger a re-render
        if (cleaned.length === prev.length) return prev;
        
        // Update local storage with the clean list
        localStorage.setItem('applicantLocallyAppliedJobs', JSON.stringify(cleaned));
        return cleaned;
      });
    }
  }, [applications]);

  useEffect(() => {
    if (initialSelectedJob) {
      setSelectedJob(initialSelectedJob);
      setModalView('details');
      
      if (clearJobFromMap) {
        clearJobFromMap(); 
      }
    }
  }, [initialSelectedJob, clearJobFromMap]);

  useEffect(() => {
    if (selectedJob && closeButtonRef.current) {
      closeButtonRef.current.focus();
    }
  }, [selectedJob]);

  const handleKeyDown = (e) => {
    if (e.key === 'Tab' && modalRef.current) {
      const focusableElements = modalRef.current.querySelectorAll(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
      );
      if (focusableElements.length === 0) return;
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          lastElement.focus();
          e.preventDefault();
        }
      } else {
        if (document.activeElement === lastElement) {
          firstElement.focus();
          e.preventDefault();
        }
      }
    }
  };

  // SYNC: slider → profile (debounced 600ms so we don't spam the server while dragging)
  const handleRadiusChange = (newRadius) => {
    setRadiusFilter(newRadius);
    if (radiusSaveTimer.current) clearTimeout(radiusSaveTimer.current);
    radiusSaveTimer.current = setTimeout(() => handleRadiusSave(newRadius), 600);
  };

  const handleRadiusSave = async (newRadius) => {
    if (!profile?.user_id) return;
    if (Number(profile?.travel_radius_km) === Number(newRadius)) return;

    try {
      const fd = new FormData();
      fd.append('residential_address', profile.residential_address || '');
      fd.append('latitude', profile.latitude || '');
      fd.append('longitude', profile.longitude || '');
      fd.append('travel_radius_km', newRadius);
      fd.append('workplace_independence', profile.workplace_independence || '');

      const dis = profile.disability_type;
      fd.append('disability_type',
        typeof dis === 'string' ? dis : Array.isArray(dis) ? dis.join(', ') : '');

      fd.append('skills',
        typeof profile.skills === 'string' ? profile.skills : JSON.stringify(profile.skills || []));

      const accom = profile.accommodations_needed ?? profile.accommodations;
      fd.append('accommodations_needed',
        typeof accom === 'string' ? accom : JSON.stringify(accom || []));

      const res = await fetch(`${API_BASE_URL}/api/applicant/${profile.user_id}/profile`, {
        method: 'PUT',
        body: fd,
      });

      if (res.ok && refreshData) refreshData();
    } catch (err) {
      console.error('Failed to sync travel radius to profile:', err);
    }
  };

  const availableSkills = useMemo(() => {
    if (!jobs) return [];
    const all = jobs.flatMap(job => safeParse(job.required_skills));
    return Array.from(new Set(all)).filter(Boolean).sort();
  }, [jobs]);

  const availableAccs = useMemo(() => {
    if (!jobs) return [];
    const all = jobs.flatMap(job => safeParse(job.provided_accommodations));
    return Array.from(new Set(all)).filter(Boolean).sort();
  }, [jobs]);

  const availableSearchTerms = useMemo(() => {
    if (!jobs) return [];
    const terms = new Set();
    jobs.forEach(job => {
      if (job.job_title) terms.add(job.job_title.trim());
      if (job.company_name) terms.add(job.company_name.trim());
    });
    return Array.from(terms).filter(Boolean).sort();
  }, [jobs]);

  const availableSalaries = useMemo(() => {
    if (!jobs) return [];
    const all = jobs.map(job => job.salary_range).filter(Boolean);
    return Array.from(new Set(all)).sort();
  }, [jobs]);

  const availableIndustries = useMemo(() => {
    if (!jobs) return [];
    const all = jobs.map(job => job.industry).filter(Boolean);
    return Array.from(new Set(all)).sort();
  }, [jobs]);

  const searchSuggestions = useMemo(() => {
    if (searchQuery.trim().length < 1) return [];
    const query = searchQuery.toLowerCase();
    return availableSearchTerms
      .filter(term => term.toLowerCase().includes(query) && term.toLowerCase() !== query)
      .slice(0, 4);
  }, [searchQuery, availableSearchTerms]);

  const toggleSkill = (skill) => setSelectedSkills(prev => prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]);
  const toggleAcc = (acc) => setSelectedAccs(prev => prev.includes(acc) ? prev.filter(a => a !== acc) : [...prev, acc]);
  const toggleExpand = (jobId) => setExpandedJobs(prev => prev.includes(jobId) ? prev.filter(id => id !== jobId) : [...prev, jobId]);

  const appliedCount = useMemo(() => {
    if (!jobs) return 0;
    return jobs.filter(job => checkHasApplied(job.id)).length;
  }, [jobs, applications, locallyAppliedJobs]);

  const filteredJobs = useMemo(() => {
    if (!jobs) return [];
    return jobs.filter(job => {
      // 1. Search Query
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        if (!job.job_title?.toLowerCase().includes(query) && !job.company_name?.toLowerCase().includes(query)) return false;
      }
      
      // 2. Salary Filter
      if (selectedSalary !== 'Any') {
        if (job.salary_range !== selectedSalary) return false;
      }
      
      // 3. Industry Filter
      if (selectedIndustry !== 'Any') {
        if (job.industry !== selectedIndustry) return false;
      }

      // 4. Skills Filter
      if (selectedSkills.length > 0) {
        const jobSkills = safeParse(job.required_skills);
        if (!selectedSkills.some(s => jobSkills.includes(s))) return false;
      }

       // 5. Accommodations Filter
      if (selectedAccs.length > 0) {
        const jobAccs = safeParse(job.provided_accommodations);
        if (!selectedAccs.some(a => jobAccs.includes(a))) return false;
      }

      // 6. Radius Filter
      if (job.distance_km && Number(job.distance_km) > radiusFilter) return false;

      const isApplied = checkHasApplied(job.id);
      
      // If we are on the 'applied' tab, only show applied jobs.
      // If we are on the 'available' tab, only show un-applied jobs.
      if (activeTab === 'applied') {
        return isApplied;
      } else {
        return !isApplied;
      }
    });
  }, [jobs, searchQuery, selectedSalary, selectedIndustry, selectedSkills, selectedAccs, applications, locallyAppliedJobs, activeTab, radiusFilter]);  // ← radiusFilter added

  const indexOfLastJob = currentPage * jobsPerPage;
  const indexOfFirstJob = indexOfLastJob - jobsPerPage;
  const currentJobs = filteredJobs.slice(indexOfFirstJob, indexOfLastJob);
  const totalPages = Math.ceil(filteredJobs.length / jobsPerPage);

  const closeSweetAlert = () => {
    setSweetAlert({ ...sweetAlert, isOpen: false });
  };

  const submitApplication = async (e) => {
    e.preventDefault();
    if (!useExistingResume && !resumeFile) {
        setSweetAlert({
          isOpen: true,
          type: 'notice',
          title: 'Resume Required',
          text: 'Please upload your resumé / CV or select the option to use your existing profile resume.'
        });
        return;
    }

    setApplyingTo(selectedJob.id);

    const formData = new FormData();
    formData.append('applicant_id', profile.user_id);
    formData.append('job_id', selectedJob.id);
    formData.append('cover_letter', coverLetter);
    formData.append('use_existing_resume', useExistingResume);
    
    if (!useExistingResume && resumeFile) {
        formData.append('resume', resumeFile);
    }
    if (certificateDoc) {
        formData.append('certificate', certificateDoc);
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/applications/apply`, {
        method: 'POST',
        body: formData 
      });
      const data = await res.json();
      if (res.ok) {
        closeModal();
        // Force save to local state immediately
        setLocallyAppliedJobs(prev => {
          const updated = [...prev, String(selectedJob.id)];
          localStorage.setItem('applicantLocallyAppliedJobs', JSON.stringify(updated));
          return updated;
        });

        if (data.weeklyUsage) setWeeklyUsage(data.weeklyUsage);
        
        setSweetAlert({
          isOpen: true,
          type: 'success',
          title: 'Application Sent!',
          text: 'Your application was submitted successfully. The employer will review your profile soon. Good luck!'
        });
        
        if (refreshData) refreshData();
      } else {
        setSweetAlert({
          isOpen: true,
          type: 'notice',
          title: 'Application Notice',
          text: data.message || "Failed to apply."
        });
      }
    } catch (err) {
      setSweetAlert({
        isOpen: true,
        type: 'notice',
        title: 'Server Error',
        text: "Server error while applying."
      });
    } finally {
      setApplyingTo(null);
    }
  };

  const openModal = (job) => {
    setSelectedJob(job);
    setModalView('details');
    setResumeFile(null);
    setCoverLetter('');
  };

  const openApplyModal = (job) => {
    if (isDeactivated) {
      setSweetAlert({
        isOpen: true,
        type: 'notice',
        title: 'Account Deactivated',
        text: 'You must reactivate your account in Settings before you can apply for jobs.'
      });
      return;
    }
    const hasApplied = checkHasApplied(job.id);
    if (hasApplied) {
      setSelectedJob(null);
      setSweetAlert({
        isOpen: true,
        type: 'notice',
        title: 'Application Notice',
        text: 'You have already applied for this job.'
      });
      return;
    }

    setSelectedJob(job);
    setResumeFile(null);
    setCoverLetter('');
    const isVerified = profile.verification_status === 'Approved';
    setModalView(isVerified ? 'form' : 'unverified');
  };

  const closeModal = () => {
    setSelectedJob(null);
    setModalView('details');
    setResumeFile(null);
    setCoverLetter('');
  };

const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(prev => Math.min(prev + 1, totalPages));
      jobListingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(prev => Math.max(prev - 1, 1));
      jobListingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const applicantSkills = profile?.skills ? (typeof profile.skills === 'string' ? safeParse(profile.skills) : profile.skills).map(s => s.toLowerCase()) : [];
  const applicantAccoms = profile?.accommodations_needed ? (typeof profile.accommodations_needed === 'string' ? safeParse(profile.accommodations_needed) : profile.accommodations_needed).map(a => a.toLowerCase()) : [];
  const applicantDisabilities = profile?.disability_type ? (typeof profile.disability_type === 'string' ? safeParse(profile.disability_type) : [profile.disability_type]).map(d => d.toLowerCase()) : [];

  return (
    <main
      role="main"
      aria-label="Explore Jobs page. Your smart-matched marketplace filtered to your profile and accommodations."
      className="animate-fadeIn w-full overflow-x-hidden space-y-6 sm:space-y-8 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none'] pb-10"
    >
      
      <section
        role="region"
        aria-label="Explore Jobs heading section"
        className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-6"
      >
        <div className="min-w-0 w-full">
          <div className="flex flex-col items-start gap-2 w-fit text-left">
            <h1
              tabIndex="0"
              role="heading"
              aria-level="1"
              aria-label="Explore Jobs"
              className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#03045E] break-words transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded-lg p-1 -m-1"
            >
              Explore Jobs
            </h1>
            <p tabIndex="0" aria-label="Your smart-matched marketplace filtered to your profile and accommodations." className="text-[#03045E] mt-1.5 sm:mt-2 text-xs sm:text-sm md:text-base font-bold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded-lg p-1 -m-1">
              Your smart-matched marketplace filtered to your profile and accommodations.
            </p>
          </div>
        </div>
            <div className="flex flex-col items-start sm:items-end gap-2 sm:gap-3 w-full sm:w-auto shrink-0 relative">
          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-start sm:justify-end flex-wrap min-w-0">
            {filteredJobs.length > 0 && (
              <div
                tabIndex="0"
                aria-label={`${filteredJobs.length} matches found.`}
                className="flex items-center gap-1.5 px-2.5 py-1 sm:px-4 sm:py-2 rounded-full bg-[#f4f4f4] border-2 border-[#03045E]/30 min-w-0 max-w-full cursor-pointer hover:border-[#2C7FFF] transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2"
              >
                <span aria-hidden="true" className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#10B981]" />
                <span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-widest text-[#03045E] group-hover:text-[#2C7FFF] transition-all">
                  {filteredJobs.length} match{filteredJobs.length !== 1 ? 'es' : ''}
                </span>
              </div>
            )}
            <button 
              onClick={() => setShowFilters(!showFilters)}
              aria-expanded={showFilters}
              aria-controls="explore-jobs-filters"
              aria-label={showFilters ? 'Close Filters' : 'Filter Matches'}
              className={`px-3.5 py-2 sm:px-5 sm:py-3 rounded-lg sm:rounded-xl font-extrabold text-[11px] sm:text-sm transition-all duration-200 flex items-center gap-1.5 sm:gap-2 cursor-pointer shadow-sm border-2 shrink-0 ${
                showFilters
                  ? 'bg-black text-white border-white'
                  : 'bg-white border-[#03045E] text-[#03045E]'
              }`}
            >
              {showFilters ? (
                <>
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                  Close Filters
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                  Filter Matches
                </>
              )}
            </button>
          </div>
          
          <div className="flex gap-1 p-1 bg-[#f4f4f4] rounded-xl border-2 border-[#03045E]/15 w-full sm:w-fit">
            <button
                onClick={() => { setActiveTab('available'); setCurrentPage(1); }}
                className={`flex-1 sm:flex-none px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg font-extrabold text-[11px] sm:text-sm transition-all whitespace-nowrap flex items-center justify-center ${
                    activeTab === 'available'
                    ? 'bg-[#03045E] text-white shadow-md'
                    : 'text-[#03045E]/70 hover:bg-white hover:text-[#03045E]'
                }`}
            >
                Available Jobs
            </button>
            <button
                onClick={() => { setActiveTab('applied'); setCurrentPage(1); }}
                className={`flex-1 sm:flex-none px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg font-extrabold text-[11px] sm:text-sm transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
                    activeTab === 'applied'
                    ? 'bg-[#03045E] text-white shadow-md'
                    : 'text-[#03045E]/70 hover:bg-white hover:text-[#03045E]'
                }`}
            >
                Already Applied
                {appliedCount > 0 && (
                    <span className={`min-w-[20px] h-5 px-1 flex items-center justify-center rounded-full text-[10px] sm:text-xs font-black shrink-0 ${
                        activeTab === 'applied' ? 'bg-white text-[#03045E]' : 'bg-[#03045E]/10 text-[#03045E]'
                    }`}>
                        {appliedCount}
                    </span>
                )}
            </button>
          </div>
          {showFilters && (
            <>
              {/* Invisible mobile backdrop to close filters when tapping outside */}
              <div 
                className="fixed inset-0 z-40 bg-transparent sm:hidden" 
                onClick={() => setShowFilters(false)}
                aria-hidden="true"
              />
              <section
              id="explore-jobs-filters"
              role="region"
              aria-label="Job filters panel"
              className="
                fixed sm:absolute
                top-[240px] sm:top-full
                left-4 right-4 sm:left-auto sm:right-0
                z-50
                w-auto sm:w-[600px]
                max-h-[calc(100dvh-260px)] sm:max-h-[75vh]
                overflow-y-auto overflow-x-hidden
                p-4 pb-24 sm:p-8 sm:pb-8
                rounded-2xl sm:rounded-3xl
                bg-white shadow-[0_20px_50px_rgba(3,4,94,0.25)]
                border-2 border-[#03045E]/20
                animate-fadeIn flex flex-col gap-4 sm:gap-6 text-left text-[#03045E]
              "
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                <div className="flex flex-col gap-1 sm:gap-1.5 min-w-0">
                  <label htmlFor="job-search" className={`text-[10px] sm:text-xs font-extrabold uppercase tracking-widest ${isDarkScreen ? 'text-white' : 'text-[#03045E]'} focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded`} tabIndex="0">Search by Title or Company</label>
                  <input 
                    id="job-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g. Data Entry, TechNova..."
                    aria-label="Search jobs by title or company. Example: Data Entry, TechNova."
                    title="Search jobs by title or company. Example: Data Entry, TechNova."
                    className={`p-3 sm:p-3.5 border-2 border-[#03045E]/25 rounded-xl sm:rounded-2xl bg-white font-bold focus:border-[#2C7FFF] outline-none transition text-xs sm:text-sm text-[#03045E] placeholder:text-gray-400`}
                  />
                  {searchSuggestions.length > 0 && (
                    <div role="list" aria-label="Search suggestions" className="grid grid-cols-2 gap-1.5 sm:gap-2 mt-1.5 sm:mt-2 animate-fadeIn">
                      {searchSuggestions.map((suggestion, idx) => (
                        <button
                          key={idx}
                          role="listitem"
                          onClick={() => setSearchQuery(suggestion)}
                          aria-label={`Use suggestion ${suggestion}`}
                          className="px-2.5 py-1 sm:px-3 sm:py-1.5 bg-[#f4f4f4] text-[#03045E] text-[10px] sm:text-xs font-extrabold rounded-full border-2 border-[#03045E]/25 hover:border-[#2C7FFF] transition-colors flex items-center gap-1 cursor-pointer w-full"
                        >
                          <svg className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                          <span className="truncate">{suggestion}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  
                  <div className="flex flex-col gap-1 sm:gap-1.5">
                    <label htmlFor="salary-filter" className={`text-[10px] sm:text-xs font-extrabold uppercase tracking-widest ${isDarkScreen ? 'text-white' : 'text-[#03045E]'}`}>
                      Salary Range
                    </label>
                    <select
                      id="salary-filter"
                      aria-label="Filter by Salary Range"
                      value={selectedSalary}
                      onChange={(e) => setSelectedSalary(e.target.value)}
                      className={`w-full p-3 border-2 border-[#03045E]/25 rounded-xl bg-white font-bold outline-none cursor-pointer appearance-none text-xs sm:text-sm text-[#03045E] focus:border-[#2C7FFF]`}
                    >
                      <option value="Any">All Salaries</option>
                      {availableSalaries.map(salary => (
                        <option key={salary} value={salary}>{salary}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1 sm:gap-1.5">
                    <label htmlFor="industry-filter" className={`text-[10px] sm:text-xs font-extrabold uppercase tracking-widest ${isDarkScreen ? 'text-white' : 'text-[#03045E]'}`}>
                      Industry
                    </label>
                    <select
                      id="industry-filter"
                      aria-label="Filter by Industry"
                      value={selectedIndustry}
                      onChange={(e) => setSelectedIndustry(e.target.value)}
                      className={`w-full p-3 border-2 border-[#03045E]/25 rounded-xl bg-white font-bold outline-none cursor-pointer appearance-none text-xs sm:text-sm text-[#03045E] focus:border-[#2C7FFF]`}
                    >
                      <option value="Any">All Industries</option>
                      {availableIndustries.map(industry => (
                        <option key={industry} value={industry}>{industry}</option>
                      ))}
                    </select>
                  </div>

                  {/* --- RADIUS SLIDER (SYNCED TO PROFILE) --- */}
                  <div className="flex flex-col gap-1 sm:gap-1.5 sm:col-span-2 mt-1">
                    <div className="flex justify-between items-center">
                      <label htmlFor="radius-filter" className={`text-[10px] sm:text-xs font-extrabold uppercase tracking-widest ${isDarkScreen ? 'text-white' : 'text-[#03045E]'}`}>
                        Maximum Distance
                      </label>
                      <span className="text-[10px] sm:text-xs font-black text-[#2C7FFF]">{radiusFilter} km</span>
                    </div>
                    <input
                      id="radius-filter"
                      type="range"
                      min="1"
                      max="100"
                      value={radiusFilter}
                      onChange={(e) => handleRadiusChange(Number(e.target.value))}
                      aria-label={`Adjust maximum distance to ${radiusFilter} kilometers`}
                      className="w-full h-2 bg-[#03045E]/10 rounded-lg appearance-none cursor-pointer accent-[#2C7FFF] mt-1"
                    />
                  </div>
                  
                </div>
              </div>

              <hr aria-hidden="true" className="border-[#03045E]/15" />

              <div role="group" aria-label="Filter by skills">
                <span aria-hidden="true" className={`text-[10px] sm:text-xs font-extrabold text-[#03045E] uppercase tracking-widest mb-2 sm:mb-3 block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded`} tabIndex="0">Filter by Skills</span>
                <div className="flex flex-wrap gap-1.5 sm:gap-2 min-w-0">
                  {availableSkills.map(skill => (
                    <button 
                      key={skill} onClick={() => toggleSkill(skill)}
                      aria-label={`Filter by skill ${skill}`}
                      aria-pressed={selectedSkills.includes(skill)}
                      className={`px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[10px] sm:text-xs font-extrabold rounded-lg border-2 transition-all cursor-pointer inline-flex items-center gap-1 ${
                        selectedSkills.includes(skill)
                          ? `bg-[#2C7FFF] ${isDarkScreen ? '!text-black' : '!text-white'} border-[#2C7FFF]`
                          : 'bg-white text-[#03045E] border-[#03045E]/25 hover:border-[#2C7FFF]'
                      }`}
                    >
                      {selectedSkills.includes(skill) && (
                        <svg aria-hidden="true" className="w-2.5 h-2.5 sm:w-3 sm:h-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                      )}
                      {skill}
                    </button>
                  ))}
                </div>
              </div>

              <div role="group" aria-label="Filter by accommodations">
                <span aria-hidden="true" className={`text-[10px] sm:text-xs font-extrabold text-[#03045E] uppercase tracking-widest mb-2 sm:mb-3 block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded`} tabIndex="0">Filter by Accommodations</span>
                <div className="flex flex-wrap gap-1.5 sm:gap-2 min-w-0">
                  {availableAccs.map(acc => (
                    <button 
                      key={acc} onClick={() => toggleAcc(acc)}
                      aria-label={`Filter by accommodation ${acc}`}
                      aria-pressed={selectedAccs.includes(acc)}
                      className={`px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[10px] sm:text-xs font-extrabold rounded-lg border-2 transition-all cursor-pointer inline-flex items-center gap-1 ${
                        selectedAccs.includes(acc)
                          ? `bg-[#2C7FFF] ${isDarkScreen ? '!text-black' : '!text-white'} border-[#2C7FFF]`
                          : 'bg-white text-[#03045E] border-[#03045E]/25 hover:border-[#2C7FFF]'
                      }`}
                    >
                      {selectedAccs.includes(acc) && (
                        <svg aria-hidden="true" className="w-2.5 h-2.5 sm:w-3 sm:h-3" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                      )}
                      {acc}
                    </button>
                  ))}
                </div>
              </div>

              {(searchQuery || selectedSalary !== 'Any' || selectedIndustry !== 'Any' || selectedSkills.length > 0 || selectedAccs.length > 0) && (
                <div className="flex justify-end pt-1.5 sm:pt-2 border-t border-[#03045E]/15">
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedSalary('Any');
                      setSelectedIndustry('Any');
                      setSelectedSkills([]);
                      setSelectedAccs([]);
                      handleRadiusChange(100);
                    }}
                    aria-label="Clear All Filters"
                    className={`text-[11px] sm:text-sm font-extrabold hover:underline cursor-pointer transition ${isDarkScreen ? '!text-black hover:!text-black' : 'text-[#2C7FFF] hover:text-[#03045E]'}`}
                  >
                    Clear All Filters
                  </button>
                </div>
              )}
            </section>
            </>
          )}
        </div>
      </section>

        {weeklyUsage.used > 0 && (
      <div
        role="status"
        aria-live="polite"
        aria-label={`You have used ${weeklyUsage.used} of ${weeklyUsage.hardCap} applications this week.`}
        className={`p-3 sm:p-4 rounded-xl border-2 text-xs sm:text-sm font-bold ${
          weeklyUsage.used >= weeklyUsage.hardCap
            ? 'bg-red-50 border-red-500 text-red-700'
            : weeklyUsage.used >= weeklyUsage.softCap
              ? 'bg-amber-50 border-amber-500 text-amber-700'
              : (isDarkScreen ? 'bg-[#111111] border-white/20 text-white' : 'bg-white border-[#03045E]/20 text-[#03045E]')
        }`}
      >
        Applications this week: <strong>{weeklyUsage.used} / {weeklyUsage.hardCap}</strong>
        {weeklyUsage.used >= weeklyUsage.hardCap && ' — weekly limit reached. Your allowance resets next Monday.'}
        {weeklyUsage.used >= weeklyUsage.softCap && weeklyUsage.used < weeklyUsage.hardCap &&
          ' — consider focusing on your top Smart Matches.'}
      </div>
    )}

   <section ref={jobListingsRef} role="region" aria-label="Job listings" className="flex flex-col gap-4 sm:gap-8 scroll-mt-24">
      {filteredJobs.length > 0 ? (
        <div className="flex flex-col gap-6 w-full">
          <div role="list" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 w-full items-stretch">
                            {currentJobs.map(job => {
                const hasApplied = checkHasApplied(job.id);
                const isHighlighted = String(highlightId) === String(job.id);

                return (
                  <div
                    key={job.id}
                    id={`job-${job.id}`}
                    role="article"
                    aria-label={`Job opening for ${job.job_title} at ${job.company_name}`}
                    className={`p-4 sm:p-6 rounded-xl sm:rounded-2xl shadow-md border-2 flex flex-col justify-between gap-4 h-full transition-all duration-500 ${
                      isDarkScreen ? 'bg-black border-white/20' : 'bg-white border-[#03045E]/20'
                    } ${
                      hasApplied ? (isDarkScreen ? 'opacity-60' : 'opacity-85 bg-[#f4f4f4]') : ''
                    } ${
                      isHighlighted 
                        ? 'animate-bounce ring-4 ring-[#2C7FFF] shadow-[0_0_20px_rgba(44,127,255,0.5)] z-10 scale-[1.02]' 
                        : ''
                    }`}
                  >
                    {/* TOP SECTION: Badges, Title, Company */}
                    <div className="flex flex-col gap-3">
                      
                      {/* Badges Row */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div 
                          tabIndex="0"
                          aria-label={`Overall match score: ${job.match_percentage || 0} percent.`}
                          className={`flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full border-2 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] ${getMatchColor(job.match_percentage || 0, isDarkScreen)}`}
                        >
                          <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
                            <circle cx="12" cy="12" r="10" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                          <span aria-hidden="true" className="text-[10px] sm:text-xs font-extrabold uppercase tracking-widest">
                            {job.match_percentage || 0}% MATCH
                          </span>
                        </div>
                        <div 
                          tabIndex="0"
                          aria-label={`Distance: ${job.distance_km || '0.0'} kilometers away.`}
                          className={`flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full border-2 shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] ${getDistanceBadgeStyles(job.distance_km, isDarkScreen)}`}
                        >
                          <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span aria-hidden="true" className="text-[10px] sm:text-xs font-extrabold uppercase tracking-widest">
                            {job.distance_km || '0.0'} KM AWAY
                          </span>
                        </div>
                      </div>

                                        {/* Title & Company Row */}
                      <div 
                        tabIndex="0"
                        aria-label={`Job Title: ${job.job_title}. Company: ${job.company_name}.`}
                        className="flex items-start gap-2 sm:gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] rounded-lg p-1 -m-1 w-full"
                      >
                        <CompanyLogo logoUrl={job.company_logo} companyName={job.company_name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <h2 aria-hidden="true" className={`text-base sm:text-lg font-extrabold truncate leading-tight ${isDarkScreen ? 'text-white' : 'text-[#03045E]'}`}>
                            {job.job_title}
                          </h2>
                          <p aria-hidden="true" className="text-xs sm:text-sm font-bold text-[#2C7FFF] truncate">
                            {job.company_name}
                          </p>
                          
                          {/* FIXED: Uses flex-wrap so it drops to the next line instead of cutting off */}
                          <div aria-hidden="true" className={`text-[10px] sm:text-xs font-bold mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 leading-tight ${isDarkScreen ? 'text-white/70' : 'text-[#03045E]/70'}`}>
                            <span>{job.job_type || 'Full-time'}</span>
                            {job.working_hours_per_week != null && (
                              <>
                                <span className="opacity-50 font-black">·</span>
                                <span>{job.working_hours_per_week} hrs/week</span>
                              </>
                            )}
                            {job.work_schedule && (
                              <>
                                <span className="opacity-50 font-black">·</span>
                                <span>{job.work_schedule}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Overview Row */}
                      <JobCardDescription 
                        description={job.job_description} 
                        isExpanded={expandedJobs.includes(job.id)}
                        onToggle={() => toggleExpand(job.id)}
                        isDarkScreen={isDarkScreen}
                      />
                    </div>

                    {/* BOTTOM SECTION: Breakdown & Buttons */}
                                       <div className="flex flex-col gap-2 mt-auto">
                      
                      <div className="flex gap-2 w-full mt-2">
                        <button
                          onClick={() => openModal(job)}
                          aria-label={`View full details for ${job.job_title} at ${job.company_name}`}
                          className={`flex-1 py-2.5 sm:py-3 rounded-lg sm:rounded-xl font-extrabold text-[11px] sm:text-sm transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer border-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] ${
                            isDarkScreen 
                              ? 'bg-black border-white/30 text-white hover:border-white' 
                              : 'bg-white border-[#03045E]/25 text-[#03045E] hover:border-[#03045E]'
                          }`}
                        >
                          View Details
                        </button>
                        
                        {hasApplied ? (
                          <button
                            disabled
                            aria-label={`Already applied for ${job.job_title}. This button is disabled.`}
                            className="flex-1 py-2.5 sm:py-3 rounded-lg sm:rounded-xl font-extrabold text-[11px] sm:text-sm transition-all duration-200 flex items-center justify-center gap-2 bg-[#10B981]/15 text-[#10B981] border-2 border-[#10B981]/30 cursor-not-allowed"
                          >
                            <svg aria-hidden="true" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                            Applied
                          </button>
                        ) : isHiredInJobType(job.job_type) ? (
                          <button
                            disabled
                            aria-label={`Already hired for a ${job.job_type || 'Full-time'} role. Cannot apply.`}
                            className="flex-1 py-2.5 sm:py-3 rounded-lg sm:rounded-xl font-extrabold text-[11px] sm:text-sm transition-all duration-200 flex items-center justify-center gap-2 bg-[#f4f4f4] text-[#03045E]/40 border-2 border-[#03045E]/10 cursor-not-allowed"
                          >
                            Already Hired ({job.job_type || 'Full-time'})
                          </button>
                        ) : (
                          <button
                            onClick={() => openApplyModal(job)}
                            className={`flex-1 py-2.5 sm:py-3 rounded-lg sm:rounded-xl font-extrabold text-[11px] sm:text-sm transition-all duration-200 shadow-sm flex items-center justify-center gap-2 border-2 ${
                              isDarkScreen 
                                ? 'bg-white text-black border-white hover:bg-gray-200' 
                                : 'bg-[#2C7FFF] text-white border-[#2C7FFF] hover:bg-[#1a5ce6]'
                            }`}
                          >
                            Apply Now
                            <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
         
          </div>
          {totalPages > 1 && (
            <div className={`flex justify-between items-center gap-3 w-full pt-3 border-t-2 ${isDarkScreen ? 'border-white/15' : 'border-[#03045E]/10'}`}>
              <button
                onClick={handlePrevPage}
                disabled={currentPage === 1}
                className={`px-4 py-2 sm:px-5 sm:py-2.5 rounded-lg font-black text-[10px] sm:text-xs uppercase tracking-wider transition-all cursor-pointer border-2 disabled:opacity-50 disabled:cursor-not-allowed ${isDarkScreen ? 'bg-black text-white border-white/30' : 'bg-white text-[#03045E] border-[#03045E]/30'}`}
              >
                Previous
              </button>
              <span className={`text-[10px] sm:text-xs font-black ${isDarkScreen ? 'text-white/70' : 'text-[#03045E]/70'}`}>
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={handleNextPage}
                disabled={currentPage === totalPages}
                className={`px-4 py-2 sm:px-5 sm:py-2.5 rounded-lg font-black text-[10px] sm:text-xs uppercase tracking-wider transition-all cursor-pointer border-2 disabled:opacity-50 disabled:cursor-not-allowed ${isDarkScreen ? 'bg-black text-white border-white/30' : 'bg-white text-[#03045E] border-[#03045E]/30'}`}
              >
                Next
              </button>
            </div>
          )}
        </div>
              ) : (
          <div role="status" aria-label="No jobs match your filters. Try adjusting your search criteria." className="col-span-full p-6 sm:p-12 rounded-2xl sm:rounded-3xl border-2 border-dashed border-[#03045E]/30 bg-white flex flex-col items-center justify-center text-center min-h-[220px] sm:min-h-[280px]">
            <div aria-hidden="true" className="w-12 h-12 sm:w-16 sm:h-16 bg-[#2C7FFF]/15 rounded-full flex items-center justify-center mb-4 sm:mb-5 border-2 border-[#2C7FFF]/30 text-[#2C7FFF]">
              <svg className="w-6 h-6 sm:w-8 sm:h-8" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
              </svg>
            </div>
            <h3 className="text-base sm:text-xl font-black text-[#03045E] mb-2">
              No {activeTab === 'applied' ? 'applied' : 'available'} jobs found
            </h3>
            <p className="text-xs sm:text-sm font-bold text-[#03045E]/70 max-w-md mb-4 leading-relaxed">
              {activeTab === 'applied' 
                ? "You haven't applied to any jobs yet. Head over to the Available Jobs tab to find your next opportunity!" 
                : "Try adjusting your search criteria, or ensure your profile settings reflect your true availability."}
            </p>
            {activeTab === 'available' && (
              <button
                onClick={() => { 
                  setSearchQuery(''); 
                  setSelectedSalary('Any'); 
                  setSelectedIndustry('Any'); 
                  setSelectedSkills([]); 
                  setSelectedAccs([]); 
                  handleRadiusChange(100);
                }}
                aria-label="Clear all filters"
                className={`px-4 py-2 sm:px-5 sm:py-2.5 bg-[#2C7FFF] font-black text-xs sm:text-sm rounded-xl sm:rounded-2xl transition border-2 border-[#2C7FFF] cursor-pointer ${isDarkScreen ? '!text-black border-black' : '!text-white'}`}
              >
                Clear all filters
              </button>
            )}
            {activeTab === 'applied' && (
              <button
                onClick={() => setActiveTab('available')}
                aria-label="Go to Available Jobs"
                className={`px-4 py-2 sm:px-5 sm:py-2.5 bg-[#2C7FFF] font-black text-xs sm:text-sm rounded-xl sm:rounded-2xl transition border-2 border-[#2C7FFF] cursor-pointer ${isDarkScreen ? '!text-black border-black' : '!text-white'}`}
              >
                Browse Available Jobs
              </button>
            )}
          </div>
        )}
      </section>

      {selectedJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="job-modal-title"
          className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 backdrop-blur-[1px] animate-in fade-in transition-all duration-300"
          style={{ backgroundColor: isDarkScreen ? 'rgba(0, 0, 0, 0.75)' : 'rgba(72, 71, 71, 0.6)', filter: 'none' }}
        >
          <div
            ref={modalRef}
            onKeyDown={handleKeyDown}
            tabIndex={-1}
            className="bg-white p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto relative shadow-[0_25px_60px_rgba(3,4,94,0.25)] border-2 border-[#03045E]/30 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none'] focus:outline-none"
          >
            
            <button
              ref={closeButtonRef}
              onClick={closeModal}
              aria-label="Close dialog"
              className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5 w-8 h-8 sm:w-10 sm:h-10 bg-black border-2 border-white text-white rounded-full flex items-center justify-center font-black transition cursor-pointer text-xs sm:text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2"
            >
              ✕
            </button>

            {modalView === 'details' ? (

              <section aria-label={`Job details for ${selectedJob.job_title} at ${selectedJob.company_name}`} className="animate-fadeIn">
                <div className="pr-10 sm:pr-12 mb-4 sm:mb-6 border-b-2 border-[#03045E]/15 pb-4 sm:pb-6">
                  <div 
                    tabIndex="0" 
                    aria-label={`Job title: ${selectedJob.job_title} at ${selectedJob.company_name}`}
                    className="flex items-start gap-3 sm:gap-4 w-fit group text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded-lg p-1 -m-1"
                  >
                    <CompanyLogo
                      logoUrl={selectedJob.company_logo}
                      companyName={selectedJob.company_name}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 id="job-modal-title" className="text-lg sm:text-3xl font-black text-[#03045E] break-words transition-all group-hover:text-[#03045e]">{selectedJob.job_title}</h2>
                     <p className="text-sm sm:text-xl font-black text-[#2C7FFF] mt-0.5 sm:mt-1 break-words transition-all group-hover:text-[#2C7FFF]">{selectedJob.company_name}</p>
                      <p className={`text-[11px] sm:text-sm font-bold mt-1 ${isDarkScreen ? 'text-white/80' : 'text-[#03045E]/80'}`}>
                        {selectedJob.job_type || 'Full-time'}
                        {selectedJob.working_hours_per_week != null && ` · ${selectedJob.working_hours_per_week} hrs/week`}
                        {selectedJob.work_schedule && ` · ${selectedJob.work_schedule}`}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-8">
                  <div className="md:col-span-2 min-w-0 w-full flex flex-col gap-5 sm:gap-8">
                    
                    {selectedJob.latitude && selectedJob.longitude && (
                      <div>
                        <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-3 sm:mb-4">
                          {selectedJob.match_percentage && (
                            <span tabIndex="0" aria-label={`Match score ${selectedJob.match_percentage} percent`} className={`px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[10px] sm:text-xs font-black rounded-full border-2 flex items-center gap-1 sm:gap-1.5 uppercase tracking-wide w-fit focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 ${getMatchColor(selectedJob.match_percentage, isDarkScreen)} ${isDarkScreen ? 'text-black' : ''}`}>
                              <svg aria-hidden="true" className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${isDarkScreen ? 'text-black' : 'text-[#03045E]'}`} fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" fill="none"/>
                                <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="2.5" fill="none"/>
                                <circle cx="12" cy="12" r="2" fill="currentColor"/>
                              </svg>
                              {selectedJob.match_percentage}% Overall Match
                            </span>
                          )}
                                                  {selectedJob.distance_km && (
                            <span
                              tabIndex="0"
                              aria-label={`Distance ${selectedJob.distance_km} kilometers away`}
                              className={`inline-flex px-2.5 py-1 sm:px-3.5 sm:py-1.5 border-2 text-[10px] sm:text-xs font-black uppercase tracking-wide rounded-full items-center gap-1 sm:gap-1.5 w-fit focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 ${getDistanceBadgeStyles(selectedJob.distance_km, isDarkScreen)}`}
                            >
                              <svg aria-hidden="true" className="w-3 h-3 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                              </svg>
                              {selectedJob.distance_km} km away
                            </span>
                          )}
                        </div>
                        
                        <h3 className="text-[10px] sm:text-xs font-black text-[#03045E]/70 uppercase tracking-widest mb-2 sm:mb-3">Job Location</h3>
                        
                        <div role="region" aria-label={`Map showing job location for ${selectedJob.job_title}`} className="w-full max-w-full min-w-0 h-40 sm:h-48 rounded-xl sm:rounded-2xl overflow-hidden border-2 border-[#03045E]/20 shadow-sm relative z-0">
                          <MapContainer 
                            center={[Number(selectedJob.latitude), Number(selectedJob.longitude)]} 
                            zoom={15} 
                            scrollWheelZoom={false} 
                            style={{ height: '100%', width: '100%', zIndex: 1 }}
                          >
                            <TileLayer
                              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                              attribution='&copy; OpenStreetMap contributors'
                            />
                            <Marker position={[Number(selectedJob.latitude), Number(selectedJob.longitude)]}>
                              <Popup>
                                <div className="flex flex-col items-center justify-center gap-2 p-1 min-w-[140px]">
                                  <span className={`font-extrabold ${isDarkScreen ? '!text-black' : 'text-[#03045E]'} text-xs text-center leading-tight`}>
                                    {selectedJob.company_name}
                                  </span>
                                                                    <a
                                    href={`https://www.google.com/maps?q=${selectedJob.latitude},${selectedJob.longitude}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`bg-[#2C7FFF] ${isDarkScreen ? '!text-black' : 'text-white'} px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider hover:bg-[#03045E] transition-colors flex items-center justify-center gap-1.5 no-underline shadow-sm w-full`}
                                  >
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                                    </svg>
                                    Open in Maps
                                  </a>
                                </div>
                              </Popup>
                            </Marker>
                          </MapContainer>
                        </div>

                      </div>
                    )}

                    <div role="region" aria-label="Job description">
                      <h3 tabIndex="0" aria-label="Job Description" className="text-[10px] sm:text-xs font-black text-[#03045E]/70 uppercase tracking-widest mb-2 sm:mb-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded w-fit">Job Description</h3>
                      <p tabIndex="0" aria-label={`Job Description: ${selectedJob.job_description}`} className="text-xs sm:text-base text-[#03045E] font-bold whitespace-pre-wrap leading-relaxed break-words focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded p-1 -m-1">{selectedJob.job_description}</p>
                    </div>

                  {selectedJob.company_description && selectedJob.company_description.trim() && (
                      <div role="region" aria-label="About the Company">
                        <h3
                          tabIndex="0"
                          aria-label="About the Company"
                          className="text-[10px] sm:text-xs font-black text-[#03045E]/70 uppercase tracking-widest mb-2 sm:mb-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded w-fit"
                        >
                          About the Company
                        </h3>
                        <p
                          tabIndex="0"
                          aria-label={`About the Company: ${selectedJob.company_description}`}
                          className="text-xs sm:text-base text-[#03045E] font-bold whitespace-pre-wrap leading-relaxed break-words focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded p-1 -m-1"
                        >
                          {selectedJob.company_description}
                        </p>
                      </div>
                    )}
                    
                    {/* --- 1. SKILL COMPARISON (UNIFIED CHECKMARK WITH FULL TALKBACK SUPPORT) --- */}
                    <div role="region" aria-label="Required Skills and AI Comparison">
                      <h3 tabIndex="0" aria-label="Required Skills" className="text-[10px] sm:text-xs font-black text-[#03045E]/70 uppercase tracking-widest mb-2 sm:mb-3 focus:outline-none rounded w-fit">
                        Required Skills
                      </h3>
                      
                      <div className="flex flex-wrap gap-1.5 sm:gap-2 w-full min-w-0" role="list" aria-label="List of required skills">
                        {safeParse(selectedJob.required_skills).map((skill, i) => {
                          const hasExactMatch = applicantSkills.includes(skill.toLowerCase());
                          const isSemanticMatch = !hasExactMatch && selectedJob.semantic_similarity_raw >= 0.5;
                          
                          // Both exact match and SBERT semantic match result in a valid match
                          const isMatched = hasExactMatch || isSemanticMatch;
                          
                          // Detailed screen reader aria-label for accessibility compliance
                          let ariaLabelText = `Required skill: ${skill}. `;
                          if (hasExactMatch) {
                            ariaLabelText += "Your profile has an exact keyword match for this skill.";
                          } else if (isSemanticMatch) {
                            ariaLabelText += "Your profile successfully matches this requirement through smart AI semantic analysis.";
                          } else {
                            ariaLabelText += "You do not currently have this skill listed in your profile.";
                          }

                          return (
                            <span 
                              key={i} 
                              role="listitem"
                              tabIndex="0" 
                              aria-label={ariaLabelText}
                              className={`px-2.5 py-1 sm:px-3 sm:py-1.5 text-[10px] sm:text-sm font-black rounded-lg sm:rounded-xl border-2 flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 transition-all ${
                                isMatched 
                                  ? `bg-[#2C7FFF]/15 border-[#2C7FFF] ${isDarkScreen ? 'text-black' : 'text-[#03045E]'}` 
                                  : 'bg-[#f4f4f4] text-[#03045E]/60 border-[#03045E]/15'
                              }`}>
                              
                              {/* Unified Checkmark Icon for BOTH Exact and SBERT Matches (Hidden from Screen Reader since aria-label handles it) */}
                              {isMatched && (
                                <svg aria-hidden="true" className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${isDarkScreen ? 'text-black' : 'text-[#2C7FFF]'}`} fill="none" stroke="currentColor" strokeWidth="4" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"></path>
                                </svg>
                              )}
                              
                              {!isMatched && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#03045E]/30"></span>}
                              
                              <span aria-hidden="true">{skill}</span>
                            </span>
                          );
                        })}
                      </div>

                      {/* Context Container showing Profile Skills directly below with TalkBack support */}
                      <div 
                        tabIndex="0"
                        aria-label={`Your Profile Skills: ${profile.skills ? safeParse(profile.skills).join(', ') : 'No skills listed'}. These skills are automatically compared against job requirements using our semantic matching engine.`}
                        className={`mt-3 p-3 rounded-xl border-2 border-dashed flex flex-col gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] ${isDarkScreen ? 'border-white/20 bg-white/5' : 'border-[#03045E]/20 bg-white'}`}
                      >
                         <span aria-hidden="true" className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-[#03045E]/60">Your Profile Skills</span>
                         <p aria-hidden="true" className={`text-[11px] sm:text-xs font-bold leading-relaxed ${isDarkScreen ? 'text-white' : 'text-[#03045E]'}`}>
                            {profile.skills ? safeParse(profile.skills).join(' • ') : 'No skills listed'}
                         </p>
                      </div>
                    </div>
                    
                    {/* --- 2. ACCOMMODATIONS COMPARISON (NO 'X' MARK) --- */}
                    <div role="region" aria-label="Accommodations comparison" className="mt-6">
                      <h3 tabIndex="0" aria-label="Accommodations Comparison" className="text-[10px] sm:text-xs font-black text-[#03045E]/70 uppercase tracking-widest mb-2 sm:mb-3 focus:outline-none rounded w-fit">Accommodations Comparison</h3>
                      <div className="flex flex-wrap gap-1.5 sm:gap-2" role="list" aria-label="List of accommodations">
                        {safeParse(selectedJob.provided_accommodations).map((acc, i) => {
                          const hasAcc = applicantAccoms.includes(acc.toLowerCase());
                          
                          let ariaLabelText = `Accommodation: ${acc}. `;
                          if (hasAcc) ariaLabelText += "You need this accommodation and it is provided.";
                          else ariaLabelText += "You do not require this accommodation.";

                          return (
                            <span key={i} role="listitem" tabIndex="0" aria-label={ariaLabelText} className={`px-2.5 py-1 sm:px-3 sm:py-1.5 text-[10px] sm:text-sm font-black rounded-lg sm:rounded-xl border-2 flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 ${hasAcc ? `bg-[#2C7FFF]/15 border-[#2C7FFF] ${isDarkScreen ? 'text-black' : 'text-[#03045E]'}` : 'bg-[#f4f4f4] text-[#03045E]/70 border-[#03045E]/20'}`}>
                              {hasAcc && <svg aria-hidden="true" className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${isDarkScreen ? 'text-black' : 'text-[#03045E]'}`} fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"></path></svg>}
                              
                              {/* The '✕' has been completely removed for missing accommodations */}
                              <span aria-hidden="true">{acc}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* --- 3. ACCEPTED DISABILITIES COMPARISON (NO 'X' MARK) --- */}
                    <div role="region" aria-label="Accepted disabilities comparison" className="mt-6">
                      <h3 tabIndex="0" aria-label="Accepted Disabilities Comparison" className="text-[10px] sm:text-xs font-black text-[#03045E]/70 uppercase tracking-widest mb-2 sm:mb-3 focus:outline-none rounded w-fit">Accepted Disabilities Comparison</h3>
                      <div className="flex flex-wrap gap-1.5 sm:gap-2" role="list" aria-label="List of accepted disabilities">
                        {safeParse(selectedJob.accepted_disabilities).length > 0 ? (
                          safeParse(selectedJob.accepted_disabilities).map((disability, i) => {
                            const isSupported = applicantDisabilities.some(d => d.includes(disability.toLowerCase()));
                            
                            let ariaLabelText = `Disability: ${disability}. `;
                            if (isSupported) ariaLabelText += "Your specific disability is explicitly supported.";
                            else ariaLabelText += "Not applicable to your profile.";

                            return (
                              <span key={i} role="listitem" tabIndex="0" aria-label={ariaLabelText} className={`px-2.5 py-1 sm:px-3 sm:py-1.5 text-[10px] sm:text-sm font-black rounded-lg sm:rounded-xl border-2 flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 ${isSupported ? `bg-[#2C7FFF]/15 border-[#2C7FFF] ${isDarkScreen ? 'text-black' : 'text-[#03045E]'}` : 'bg-[#f4f4f4] text-[#03045E]/70 border-[#03045E]/20'}`}>
                                {isSupported && <svg aria-hidden="true" className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${isDarkScreen ? 'text-black' : 'text-[#03045E]'}`} fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"></path></svg>}
                                
                                {/* The '✕' has been completely removed for missing disabilities */}
                                <span aria-hidden="true">{disability}</span>
                              </span>
                            );
                          })
                        ) : (
                          <span tabIndex="0" className="text-xs sm:text-sm font-bold text-[#03045E]/60 italic focus:outline-none rounded">None specified for this posting</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <aside role="region" aria-label="Job summary and contact information" className="flex flex-col gap-4 sm:gap-6 bg-[#f4f4f4] p-4 sm:p-6 rounded-xl sm:rounded-2xl border-2 border-[#03045E]/20 h-fit">
                    <div>
                      <h3 tabIndex="0" aria-label="Salary Range" className="text-[10px] sm:text-xs font-black text-[#03045E]/70 uppercase tracking-widest mb-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded w-fit">Salary Range</h3>
                      <p tabIndex="0" aria-label={`Salary Range: ${selectedJob.salary_range || 'Not specified'}`} className="font-black text-[#03045E] text-sm sm:text-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded p-1 -m-1">{selectedJob.salary_range || 'Not specified'}</p>
                    </div>
                    
                    <div>
                      <h3 tabIndex="0" aria-label="Benefits" className="text-[10px] sm:text-xs font-black text-[#03045E]/70 uppercase tracking-widest mb-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded w-fit">Benefits</h3>
                      <p tabIndex="0" aria-label={`Benefits: ${safeParse(selectedJob.benefits).join(', ') || 'Not specified'}`} className="text-xs sm:text-sm text-[#03045E] font-bold leading-relaxed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded p-1 -m-1">
                        {safeParse(selectedJob.benefits).join(' • ') || 'Not specified'}
                      </p>
                    </div>

                    <div className="pt-4 border-t-2 border-[#03045E]/15">
                      <h3 tabIndex="0" aria-label="Contact Info" className="text-[10px] sm:text-xs font-black text-[#03045E]/70 uppercase tracking-widest mb-2 sm:mb-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded w-fit">Contact Info</h3>
                      <div className="flex flex-col gap-2 sm:gap-3">
                        <div tabIndex="0" role="text" aria-label={`Email: ${selectedJob.contact_email || selectedJob.email || 'Not provided'}`} className="flex items-center gap-2 sm:gap-2.5 text-xs sm:text-sm text-[#03045E] font-bold break-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded p-1 -m-1">
                          <svg aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#2C7FFF]" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
                          {selectedJob.contact_email || selectedJob.email || 'Not provided'}
                        </div>
                        <div tabIndex="0" role="text" aria-label={`Phone: ${selectedJob.contact_number || selectedJob.phone || 'Not provided'}`} className="flex items-center gap-2 sm:gap-2.5 text-xs sm:text-sm text-[#03045E] font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded p-1 -m-1">
                          <svg aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#2C7FFF]" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg>
                          {selectedJob.contact_number || selectedJob.phone || 'Not provided'}
                        </div>
                        
                        <div tabIndex="0" role="text" aria-label={`Address: ${selectedJob.workplace_address || selectedJob.company_address || selectedJob.address || selectedJob.location || 'Address not provided'}`} className="flex items-start gap-2 sm:gap-2.5 text-xs sm:text-sm text-[#03045E] font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2C7FFF] focus-visible:ring-offset-2 rounded p-1 -m-1">
                          <svg aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#2C7FFF] mt-0.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                          </svg>
                          <span className="leading-tight">
                            {selectedJob.workplace_address || selectedJob.company_address || selectedJob.address || selectedJob.location || 'Address not provided'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 pt-4 sm:pt-6 border-t-2 border-[#03045E]/15">
                      <button 
                        onClick={() => openApplyModal(selectedJob)}
                        disabled={checkHasApplied(selectedJob.id) || isHiredInJobType(selectedJob.job_type)}
                        aria-label={
                          checkHasApplied(selectedJob.id) ? 'Already applied' : 
                          isHiredInJobType(selectedJob.job_type) ? `Already hired for a ${selectedJob.job_type} role` : 
                          'Apply now'
                        }
                        style={(!checkHasApplied(selectedJob.id) && !isHiredInJobType(selectedJob.job_type)) ? { color: '#ffffff' } : undefined}
                        className={`py-3 sm:py-4 px-4 sm:px-6 font-black text-xs sm:text-sm rounded-xl sm:rounded-2xl transition w-full border-2 ${
                          checkHasApplied(selectedJob.id) || isHiredInJobType(selectedJob.job_type)
                            ? 'bg-gray-300 text-gray-500 border-gray-300 cursor-not-allowed opacity-70' 
                            : `${isDarkScreen ? 'bg-black border-white cursor-pointer' : 'bg-[#2C7FFF] border-[#2C7FFF] cursor-pointer'}`
                        }`}
                      >
                        {checkHasApplied(selectedJob.id) ? (
                          <span className="inline-flex items-center justify-center gap-1 sm:gap-1.5">
                            <svg aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                            Already Applied
                          </span>
                        ) : isHiredInJobType(selectedJob.job_type) ? (
                          <span className="inline-flex items-center justify-center gap-1 sm:gap-1.5">
                            Already Hired ({selectedJob.job_type || 'Full-time'})
                          </span>
                        ) : (
                          'Apply Now'
                        )}
                      </button>
                    </div>
                  </aside>
                </div>
              </section>
            ) : modalView === 'unverified' ? (
              <section role="status" aria-label="Verification Pending. Your PWD ID is currently being reviewed by our admin." className="animate-fadeIn max-w-lg mx-auto text-center py-6 sm:py-8">
                <div aria-hidden="true" className="w-16 h-16 sm:w-20 sm:h-20 bg-[#2C7FFF]/15 text-[#2C7FFF] rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6 border-2 border-[#2C7FFF]/40">
                  <svg className="w-8 h-8 sm:w-10 sm:h-10" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                </div>
                <h2 className="text-lg sm:text-2xl font-black text-[#03045E] mb-2 sm:mb-3">Verification Pending</h2>
                <p className="text-xs sm:text-base text-[#03045E] font-bold mb-6 sm:mb-8 leading-relaxed">
                  Your PWD ID is currently being reviewed by our admin. Once your account is fully verified, this security lock will be removed and you can start applying to jobs!
                </p>
                <button onClick={() => setModalView('details')} aria-label="Back to Job Details" className="py-3 sm:py-3.5 px-4 sm:px-6 bg-[#2C7FFF] text-white font-black text-xs sm:text-sm rounded-xl sm:rounded-2xl border-2 border-[#2C7FFF] transition cursor-pointer w-full">
                  Back to Job Details
                </button>
              </section>
            ) : (
              <section aria-label="Application form" className="animate-fadeIn w-full">
                <button onClick={() => setModalView('details')} aria-label="Back to Job Details" className="text-xs sm:text-sm font-black text-[#2C7FFF] hover:underline mb-4 sm:mb-6 flex items-center gap-1 sm:gap-1.5 cursor-pointer">
                  <svg aria-hidden="true" className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                  Back to Job Details
                </button>
                <h2 tabIndex="0" role="heading" aria-level="2" aria-label="Submit Application" title="Submit Application" className="text-lg sm:text-3xl font-black text-[#03045E] mb-1 sm:mb-2 focus:outline-none">Submit Application</h2>
                                             <p tabIndex="0" role="text" aria-label={`Applying for ${selectedJob.job_title} at ${selectedJob.company_name}`} title={`Applying for ${selectedJob.job_title} at ${selectedJob.company_name}`} className="text-xs sm:text-base text-[#03045E] mb-2 font-bold focus:outline-none">Applying for <span className="font-black text-[#2C7FFF]">{selectedJob.job_title}</span> at {selectedJob.company_name}</p>
                <p className="text-[11px] sm:text-sm font-bold mb-6 sm:mb-8 text-[#03045E]/80">
                  {selectedJob.job_type || 'Full-time'}
                  {selectedJob.working_hours_per_week != null && ` · ${selectedJob.working_hours_per_week} hrs/week`}
                  {selectedJob.work_schedule && ` · ${selectedJob.work_schedule}`}
                </p>
                <form onSubmit={submitApplication} className="flex flex-col gap-4 sm:gap-6">
                  <div className="flex flex-col gap-4 w-full">
                    {/* Resume Section */}
                    <div className={`p-4 rounded-xl border-2 ${isDarkScreen ? 'border-white/10 bg-black' : 'border-[#03045E]/10 bg-[#f4f4f4]'}`}>
                      <label className={`text-xs font-black uppercase tracking-wider mb-3 block ${isDarkScreen ? 'text-white/70' : 'text-[#03045E]/70'}`}>Resume Submission <span className="text-red-500">*</span></label>
                      
                      {/* Toggle between new upload or existing */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-4">
                        <label className={`flex items-center gap-2 text-sm font-bold cursor-pointer ${isDarkScreen ? 'text-white' : 'text-[#03045E]'}`}>
                          <input 
                            type="radio" 
                            name="resumeOption" 
                            checked={!useExistingResume} 
                            onChange={() => setUseExistingResume(false)}
                            className="w-4 h-4 text-[#2C7FFF] focus:ring-[#2C7FFF]"
                          />
                          Upload New Resume
                        </label>
                        <label className={`flex items-center gap-2 text-sm font-bold cursor-pointer ${isDarkScreen ? 'text-white' : 'text-[#03045E]'}`}>
                          <input 
                            type="radio" 
                            name="resumeOption" 
                            checked={useExistingResume} 
                            onChange={() => setUseExistingResume(true)}
                            className="w-4 h-4 text-[#2C7FFF] focus:ring-[#2C7FFF]"
                          />
                          Use Profile Resume
                        </label>
                      </div>

{!useExistingResume && (
  <input 
    type="file" 
    accept=".pdf,.doc,.docx"
    required={!useExistingResume}
    onChange={(e) => setResumeFile(e.target.files[0])}
    className={`w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-2 file:border-[var(--color-border)] file:text-xs file:font-black cursor-pointer file:bg-[var(--color-background)] file:text-[var(--color-text)] hover:file:bg-[var(--color-surfaceMuted)] ${isDarkScreen ? 'text-white' : 'text-[var(--color-text)]'}`}
  />
)}
                    </div>

              {/* Certificate Section (Optional) */}
<div className={`p-4 rounded-xl border-2 ${isDarkScreen ? 'border-white/10 bg-black' : 'border-[var(--color-border)] bg-[var(--color-surface)]'}`}>
  <label className={`text-xs font-black uppercase tracking-wider mb-1 block ${isDarkScreen ? 'text-white/70' : 'text-[var(--color-textMuted)]'}`}>Training Certificate (Optional)</label>
  <p className={`text-[10px] font-semibold mb-3 ${isDarkScreen ? 'text-white/60' : 'text-[var(--color-textSubtle)]'}`}>Upload any relevant certificates or licenses for this role.</p>
  <input 
    type="file" 
    accept=".pdf,.jpg,.jpeg,.png"
    onChange={(e) => setCertificateDoc(e.target.files[0])}
    className={`w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-2 file:border-[var(--color-border)] file:text-xs file:font-black cursor-pointer file:bg-[var(--color-background)] file:text-[var(--color-text)] hover:file:bg-[var(--color-surfaceMuted)] ${isDarkScreen ? 'text-white' : 'text-[var(--color-text)]'}`}
  />
</div>
                  </div>
                  <div className="flex flex-col gap-1.5 sm:gap-2">
                    <label htmlFor="cover-letter" className="text-xs sm:text-sm font-black text-[#03045E]">Pitch / Cover Letter <span className="text-[#03045E]/70 font-semibold">(Optional)</span></label>
                    <textarea id="cover-letter" rows="3" value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} placeholder="Briefly explain why you are a great fit for this role..." aria-label="Cover Letter. Briefly explain why you are a great fit for this role." className="p-3 sm:p-4 border-2 border-[#03045E]/30 rounded-xl sm:rounded-2xl bg-white text-[#03045E] focus:border-[#2C7FFF] outline-none resize-none font-bold placeholder:text-gray-400 text-xs sm:text-sm"></textarea>
                  </div>
                  <div className="mt-2 sm:mt-4 pt-4 sm:pt-6 border-t-2 border-[#03045E]/15">
                    <button type="submit" disabled={applyingTo === selectedJob.id} aria-label={applyingTo === selectedJob.id ? 'Uploading and Submitting' : 'Submit Application'} className="py-3 sm:py-4 px-4 sm:px-6 bg-[#2C7FFF] !text-white font-black text-xs sm:text-sm rounded-xl sm:rounded-2xl transition w-full disabled:bg-[#2C7FFF]/50 border-2 border-[#2C7FFF] cursor-pointer">
                      {applyingTo === selectedJob.id ? 'Uploading & Submitting...' : 'Submit Application'}
                    </button>
                  </div>
                </form>
              </section>
            )}

          </div>
        </div>
      )}  

          {sweetAlert.isOpen && (
        <div
                    className="fixed inset-0 z-[9999999] flex items-center justify-center p-4 backdrop-blur-[1px] animate-in fade-in transition-all duration-300"
          style={{ backgroundColor: (isDarkScreen) ? 'rgba(0, 0, 0, 0.75)' : 'rgba(72, 71, 71, 0.6)', filter: 'none' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sweet-alert-title"
          aria-describedby="sweet-alert-text"
          tabIndex="-1"
        >
          <div 
            className={`relative w-full max-w-md rounded-xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 focus:outline-none ${(isDarkScreen) ? 'bg-black border-2 border-white' : 'bg-white border-2 border-[#2C7FFF]'}`}
          >
            <div className="h-1.5 sm:h-2 w-full bg-[#2C7FFF]" />

            <div className="relative px-4 pt-6 pb-5 sm:px-8 sm:pt-10 sm:pb-8 flex flex-col items-center text-center">
              <div className="relative mb-3 sm:mb-5">
                <div className={`w-14 h-14 sm:w-24 sm:h-24 rounded-full flex items-center justify-center ${(isDarkScreen) ? 'bg-transparent border-4 border-white' : 'bg-transparent border-4 border-[#2C7FFF]'}`}>
                  {sweetAlert.type === 'success' ? (
                    <svg className={`w-7 h-7 sm:w-12 sm:h-12 ${(isDarkScreen) ? 'text-white' : 'text-[#2C7FFF]'}`} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className={`w-7 h-7 sm:w-12 sm:h-12 ${(isDarkScreen) ? 'text-white' : 'text-[#2C7FFF]'}`} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  )}
                </div>
                <div className={`absolute -top-1 -right-1 w-4 h-4 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[9px] sm:text-xs font-bold ${(isDarkScreen) ? 'bg-white text-black' : 'bg-[#03045E] text-white'}`}>
                  {sweetAlert.type === 'success' ? '✓' : '!'}
                </div>
              </div>

              <span className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-0.5 sm:px-4 sm:py-1.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-widest mb-2.5 sm:mb-4 border-2 ${(isDarkScreen) ? 'text-white bg-transparent border-white' : 'text-[#2C7FFF] bg-transparent border-[#2C7FFF]'}`}>
                <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-[#10B981]"></span>
                {sweetAlert.type === 'success' ? 'Success' : 'Notice'}
              </span>

              <h2 id="sweet-alert-title" className={`text-lg sm:text-3xl font-black tracking-tight mb-1 sm:mb-2 ${(isDarkScreen) ? 'text-white' : 'text-[#03045E]'}`}>
                {sweetAlert.title}
              </h2>
              <p id="sweet-alert-text" className={`text-[11px] sm:text-sm font-bold leading-relaxed mb-5 sm:mb-8 max-w-xs ${(isDarkScreen) ? 'text-white/80' : 'text-[#03045E]/80'}`}>
                {sweetAlert.text}
              </p>
              <button
                onClick={closeSweetAlert}
                aria-label="Got It. Close alert."
                className={`w-full py-2.5 sm:py-4 rounded-lg sm:rounded-xl font-black text-[11px] sm:text-sm uppercase tracking-wider transition-all duration-300 cursor-pointer bg-transparent border-2 focus:outline-none text-[var(--color-text)] border-[var(--color-text)]`}
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {showSuccessModal && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="apply-success-title" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#03045E]/60 backdrop-blur-md">
          <div className="relative w-full max-w-sm bg-[var(--color-card,#ffffff)] rounded-xl sm:rounded-2xl shadow-2xl border-2 border-[#2C7FFF]/30 overflow-hidden animate-fadeIn">
            <div aria-hidden="true" className="h-1.5 w-full bg-gradient-to-r from-[#03045E] via-[#2C7FFF] to-[#03045E]" />
            <div className="px-5 pt-6 pb-6 sm:px-8 sm:pt-8 sm:pb-8 flex flex-col items-center text-center">
              <div aria-hidden="true" className="relative mb-4 sm:mb-5">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#2C7FFF]/15 flex items-center justify-center">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#2C7FFF] flex items-center justify-center shadow-lg shadow-[#2C7FFF]/39">
                    <svg className="w-6 h-6 sm:w-8 sm:h-8 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                </div>
                <div className="absolute -top-1 -right-1 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#03045E] flex items-center justify-center">
                  <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                </div>
              </div>
              <h2 id="apply-success-title" className="text-lg sm:text-2xl font-black text-[#03045E] tracking-tight mb-1.5 sm:mb-2">Application sent!</h2>
              <p className="text-xs sm:text-sm text-[#03045E] font-bold leading-relaxed mb-3 sm:mb-4">Your application was submitted successfully.</p>
              <div className="flex items-center gap-1 sm:gap-1.5" aria-label="Closing shortly">
                <span aria-hidden="true" className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#2C7FFF] animate-pulse" />
                <span aria-hidden="true" className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#2C7FFF] animate-pulse [animation-delay:150ms]" />
                <span aria-hidden="true" className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#2C7FFF] animate-pulse [animation-delay:300ms]" />
              </div>
              <p className="text-[10px] sm:text-xs text-[#2C7FFF] font-bold mt-2 sm:mt-3">Closing in a moment…</p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}