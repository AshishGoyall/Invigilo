import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../api/apiClient';
import Navbar from '../../components/Navbar';
import Modal from '../../components/Modal';
import { BookOpen, Clock, HelpCircle, Play, History, CheckCircle, AlertTriangle, ShieldCheck } from 'lucide-react';

export default function StudentDashboard() {
  const [activeTab, setActiveTab] = useState('available');
  const [exams, setExams] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedExam, setSelectedExam] = useState(null);
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'available') {
        const res = await apiClient.get('/student/exams');
        setExams(res.data);
      } else {
        const res = await apiClient.get('/student/history');
        setHistory(res.data);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleStartClick = (exam) => {
    if (exam.hasSubmittedAttempt) return;
    setSelectedExam(exam);
    setRulesModalOpen(true);
  };

  const handleConfirmStart = async () => {
    if (!selectedExam) return;
    try {
      const res = await apiClient.post(`/student/exams/${selectedExam.id}/attempts`);
      setRulesModalOpen(false);
      navigate(`/student/exam/${res.data.attemptId}`, { state: { attemptData: res.data } });
    } catch (err) {
      alert(err.response?.data?.message || 'Error starting exam.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col text-slate-100">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Banner */}
        <div className="mb-8 p-6 rounded-3xl bg-gradient-to-r from-indigo-900/40 via-slate-900 to-slate-900 border border-indigo-500/20 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Student Assessment Portal</h1>
            <p className="text-slate-400 text-sm mt-1">
              Select an available test to begin or review your past graded submissions.
            </p>
          </div>
          <div className="flex items-center space-x-2 bg-slate-800/90 border border-slate-700/80 px-4 py-2 rounded-2xl text-xs font-medium text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Proctoring Security Enabled</span>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="flex space-x-2 border-b border-slate-800 mb-6">
          <button
            onClick={() => setActiveTab('available')}
            className={`flex items-center space-x-2 pb-3 px-4 text-sm font-semibold border-b-2 transition ${
              activeTab === 'available'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Available Exams ({exams.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center space-x-2 pb-3 px-4 text-sm font-semibold border-b-2 transition ${
              activeTab === 'history'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Exam History</span>
          </button>
        </div>

        {/* Loading Spinner */}
        {loading ? (
          <div className="text-center py-20 text-slate-400">Loading exams data...</div>
        ) : activeTab === 'available' ? (
          /* Available Exams Grid */
          exams.length === 0 ? (
            <div className="text-center py-16 bg-slate-900/50 rounded-2xl border border-slate-800">
              <BookOpen className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-slate-300">No exams currently available</h3>
              <p className="text-slate-500 text-sm">Check back later or contact your course administrator.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {exams.map((exam) => (
                <div
                  key={exam.id}
                  className="bg-slate-900 border border-slate-800 hover:border-indigo-500/40 rounded-2xl p-6 shadow-xl transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                          exam.hasSubmittedAttempt
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : exam.hasActiveAttempt
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                              : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                        }`}
                      >
                        {exam.hasSubmittedAttempt
                          ? 'Completed'
                          : exam.hasActiveAttempt
                            ? 'Attempt in Progress'
                            : 'Ready'}
                      </span>
                      <span className="text-xs text-slate-400 flex items-center space-x-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{exam.durationMinutes} mins</span>
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-white mb-2 leading-snug">{exam.title}</h3>

                    <div className="flex items-center space-x-4 text-xs text-slate-400 mb-6">
                      <span className="flex items-center space-x-1">
                        <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                        <span>{exam.questionCount} Questions</span>
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleStartClick(exam)}
                    disabled={exam.hasSubmittedAttempt}
                    className={`w-full py-2.5 px-4 rounded-xl font-semibold flex items-center justify-center space-x-2 transition ${
                      exam.hasSubmittedAttempt
                        ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                        : exam.hasActiveAttempt
                          ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/30'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30'
                    }`}
                  >
                    {exam.hasSubmittedAttempt ? (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        <span>Already Attempted</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>{exam.hasActiveAttempt ? 'Resume Exam' : 'Start Exam'}</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )
        ) : (
          /* Exam History Table */
          history.length === 0 ? (
            <div className="text-center py-16 bg-slate-900/50 rounded-2xl border border-slate-800">
              <History className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-slate-300">No past attempts found</h3>
              <p className="text-slate-500 text-sm">Your completed exam results and score cards will appear here.</p>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-slate-800/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700">
                    <tr>
                      <th className="px-6 py-4">Exam Title</th>
                      <th className="px-6 py-4">Date Taken</th>
                      <th className="px-6 py-4">Score</th>
                      <th className="px-6 py-4">Result</th>
                      <th className="px-6 py-4">Proctoring Status</th>
                      <th className="px-6 py-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {history.map((att) => (
                      <tr key={att.id} className="hover:bg-slate-800/40 transition">
                        <td className="px-6 py-4 font-semibold text-white">{att.examTitle}</td>
                        <td className="px-6 py-4 text-xs text-slate-400">
                          {new Date(att.startTime).toLocaleString()}
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-mono font-bold text-white">
                            {att.score !== null ? `${att.score} / ${att.totalQuestions}` : '-'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {att.status === 'SUBMITTED' ? (
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                                att.percentage >= 50
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                  : 'bg-red-500/10 text-red-400 border border-red-500/20'
                              }`}
                            >
                              {att.percentage}%
                            </span>
                          ) : (
                            <span className="text-xs text-amber-400">Pending</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {att.isFlagged ? (
                            <span className="inline-flex items-center space-x-1 text-xs text-red-400 font-semibold bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded-full">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>FLAGGED ({att.focusLostCount} strikes)</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center space-x-1 text-xs text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                              <CheckCircle className="w-3.5 h-3.5" />
                              <span>CLEAN ({att.focusLostCount} strikes)</span>
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`text-xs font-medium px-2 py-0.5 rounded ${
                              att.status === 'SUBMITTED' ? 'bg-slate-800 text-slate-300' : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {att.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        )}
      </main>

      {/* Pre-Exam Rules & Confirmation Modal */}
      <Modal
        isOpen={rulesModalOpen}
        onClose={() => setRulesModalOpen(false)}
        title={selectedExam ? `Ready to begin: ${selectedExam.title}` : 'Exam Instructions'}
      >
        <div className="space-y-4 text-sm text-slate-300">
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 flex items-start space-x-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-400" />
            <div>
              <p className="font-semibold text-white">Strict Anti-Cheat Proctoring in Effect</p>
              <p className="text-xs mt-1 text-amber-300/90 leading-relaxed">
                This assessment is monitored in real-time. Any focus loss, window minimization, or tab switching will log a violation strike.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-semibold text-white">Examination Rules:</h4>
            <ul className="list-disc list-inside space-y-1 text-xs text-slate-400">
              <li>The exam will lock into full-screen mode upon entering.</li>
              <li>A live webcam feed is pinned in the corner to monitor your session.</li>
              <li>Click <strong>"Share Screen"</strong> in the bottom proctor box to enable full screen evidence capture.</li>
              <li><strong className="text-red-400">3 Strikes Policy:</strong> Upon 3 focus losses or tab switches, your exam will be automatically locked, scored, and submitted as FLAGGED.</li>
              <li>Every answer is automatically saved in the background. If you reload or disconnect, you can resume where you left off.</li>
            </ul>
          </div>

          <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-700">
            <button
              onClick={() => setRulesModalOpen(false)}
              className="px-4 py-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmStart}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shadow-lg shadow-indigo-600/30 transition flex items-center space-x-2"
            >
              <span>{selectedExam?.hasActiveAttempt ? 'Enter & Resume Exam' : 'I Understand, Start Exam'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
