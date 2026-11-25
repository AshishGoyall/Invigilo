import React, { useState, useEffect } from 'react';
import apiClient from '../../api/apiClient';
import Modal from '../../components/Modal';
import { Download, Eye, Trash2, AlertTriangle, CheckCircle, XCircle, Search } from 'lucide-react';

export default function AttemptsTab() {
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(false);

  // Detail Modal
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedAttemptDetail, setSelectedAttemptDetail] = useState(null);

  useEffect(() => {
    loadExams();
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      loadAttempts(selectedExamId);
    }
  }, [selectedExamId]);

  const loadExams = async () => {
    try {
      const res = await apiClient.get('/admin/exams');
      setExams(res.data);
      if (res.data.length > 0) {
        setSelectedExamId(res.data[0].id);
      }
    } catch (err) {
      console.error('Error loading exams:', err);
    }
  };

  const loadAttempts = async (examId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/admin/exams/${examId}/attempts`);
      setAttempts(res.data);
    } catch (err) {
      console.error('Error loading attempts:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = async (attemptId) => {
    try {
      const res = await apiClient.get(`/admin/attempts/${attemptId}/details`);
      setSelectedAttemptDetail(res.data);
      setDetailModalOpen(true);
    } catch (err) {
      alert('Error fetching attempt details');
    }
  };

  const handleDelete = async (attemptId) => {
    if (!window.confirm('Delete this attempt? This removes their graded score and allows them to re-take the exam.')) return;
    try {
      await apiClient.delete(`/admin/attempts/${attemptId}`);
      loadAttempts(selectedExamId);
    } catch (err) {
      alert('Error deleting attempt');
    }
  };

  const handleExportCSV = () => {
    if (attempts.length === 0) {
      alert('No attempts to export.');
      return;
    }

    const headers = ['Attempt ID', 'Student Name', 'Username', 'Enrollment No', 'Score', 'Total Questions', 'Percentage', 'Strikes', 'Flagged', 'Status', 'Date'];
    const rows = attempts.map(att => [
      att.id,
      `"${att.student?.fullName || ''}"`,
      att.student?.username || '',
      att.student?.enrollmentNumber || '',
      att.score ?? '',
      att.totalQuestions,
      `${att.percentage}%`,
      att.focusLostCount,
      att.isFlagged ? 'YES' : 'NO',
      att.status,
      new Date(att.startTime).toLocaleString()
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `ExaSecure_Attempts_${selectedExamId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Exam Filter:</label>
          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {exams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.title} (v{exam.versionNumber})
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={handleExportCSV}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-xl text-sm font-semibold flex items-center justify-center space-x-2 transition"
        >
          <Download className="w-4 h-4 text-indigo-400" />
          <span>Export Attempts to CSV</span>
        </button>
      </div>

      {/* Attempts Table */}
      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading attempts...</div>
      ) : attempts.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/50 rounded-2xl border border-slate-800">
          <h3 className="text-lg font-semibold text-slate-300">No attempts found for this exam</h3>
          <p className="text-slate-500 text-sm">Completed student submissions will be recorded here.</p>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-800/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700">
                <tr>
                  <th className="px-6 py-4">Student</th>
                  <th className="px-6 py-4">Score</th>
                  <th className="px-6 py-4">Result</th>
                  <th className="px-6 py-4">Proctoring Status</th>
                  <th className="px-6 py-4">Time Started</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {attempts.map((att) => (
                  <tr key={att.id} className="hover:bg-slate-800/40 transition">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-white">{att.student?.fullName || 'Unknown Student'}</div>
                      <div className="text-xs text-slate-400">
                        {att.student?.enrollmentNumber || `@${att.student?.username}`}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono font-bold text-white">
                      {att.score !== null ? `${att.score} / ${att.totalQuestions}` : '-'}
                    </td>
                    <td className="px-6 py-4">
                      {att.status === 'SUBMITTED' ? (
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                          att.percentage >= 50 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                        }`}>
                          {att.percentage}%
                        </span>
                      ) : (
                        <span className="text-xs text-amber-400">In Progress</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {att.isFlagged ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-400 border border-red-500/20">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>FLAGGED ({att.focusLostCount} strikes)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>CLEAN ({att.focusLostCount} strikes)</span>
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-400">
                      {new Date(att.startTime).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => handleViewDetails(att.id)}
                        className="p-1.5 rounded-lg text-indigo-400 border border-indigo-500/30 hover:bg-indigo-500/10 transition"
                        title="View Detailed Answer Key"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(att.id)}
                        className="p-1.5 rounded-lg text-red-400 border border-red-500/30 hover:bg-red-500/10 transition"
                        title="Delete attempt"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Attempt Details Breakdown Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={selectedAttemptDetail ? `Submission Breakdown: ${selectedAttemptDetail.student?.fullName}` : 'Attempt Details'}
        maxWidth="max-w-3xl"
      >
        {selectedAttemptDetail && (
          <div className="space-y-6">
            {/* Summary card */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-900 rounded-2xl border border-slate-700 text-center text-xs">
              <div>
                <span className="block text-slate-400">Score</span>
                <strong className="text-white text-base font-mono">
                  {selectedAttemptDetail.score} / {selectedAttemptDetail.totalQuestions}
                </strong>
              </div>
              <div>
                <span className="block text-slate-400">Percentage</span>
                <strong className="text-indigo-400 text-base font-mono">
                  {selectedAttemptDetail.totalQuestions > 0 ? Math.round((selectedAttemptDetail.score / selectedAttemptDetail.totalQuestions) * 100) : 0}%
                </strong>
              </div>
              <div>
                <span className="block text-slate-400">Strikes</span>
                <strong className={selectedAttemptDetail.focusLostCount >= 3 ? 'text-red-400 text-base' : 'text-slate-200 text-base'}>
                  {selectedAttemptDetail.focusLostCount} / 3
                </strong>
              </div>
              <div>
                <span className="block text-slate-400">Proctoring</span>
                <strong className={selectedAttemptDetail.isFlagged ? 'text-red-400 text-base' : 'text-emerald-400 text-base'}>
                  {selectedAttemptDetail.proctoringStatus}
                </strong>
              </div>
            </div>

            {/* Questions breakdown */}
            <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-2">
              {selectedAttemptDetail.questionDetails.map((q) => (
                <div
                  key={q.questionId}
                  className={`p-4 rounded-2xl border ${
                    q.isCorrect ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-red-500/5 border-red-500/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-white">
                      Q{q.questionNumber}. {q.questionText}
                    </span>
                    <span className="flex-shrink-0">
                      {q.isCorrect ? (
                        <span className="inline-flex items-center space-x-1 text-xs text-emerald-400 font-semibold">
                          <CheckCircle className="w-4 h-4" />
                          <span>Correct</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 text-xs text-red-400 font-semibold">
                          <XCircle className="w-4 h-4" />
                          <span>Incorrect</span>
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-xs">
                    {q.options.map((opt) => {
                      const isChosen = q.studentSelectedOptions.includes(opt.optionNumber);
                      const isRight = q.correctOptions.includes(opt.optionNumber);

                      let style = 'bg-slate-800/40 border-slate-700/60 text-slate-300';
                      if (isRight && isChosen) {
                        style = 'bg-emerald-500/20 border-emerald-500 text-emerald-200 font-medium';
                      } else if (isRight && !isChosen) {
                        style = 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300';
                      } else if (!isRight && isChosen) {
                        style = 'bg-red-500/20 border-red-500 text-red-200 font-medium line-through';
                      }

                      return (
                        <div key={opt.optionNumber} className={`p-2.5 rounded-xl border flex items-center justify-between ${style}`}>
                          <span>{opt.optionNumber}. {opt.optionText}</span>
                          <span className="text-[10px] uppercase font-bold">
                            {isChosen && '(Student Selection)'}
                            {isRight && ' ★'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-700">
              <button
                onClick={() => setDetailModalOpen(false)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-sm font-semibold transition"
              >
                Close Breakdown
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
