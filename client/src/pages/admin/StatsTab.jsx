import React, { useState, useEffect } from 'react';
import apiClient from '../../api/apiClient';
import { BarChart3, TrendingUp, CheckCircle, AlertCircle, Percent } from 'lucide-react';

export default function StatsTab() {
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadExams();
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      loadStats(selectedExamId);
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

  const loadStats = async (examId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/admin/exams/${examId}/statistics`);
      setStats(res.data);
    } catch (err) {
      console.error('Error loading stats:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Selector */}
      <div className="flex items-center space-x-3">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">Select Exam:</label>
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

      {loading ? (
        <div className="text-center py-12 text-slate-400">Computing statistics...</div>
      ) : !stats || stats.totalAttempts === 0 ? (
        <div className="text-center py-16 bg-slate-900/50 rounded-2xl border border-slate-800">
          <BarChart3 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-slate-300">No completed submissions yet</h3>
          <p className="text-slate-500 text-sm">Statistics will calculate once students submit this exam.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Metrics summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Total Submissions</span>
              <div className="text-3xl font-extrabold text-white mt-2 font-mono">{stats.totalAttempts}</div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Average Score</span>
              <div className="text-3xl font-extrabold text-indigo-400 mt-2 font-mono">
                {stats.averagePercentage}%
                <span className="text-xs text-slate-400 ml-2 font-normal font-sans">({stats.averageScore} pts)</span>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Pass Rate (≥50%)</span>
              <div className="text-3xl font-extrabold text-emerald-400 mt-2 font-mono">{stats.passRate}%</div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
              <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Highest / Lowest</span>
              <div className="text-3xl font-extrabold text-white mt-2 font-mono">
                {stats.highestScore} <span className="text-base text-slate-500 font-sans">/ {stats.lowestScore}</span>
              </div>
            </div>
          </div>

          {/* Question Breakdown */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-white mb-4">Question Accuracy & Difficulty Analysis</h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-800/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700">
                  <tr>
                    <th className="px-6 py-3 w-16">#</th>
                    <th className="px-6 py-3">Question</th>
                    <th className="px-6 py-3 w-32">Type</th>
                    <th className="px-6 py-3 w-36">Correct Answers</th>
                    <th className="px-6 py-3 w-48">Accuracy Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {stats.questionStats.map((q) => (
                    <tr key={q.questionId} className="hover:bg-slate-800/40 transition">
                      <td className="px-6 py-4 font-mono font-bold text-indigo-400">{q.questionNumber}</td>
                      <td className="px-6 py-4 text-white font-medium">{q.questionText}</td>
                      <td className="px-6 py-4 text-xs">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">{q.questionType}</span>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs">
                        {q.correctAnswersCount} / {stats.totalAttempts}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-24 bg-slate-800 rounded-full h-2 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                q.accuracyPercentage >= 70
                                  ? 'bg-emerald-500'
                                  : q.accuracyPercentage >= 40
                                  ? 'bg-amber-400'
                                  : 'bg-red-500'
                              }`}
                              style={{ width: `${q.accuracyPercentage}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs font-bold text-white">{q.accuracyPercentage}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
