import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  LayoutDashboard, Upload, UserPlus, FileCheck, Search, Loader2,
  CheckCircle2, AlertCircle, Trash2, ShieldCheck, GraduationCap,
  FileBadge, Download, FileDown, Award, ChevronDown, BookOpen, Layers
} from 'lucide-react';

const API_BASE = 'http://localhost:5000/api';
const PROCTOR_ID = '65f1234567890abcdef12345';

const ALL_SUBJECTS = [
  'ReactJs', 'Javascript', 'HTML', 'CSS', 'NodeJS', 'Express', 'TypeScript', 'Python',
  'Machine Learning', 'Deep Learning', 'Artificial Intelligence', 'Data Mining',
  'Data Science', 'Data Analytics', 'Data Structures', 'ADSA', 'Algorithms',
  'Cloud Computing', 'Cybersecurity', 'DevOps', 'Database Management',
];

const SUBJECT_GROUPS = {
  'Web & Programming': ['ReactJs', 'Javascript', 'HTML', 'CSS', 'NodeJS', 'Express', 'TypeScript', 'Python'],
  'AI & Data Science': ['Machine Learning', 'Deep Learning', 'Artificial Intelligence', 'Data Mining', 'Data Science', 'Data Analytics'],
  'Computer Science': ['Data Structures', 'ADSA', 'Algorithms', 'Cloud Computing', 'Cybersecurity', 'DevOps', 'Database Management'],
};

const SUBJECT_COLORS = {
  'ReactJs': 'cyan', 'Javascript': 'yellow', 'HTML': 'orange', 'CSS': 'blue',
  'NodeJS': 'green', 'Python': 'yellow', 'Machine Learning': 'purple',
  'Deep Learning': 'violet', 'Data Science': 'pink', 'Algorithms': 'indigo',
};
const getSubjectColor = (sub) => SUBJECT_COLORS[sub] || 'indigo';

// ─────────────────────── Generate Page Component ───────────────────────
const GeneratePage = ({ students }) => {
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedCourses, setSelectedCourses] = useState([]);
  const [courseStatus, setCourseStatus] = useState({}); // stores availability check results
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [generating, setGenerating] = useState(null); // 'single' | 'all' | null
  const [downloadAll, setDownloadAllCourse] = useState('');
  const [searchStudents, setSearchStudents] = useState('');
  const [studentDropOpen, setStudentDropOpen] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const showSuccess = (msg) => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 3500); };
  const showError = (msg) => { setErrorMsg(msg); setTimeout(() => setErrorMsg(''), 3500); };

  const filteredStudents = students.filter(s =>
    s.name.toLowerCase().includes(searchStudents.toLowerCase()) ||
    s.rollNumber.toLowerCase().includes(searchStudents.toLowerCase())
  );

  useEffect(() => {
    if (!selectedStudent || selectedCourses.length === 0) {
      setCourseStatus({});
      return;
    }
    const checkAvailability = async () => {
      setCheckingStatus(true);
      try {
        const res = await axios.post(`${API_BASE}/generate/check`, {
          studentId: selectedStudent._id,
          courses: selectedCourses
        });
        setCourseStatus(res.data.courses);
      } catch (err) {
        console.error('Check status failed', err);
      } finally {
        setCheckingStatus(false);
      }
    };
    checkAvailability();
  }, [selectedStudent, selectedCourses]);

  const toggleCourse = (c) => {
    setSelectedCourses(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  };

  const handleGenerateForStudent = async () => {
    if (!selectedStudent || selectedCourses.length === 0) return;
    setGenerating('single');
    try {
      let successCount = 0;
      for (const course of selectedCourses) {
        try {
          const res = await axios.post(
            `${API_BASE}/generate/cert`,
            { studentId: selectedStudent._id, courseName: course },
            { responseType: 'blob' }
          );

          // If response is json, it's an error sent as a blob
          if (res.data.type === 'application/json') {
            const text = await res.data.text();
            throw new Error(JSON.parse(text).message || 'Generation failed');
          }

          const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
          const link = document.createElement('a');
          link.href = url;
          const safeName = selectedStudent.name.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
          const safeCourse = course.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
          link.setAttribute('download', `${safeName}_${safeCourse}.pdf`);
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.URL.revokeObjectURL(url);
          successCount++;
        } catch (err) {
          const msg = err.response && err.response.data && err.response.data.type === 'application/json'
            ? JSON.parse(await err.response.data.text()).message
            : err.message || 'Generation failed';
          showError(`Failed to generate ${course}: ${msg}`);
        }
      }
      if (successCount > 0) {
        showSuccess(`Generated ${successCount} certificate(s) for ${selectedStudent.name}!`);
        // Refresh statuses
        setSelectedCourses([...selectedCourses]);
      }
    } finally {
      setGenerating(null);
    }
  };

  const handleDownloadAllForCourse = async () => {
    if (!downloadAll) return;
    setGenerating('all');
    try {
      const res = await axios.get(`${API_BASE}/generate/download-all`, {
        params: { course: downloadAll },
        responseType: 'blob'
      });
      
      if (res.data.type === 'application/json') {
        const text = await res.data.text();
        throw new Error(JSON.parse(text).message || 'Download failed');
      }

      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/zip' }));
      const link = document.createElement('a');
      link.href = url;
      const safe = downloadAll.replace(/[^a-zA-Z0-9 \-_]/g, '').trim();
      link.setAttribute('download', `${safe}_all_certificates.zip`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showSuccess(`Downloaded all certificates for ${downloadAll}!`);
    } catch (err) {
      showError(err.response?.data?.message || 'Download failed — generate certs first.');
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex items-center gap-4 pb-3 border-b border-slate-800">
        <div className="p-3 bg-emerald-500/10 rounded-2xl text-emerald-400"><Award size={22} /></div>
        <div>
          <h2 className="text-xl font-bold text-white">Certificate Generator</h2>
          <p className="text-xs text-slate-500">Generate & download sample Infosys-format certificates for students</p>
        </div>
      </div>

      {/* Toast */}
      {successMsg && (
        <div className="fixed bottom-8 right-8 px-6 py-4 rounded-2xl flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shadow-2xl z-50 animate-in fade-in slide-in-from-bottom-5">
          <CheckCircle2 size={18} /> {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="fixed bottom-8 right-8 px-6 py-4 rounded-2xl flex items-center gap-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 shadow-2xl z-50 animate-in fade-in slide-in-from-bottom-5">
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* ── Left: Student Cert Generator ── */}
        <div className="p-8 rounded-3xl bg-slate-900/50 border border-slate-800 shadow-xl space-y-8">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-400"><GraduationCap size={18} /></div>
            <div>
              <h3 className="font-semibold text-slate-100">Generate for Student</h3>
              <p className="text-xs text-slate-500">Pick a student + courses — download their sample certs instantly</p>
            </div>
          </div>

          {/* Student Dropdown */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Select Student</label>
            <div className="relative">
              <button
                onClick={() => setStudentDropOpen(o => !o)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-800/60 border border-slate-700 hover:border-emerald-500/50 transition-colors text-sm"
              >
                <span className={selectedStudent ? 'text-slate-100 font-medium' : 'text-slate-500'}>
                  {selectedStudent ? `${selectedStudent.name} · ${selectedStudent.rollNumber}` : 'Choose a student...'}
                </span>
                <ChevronDown size={14} className="text-slate-500" />
              </button>
              {studentDropOpen && (
                <div className="absolute z-20 w-full mt-1 bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl">
                  <div className="p-2 border-b border-slate-800">
                    <input
                      autoFocus
                      value={searchStudents}
                      onChange={e => setSearchStudents(e.target.value)}
                      placeholder="Search name or roll..."
                      className="w-full bg-slate-800/50 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none"
                    />
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    {filteredStudents.length === 0 ? (
                      <p className="text-xs text-slate-600 text-center py-4">No students found</p>
                    ) : filteredStudents.map(s => (
                      <button
                        key={s._id}
                        onClick={() => { setSelectedStudent(s); setStudentDropOpen(false); setSearchStudents(''); }}
                        className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-slate-800/50 transition-colors text-left"
                      >
                        <span className="text-sm text-slate-200">{s.name}</span>
                        <span className="text-[10px] font-mono text-slate-500">{s.rollNumber}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Course Multi-selector */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Select Courses</label>
              <div className="flex gap-2">
                <button onClick={() => setSelectedCourses([...ALL_SUBJECTS])} className="text-[10px] font-bold text-emerald-400 hover:text-emerald-300 px-2 py-1 rounded bg-emerald-500/10 transition-all">All</button>
                <button onClick={() => setSelectedCourses([])} className="text-[10px] font-bold text-slate-500 hover:text-slate-300 px-2 py-1 rounded bg-slate-700/30 transition-all">Clear</button>
              </div>
            </div>
            <div className="space-y-4">
              {Object.entries(SUBJECT_GROUPS).map(([group, subjects]) => (
                <div key={group}>
                  <p className="text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-2">{group}</p>
                  <div className="flex flex-wrap gap-2">
                    {subjects.map(sub => {
                      const active = selectedCourses.includes(sub);
                      return (
                        <button
                          key={sub}
                          onClick={() => toggleCourse(sub)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-all ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-slate-800/40 border-slate-700/40 text-slate-500 hover:border-slate-600 hover:text-slate-300'
                          }`}
                        >
                          {sub}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {selectedCourses.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">{selectedCourses.length} course(s) selected</p>
                {checkingStatus && <Loader2 className="animate-spin text-emerald-500" size={14} />}
              </div>
              
              <div className="space-y-2 p-4 bg-slate-900/60 rounded-xl border border-slate-800">
                <p className="text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-3">Availability Check</p>
                {selectedCourses.map(course => {
                  const status = courseStatus[course];
                  
                  return (
                    <div key={course} className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-medium">{course}</span>
                      <div className="flex items-center gap-2">
                        {status ? (
                          <>
                            {status.canGenerate ? (
                              <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-bold">
                                <CheckCircle2 size={10} /> Data Ready
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded font-bold" title="Original cert not uploaded to system yet">
                                <AlertCircle size={10} /> Missing Data
                              </span>
                            )}
                            {status.fileReady && (
                              <span className="flex items-center gap-1 text-[10px] text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded font-bold" title="File is already generated and cached">
                                <FileCheck size={10} /> Cached
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-slate-600 text-[10px]">Checking...</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <button
            onClick={handleGenerateForStudent}
            disabled={!selectedStudent || selectedCourses.length === 0 || generating === 'single'}
            className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95"
          >
            {generating === 'single' ? <Loader2 className="animate-spin" size={18} /> : <><FileDown size={16} /> Generate & Download</>}
          </button>
        </div>

        {/* ── Right: Bulk Download by Course ── */}
        <div className="p-8 rounded-3xl bg-slate-900/50 border border-slate-800 shadow-xl space-y-8">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-violet-500/10 rounded-xl text-violet-400"><Layers size={18} /></div>
            <div>
              <h3 className="font-semibold text-slate-100">Bulk Download by Course</h3>
              <p className="text-xs text-slate-500">Download all generated certs for a subject as a ZIP file</p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Select Course</label>
            <div className="grid grid-cols-2 gap-2">
              {ALL_SUBJECTS.map(sub => (
                <button
                  key={sub}
                  onClick={() => setDownloadAllCourse(s => s === sub ? '' : sub)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-semibold border text-left transition-all ${
                    downloadAll === sub
                      ? 'bg-violet-500/15 border-violet-500/40 text-violet-300'
                      : 'bg-slate-800/40 border-slate-700/40 text-slate-500 hover:text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>
          </div>

          {downloadAll && (
            <div className="p-4 rounded-xl bg-violet-500/5 border border-violet-500/20">
              <p className="text-xs text-slate-400">Will download all generated <span className="text-violet-300 font-bold">{downloadAll}</span> certificates as a ZIP file. Make sure you've generated them first.</p>
            </div>
          )}

          <button
            onClick={handleDownloadAllForCourse}
            disabled={!downloadAll || generating === 'all'}
            className="w-full h-12 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20 active:scale-95"
          >
            {generating === 'all' ? <Loader2 className="animate-spin" size={18} /> : <><Download size={16} /> Download All as ZIP</>}
          </button>

          {/* Tip card */}
          <div className="p-5 rounded-2xl bg-slate-800/30 border border-slate-700/30 space-y-1">
            <p className="text-xs font-bold text-slate-400 flex items-center gap-1.5"><BookOpen size={12} /> How it works</p>
            <ol className="text-xs text-slate-600 space-y-1 list-decimal pl-4 leading-relaxed">
              <li>Select student(s) + courses on the left and click <span className="text-emerald-400">Generate</span>.</li>
              <li>Pick the same course here to bulk-download everyone's cert as a ZIP.</li>
              <li>Upload the generated PDF back into the app — it will be auto-recognized.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};

const App = () => {
  const [view, setView] = useState('proctor'); // 'proctor' | 'matrix' | 'manage' | 'generate'
  const [students, setStudents] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notif, setNotif] = useState(null);

  const [newStudent, setNewStudent] = useState({ name: '', rollNumber: '', department: 'AIML' });
  const [addingStudent, setAddingStudent] = useState(false);
  const [manageFiles, setManageFiles] = useState([]);
  const [uploadingManage, setUploadingManage] = useState(false);
  const [selectedCols, setSelectedCols] = useState(null);
  const [files, setFiles] = useState([]);

  const toggleCol = (sub, available) => {
    setSelectedCols(prev => {
      const base = prev !== null ? prev : available;
      if (base.includes(sub)) return base.filter(s => s !== sub);
      return ALL_SUBJECTS.filter(s => [...base, sub].includes(s));
    });
  };

  useEffect(() => { fetchData(); }, [view]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sRes, cRes] = await Promise.all([
        axios.get(`${API_BASE}/proctor/students/${PROCTOR_ID}`),
        axios.get(`${API_BASE}/admin/certificates`)
      ]);
      setStudents(sRes.data);
      setCertificates(cRes.data);
    } catch (err) {
      showNotif('error', 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const showNotif = (type, text) => {
    setNotif({ type, text });
    setTimeout(() => setNotif(null), 3000);
  };

  const handleMarkAsRead = async (id) => {
    try {
      await axios.patch(`${API_BASE}/admin/certificates/${id}/read`);
      setCertificates(certs => certs.map(c => c._id === id ? { ...c, status: 'READ' } : c));
      showNotif('success', 'Marked as read');
    } catch (err) { showNotif('error', 'Update failed'); }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    if (!newStudent.name.trim() || !newStudent.rollNumber.trim()) return;
    setAddingStudent(true);
    try {
      await axios.post(`${API_BASE}/admin/students`, { ...newStudent, assignedProctor: PROCTOR_ID });
      showNotif('success', `Student ${newStudent.name} added successfully!`);
      setNewStudent({ name: '', rollNumber: '', department: 'AIML' });
      fetchData();
    } catch (err) {
      showNotif('error', err.response?.data?.message || 'Failed to add student');
    } finally { setAddingStudent(false); }
  };

  const handleManageUpload = async (e) => {
    e.preventDefault();
    if (manageFiles.length === 0) return;
    const formData = new FormData();
    Array.from(manageFiles).forEach(f => formData.append('certificates', f));
    setUploadingManage(true);
    try {
      const res = await axios.post(`${API_BASE}/proctor/upload`, formData);
      showNotif('success', `Done! ${res.data.linked} certificate(s) linked to students.`);
      setManageFiles([]);
      fetchData();
    } catch { showNotif('error', 'Upload failed'); }
    finally { setUploadingManage(false); }
  };

  const handleDeleteStudent = async (id, name) => {
    if (!window.confirm(`Remove ${name} from the registry?`)) return;
    try {
      await axios.delete(`${API_BASE}/admin/students/${id}`);
      showNotif('success', `${name} removed.`);
      fetchData();
    } catch { showNotif('error', 'Delete failed'); }
  };

  const handleDeleteCertificate = async (id) => {
    if (!window.confirm("Delete this certificate?")) return;
    try {
      await axios.delete(`${API_BASE}/admin/certificates/${id}`);
      setCertificates(certs => certs.filter(c => c._id !== id));
      showNotif('success', 'Certificate removed.');
    } catch { showNotif('error', 'Delete failed'); }
  };

  const handleEraseAllCertificates = async () => {
    if (!window.confirm("WARNING: Empties entire certificate registry. Continue?")) return;
    try {
      await axios.delete(`${API_BASE}/admin/certificates`);
      setCertificates([]);
      showNotif('success', 'All certificates erased.');
    } catch { showNotif('error', 'Erase failed'); }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (files.length === 0) return;
    const formData = new FormData();
    Array.from(files).forEach(file => formData.append('certificates', file));
    try {
      setLoading(true);
      const res = await axios.post(`${API_BASE}/proctor/upload`, formData);
      showNotif('success', `Extraction complete. ${res.data.linked} smart-linked to students.`);
      setFiles([]);
      fetchData();
    } catch { showNotif('error', 'Upload failed'); }
    finally { setLoading(false); }
  };

  const getStudentStatus = (studentId, subject) => {
    if (!certificates || !studentId) return null;
    const isCanonical = ALL_SUBJECTS.includes(subject);
    return certificates.find(c => {
      const linkedStudentId = (c.student?._id || c.student)?.toString();
      const isStudentMatch = linkedStudentId === studentId.toString();
      const isCourseMatch = isCanonical
        ? matchesSub(c.courseName, subject)
        : (c.courseName || '').startsWith(subject.replace('…', ''));
      return isStudentMatch && isCourseMatch;
    });
  };

  const matchesSub = (courseName, sub) => {
    const nc = (courseName || '').toLowerCase();
    const ns = sub.toLowerCase();
    return nc.includes(ns) || ns.includes(nc) ||
      (ns === 'nodejs' && nc.includes('node')) ||
      (ns === 'reactjs' && nc.includes('react')) ||
      (ns === 'adsa' && (nc.includes('adsa') || nc.includes('advanced data struct')));
  };

  const SUBJECTS_AVAILABLE = (() => {
    const cols = new Set();
    ALL_SUBJECTS.forEach(sub => { if (certificates.some(c => matchesSub(c.courseName, sub))) cols.add(sub); });
    certificates.forEach(c => {
      if (!c.courseName) return;
      if (!ALL_SUBJECTS.some(sub => matchesSub(c.courseName, sub)))
        cols.add(c.courseName.length > 40 ? c.courseName.slice(0, 40) + '…' : c.courseName);
    });
    return [...cols];
  })();

  const SUBJECTS = (selectedCols !== null ? selectedCols : SUBJECTS_AVAILABLE)
    .filter(s => SUBJECTS_AVAILABLE.includes(s));

  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const LiveFeed = ({ certificates, onMarkAsRead, onClearAll, onDeleteCert, compact = false }) => {
    const FIVE_MINUTES = 5 * 60 * 1000;
    const activeCerts = certificates.filter(c => {
      if (c.status === 'READ') return false;
      return (now - new Date(c.createdAt || Date.now()).getTime()) < FIVE_MINUTES;
    });
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className={`${compact ? 'text-xl' : 'text-2xl'} font-bold flex items-center gap-3`}>
            <FileCheck className="text-indigo-400" /> Live Extraction Feed
          </h2>
          {activeCerts.length > 0 && (
            <button onClick={onClearAll} className="text-[10px] font-bold text-slate-500 hover:text-indigo-400 transition-colors uppercase tracking-widest">Clear Feed</button>
          )}
        </div>
        <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
          {activeCerts.length === 0 ? (
            <div className="col-span-full py-12 bg-slate-900/20 border border-dashed border-slate-800 rounded-[2.5rem] flex flex-col items-center">
              <AlertCircle className="text-slate-700 mb-2" size={32} />
              <p className="text-slate-500 text-xs font-medium">Feed is clear. New extractions show here for 5 mins.</p>
            </div>
          ) : activeCerts.map(cert => (
            <div key={cert._id} className={`group p-6 rounded-3xl bg-slate-900/50 border border-slate-800 hover:border-indigo-500/50 transition-all duration-300 shadow-xl flex flex-col justify-between ${compact ? 'h-56' : 'h-64'}`}>
              <div>
                <div className="flex justify-between items-start mb-4">
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold tracking-widest uppercase ${cert.type === 'INFOSYS' ? 'bg-blue-500/10 text-blue-400' : 'bg-purple-500/10 text-purple-400'}`}>{cert.type}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[8px] font-bold text-indigo-400 animate-pulse">LIVE</span>
                    <span className="size-2 bg-indigo-500 rounded-full animate-pulse shadow-lg shadow-indigo-500/50"></span>
                  </div>
                </div>
                <h3 className={`${compact ? 'text-base' : 'text-lg'} font-bold truncate group-hover:text-indigo-400 transition-colors leading-tight`}>{cert.courseName}</h3>
                <p className="text-slate-400 text-sm mt-1">
                  Issued to <span className="text-slate-200 font-semibold">{cert.student ? cert.student.name : cert.name}</span>
                  <span className="text-[10px] font-mono text-slate-600 block">{cert.student?.rollNumber}</span>
                </p>
                {!compact && cert.jws && (
                  <div className="mt-4 p-2 bg-slate-950 rounded-lg border border-slate-800/50">
                    <p className="text-[8px] font-mono text-slate-600 uppercase mb-1">JWS Evidence Key</p>
                    <p className="text-[10px] font-mono text-emerald-400/80 break-all line-clamp-2">{cert.jws}</p>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-slate-800/50">
                <span className="text-[10px] text-slate-500 font-mono italic">{cert.decodeMethod}</span>
                <div className="flex gap-2">
                  <button onClick={() => onDeleteCert && onDeleteCert(cert._id)} className="flex items-center justify-center w-8 h-8 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors border border-rose-500/20" title="Delete Certificate">
                    <Trash2 size={12} />
                  </button>
                  <button onClick={() => onMarkAsRead(cert._id)} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-[10px] font-bold rounded-lg transition-colors border border-indigo-500/20">
                    <CheckCircle2 size={12} /> ARCHIVE
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const navItems = [
    { key: 'proctor', label: 'DASHBOARD' },
    { key: 'matrix', label: 'MATRIX' },
    { key: 'generate', label: 'GENERATE' },
    { key: 'manage', label: 'MANAGE' },
  ];

  return (
    <div className="min-h-screen text-slate-200">
      <nav className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500 rounded-lg shadow-lg shadow-indigo-500/20"><FileCheck className="w-6 h-6 text-white" /></div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              CertiGuard <span className="text-indigo-400 font-normal">Proctor Hub</span>
            </h1>
          </div>
          <div className="flex gap-2 bg-slate-800/50 p-1 rounded-xl">
            <button onClick={fetchData} className="p-1.5 hover:bg-slate-700/50 rounded-lg text-slate-400 transition-colors" title="Refresh"><Search size={16} /></button>
            {navItems.map(({ key, label }) => (
              <button key={key} onClick={() => setView(key)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  view === key
                    ? key === 'generate' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/20'
                    : key === 'manage' ? 'bg-violet-500 text-white shadow-lg shadow-violet-500/20'
                    : 'bg-indigo-500 text-white shadow-lg'
                    : 'text-slate-400 hover:text-white'
                }`}
              >{label}</button>
            ))}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-10 space-y-12">
        {notif && (
          <div className={`fixed bottom-8 right-8 px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 z-50 ${notif.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-rose-500/10 border border-rose-500/20 text-rose-400'}`}>
            {notif.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}{notif.text}
          </div>
        )}

        {view === 'proctor' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-6">
              <div className="p-8 rounded-3xl bg-slate-900/50 border border-slate-800 shadow-xl">
                <div className="flex items-center gap-3 mb-6"><Upload className="text-indigo-400" /><h2 className="text-xl font-semibold">Smart Upload</h2></div>
                <p className="text-xs text-slate-500 mb-6 leading-relaxed">System will auto-detect student names and link to their profiles.</p>
                <form onSubmit={handleUpload} className="space-y-6">
                  <div className="relative h-32 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-800/10 hover:bg-slate-800/20 transition-all flex flex-col items-center justify-center group text-center px-4">
                    <input type="file" multiple className="absolute inset-0 opacity-0 cursor-pointer" onChange={e => setFiles(e.target.files)} />
                    <Upload className="text-slate-600 mb-2 group-hover:text-indigo-400" size={20} />
                    <p className="text-[10px] font-medium text-slate-400 uppercase tracking-widest">{files.length > 0 ? `${files.length} selected` : 'Drop certificates here'}</p>
                  </div>
                  <button disabled={loading || files.length === 0} className="w-full h-14 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-2xl transition-all flex items-center justify-center gap-2 active:scale-95 shadow-lg shadow-indigo-500/20">
                    {loading ? <Loader2 className="animate-spin" /> : 'Process Batch'}
                  </button>
                </form>
              </div>
              <div className="p-6 rounded-3xl bg-slate-900/50 border border-slate-800 h-[30rem] flex flex-col">
                <h3 className="text-xs font-bold text-slate-500 uppercase mb-4 px-2 tracking-tighter">My Registry ({students.length})</h3>
                <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                  {students.map(s => (
                    <div key={s._id} className="flex justify-between items-center p-3 rounded-xl bg-slate-800/30 hover:bg-slate-800/50 transition-colors border border-transparent hover:border-slate-700">
                      <div className="flex flex-col">
                        <span className="text-xs font-medium text-slate-200">{s.name}</span>
                        <span className="text-[10px] font-mono text-slate-500">{s.rollNumber}</span>
                      </div>
                      <span className="text-[10px] bg-slate-700/50 px-2 py-0.5 rounded text-indigo-400 font-bold">READY</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="lg:col-span-8">
              <LiveFeed certificates={certificates} onMarkAsRead={handleMarkAsRead} onClearAll={() => setCertificates(certs => certs.map(c => ({ ...c, status: 'READ' })))} onDeleteCert={handleDeleteCertificate} />
            </div>
          </div>

        ) : view === 'matrix' ? (
          <div className="space-y-6">
            {SUBJECTS_AVAILABLE.length > 0 && (
              <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800 shadow-lg">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Filter Columns</p>
                  <div className="flex gap-2">
                    <button onClick={() => setSelectedCols(SUBJECTS_AVAILABLE)} className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 px-2 py-1 rounded bg-indigo-500/10 hover:bg-indigo-500/20 transition-all">All</button>
                    <button onClick={() => setSelectedCols([])} className="text-[10px] font-bold text-slate-500 hover:text-slate-300 px-2 py-1 rounded bg-slate-700/30 hover:bg-slate-700/50 transition-all">Clear</button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SUBJECTS_AVAILABLE.map(sub => {
                    const isActive = SUBJECTS.includes(sub);
                    return (
                      <button key={sub} onClick={() => toggleCol(sub, SUBJECTS_AVAILABLE)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all border ${isActive ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300 hover:bg-indigo-500/25' : 'bg-slate-800/40 border-slate-700/40 text-slate-600 hover:border-slate-600 hover:text-slate-400'}`}
                      >{sub}</button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="bg-slate-900/50 border border-slate-800 rounded-[2.5rem] overflow-hidden shadow-2xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-800/50">
                      <th className="p-6 text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800">Student Info</th>
                      {SUBJECTS.length === 0 ? (
                        <th className="p-6 text-xs text-slate-600 border-b border-slate-800">No certificates uploaded yet</th>
                      ) : SUBJECTS.map(sub => (
                        <th key={sub} className="p-6 text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 text-center">{sub}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {students.map(student => (
                      <tr key={student._id} className="hover:bg-slate-800/20 transition-colors group">
                        <td className="p-6 border-b border-slate-800/50">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-200 group-hover:text-indigo-400 transition-colors">{student.name}</span>
                            <span className="text-[10px] font-mono text-slate-500">{student.rollNumber}</span>
                          </div>
                        </td>
                        {SUBJECTS.map(sub => {
                          const cert = getStudentStatus(student._id, sub);
                          return (
                            <td key={sub} className="p-6 border-b border-slate-800/50 text-center">
                              {cert ? (
                                <div className="flex flex-col items-center gap-1">
                                  <div className="p-1.5 bg-emerald-500/10 rounded-full text-emerald-400"><CheckCircle2 size={16} /></div>
                                  <span className="text-[8px] font-bold text-slate-600 uppercase tracking-tighter">{cert.date}</span>
                                </div>
                              ) : <div className="w-1.5 h-1.5 bg-slate-800 rounded-full mx-auto opacity-50"></div>}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="border-t border-slate-800 pt-12">
              <LiveFeed certificates={certificates} onMarkAsRead={handleMarkAsRead} onClearAll={() => setCertificates(certs => certs.map(c => ({ ...c, status: 'READ' })))} onDeleteCert={handleDeleteCertificate} compact />
            </div>
          </div>

        ) : view === 'generate' ? (
          <GeneratePage students={students} />

        ) : (
          <div className="space-y-8">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-violet-500/10 rounded-xl text-violet-400"><ShieldCheck size={20} /></div>
                <div>
                  <h2 className="text-xl font-bold text-slate-100">Faculty Management</h2>
                  <p className="text-xs text-slate-500">Add students & upload certificates manually</p>
                </div>
              </div>
              <button onClick={handleEraseAllCertificates} className="flex items-center gap-2 px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-bold rounded-xl transition-all border border-rose-500/20 shadow-lg shadow-rose-500/5">
                <Trash2 size={14} /> Erase All
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="p-8 rounded-3xl bg-slate-900/50 border border-slate-800 shadow-xl space-y-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-violet-500/10 rounded-xl text-violet-400"><GraduationCap size={18} /></div>
                  <div><h3 className="font-semibold text-slate-200">Add New Student</h3><p className="text-xs text-slate-500">Register a student to the AIML batch</p></div>
                </div>
                <form onSubmit={handleAddStudent} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">Full Name</label>
                    <input type="text" placeholder="e.g. NARA VIKRAM" value={newStudent.name} onChange={e => setNewStudent(s => ({ ...s, name: e.target.value }))} required className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-violet-500 transition-colors" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">Roll Number</label>
                    <input type="text" placeholder="e.g. 24B11AI290" value={newStudent.rollNumber} onChange={e => setNewStudent(s => ({ ...s, rollNumber: e.target.value.toUpperCase() }))} required className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-sm font-mono text-slate-200 placeholder-slate-600 focus:outline-none focus:border-violet-500 transition-colors" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">Department</label>
                    <select value={newStudent.department} onChange={e => setNewStudent(s => ({ ...s, department: e.target.value }))} className="w-full bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-violet-500 transition-colors">
                      <option value="AIML">AIML</option><option value="CSE">CSE</option><option value="ECE">ECE</option><option value="MECH">MECH</option><option value="EEE">EEE</option>
                    </select>
                  </div>
                  <button type="submit" disabled={addingStudent || !newStudent.name.trim() || !newStudent.rollNumber.trim()} className="w-full h-12 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20 active:scale-95">
                    {addingStudent ? <Loader2 className="animate-spin" size={18} /> : <><UserPlus size={16} /> Add to Registry</>}
                  </button>
                </form>
              </div>
              <div className="p-8 rounded-3xl bg-slate-900/50 border border-slate-800 shadow-xl space-y-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400"><FileBadge size={18} /></div>
                  <div><h3 className="font-semibold text-slate-200">Upload Certificate</h3><p className="text-xs text-slate-500">Supports Coursera & Infosys PDFs — name is auto-linked</p></div>
                </div>
                <form onSubmit={handleManageUpload} className="space-y-4">
                  <div className="relative h-36 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-800/10 hover:bg-slate-800/30 transition-all flex flex-col items-center justify-center text-center px-4 cursor-pointer group">
                    <input type="file" multiple accept=".pdf" className="absolute inset-0 opacity-0 cursor-pointer" onChange={e => setManageFiles(e.target.files)} />
                    <Upload className="text-slate-600 mb-2 group-hover:text-indigo-400 transition-colors" size={24} />
                    <p className="text-sm font-semibold text-slate-400">{manageFiles.length > 0 ? `${manageFiles.length} file(s) selected` : 'Drop PDFs here or click to browse'}</p>
                    <p className="text-[10px] text-slate-600 mt-1">Coursera · Infosys · Generated</p>
                  </div>
                  {manageFiles.length > 0 && (
                    <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                      {Array.from(manageFiles).map((f, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs text-slate-400 bg-slate-800/30 px-3 py-2 rounded-lg">
                          <FileBadge size={12} className="text-indigo-400 shrink-0" /><span className="truncate">{f.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <button type="submit" disabled={uploadingManage || manageFiles.length === 0} className="w-full h-12 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20 active:scale-95">
                    {uploadingManage ? <Loader2 className="animate-spin" size={18} /> : <><Upload size={16} /> Process & Link</>}
                  </button>
                </form>
              </div>
            </div>
            <div className="rounded-3xl bg-slate-900/50 border border-slate-800 overflow-hidden shadow-xl">
              <div className="px-8 py-5 border-b border-slate-800 flex items-center justify-between">
                <div><h3 className="font-semibold text-slate-200">Student Registry</h3><p className="text-xs text-slate-500">{students.length} students registered</p></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-800/30">
                      <th className="px-8 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Name</th>
                      <th className="px-8 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Roll Number</th>
                      <th className="px-8 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Department</th>
                      <th className="px-8 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Certs</th>
                      <th className="px-8 py-4 text-xs font-bold text-slate-500 uppercase tracking-widest text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map(s => {
                      const studentCerts = certificates.filter(c => (c.student?._id || c.student)?.toString() === s._id.toString());
                      return (
                        <tr key={s._id} className="hover:bg-slate-800/20 transition-colors border-t border-slate-800/50">
                          <td className="px-8 py-4 text-sm font-medium text-slate-200">{s.name}</td>
                          <td className="px-8 py-4 text-xs font-mono text-slate-400">{s.rollNumber}</td>
                          <td className="px-8 py-4"><span className="text-[10px] font-bold bg-violet-500/10 text-violet-400 px-2 py-0.5 rounded">{s.department || 'AIML'}</span></td>
                          <td className="px-8 py-4"><span className={`text-xs font-bold ${studentCerts.length > 0 ? 'text-emerald-400' : 'text-slate-600'}`}>{studentCerts.length} cert{studentCerts.length !== 1 ? 's' : ''}</span></td>
                          <td className="px-8 py-4 text-right">
                            <button onClick={() => handleDeleteStudent(s._id, s.name)} className="p-2 text-slate-600 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all" title="Remove student"><Trash2 size={14} /></button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
