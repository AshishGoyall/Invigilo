import React, { useState, useEffect } from 'react';
import apiClient from '../../api/apiClient';
import Modal from '../../components/Modal';
import { PlusCircle, Clock, FileText, Layers, Power, GitBranch } from 'lucide-react';

export default function ExamsTab({ onSelectExamForBank }) {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [reviseModalOpen, setReviseModalOpen] = useState(false);
  const [selectedExam, setSelectedExam] = useState(null);

  const [formData, setFormData] = useState({ title: '', durationMinutes: 30 });

  useEffect(() => {
    loadExams();
  }, []);

  const loadExams = async () => {
    try {
      const res = await apiClient.get('/admin/exams');
      setExams(res.data);
    } catch (err) {
      console.error('Error loading exams:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/admin/exams', formData);
      setCreateModalOpen(false);
      setFormData({ title: '', durationMinutes: 30 });
      loadExams();
    } catch (err) {
      alert(err.response?.data?.message || 'Error creating exam');
    }
  };

  const handleReviseSubmit = async (e) => {
    e.preventDefault();
    if (!selectedExam) return;
    try {
      await apiClient.post(`/admin/exams/${selectedExam.id}/revisions`, formData);
      setReviseModalOpen(false);
      setSelectedExam(null);
      loadExams();
    } catch (err) {
      alert(err.response?.data?.message || 'Error revising exam');
    }
  };

  const handleToggleActive = async (exam) => {
    try {
      if (exam.isActive) {
        await apiClient.delete(`/admin/exams/${exam.id}`);
      } else {
        await apiClient.post(`/admin/exams/${exam.id}/reactivate`);
      }
      loadExams();
    } catch (err) {
      alert('Error updating exam status');
    }
  };

  const openRevise = (exam) => {
    setSelectedExam(exam);
    setFormData({ title: `${exam.title} (Rev ${exam.versionNumber + 1})`, durationMinutes: exam.durationMinutes });
    setReviseModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Top action bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Managed Assessments</h2>
          <p className="text-xs text-slate-400">Manage definitions, duration limits, and version revisions.</p>
        </div>

        <button
          onClick={() => {
            setFormData({ title: '', durationMinutes: 30 });
            setCreateModalOpen(true);
          }}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold flex items-center space-x-2 shadow-lg shadow-indigo-600/30 transition"
        >
          <PlusCircle className="w-4 h-4" />
          <span>New Exam Definition</span>
        </button>
      </div>

      {/* Exams Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {exams.map((exam) => (
          <div
            key={exam.id}
            className={`bg-slate-900 border rounded-2xl p-6 shadow-xl flex flex-col justify-between transition-all ${
              exam.isActive ? 'border-slate-800 hover:border-slate-700' : 'border-slate-800/40 opacity-70'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 flex items-center space-x-1">
                  <GitBranch className="w-3 h-3" />
                  <span>v{exam.versionNumber}</span>
                </span>
                <span className="text-xs text-slate-400 flex items-center space-x-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{exam.durationMinutes} mins</span>
                </span>
              </div>

              <h3 className="text-lg font-bold text-white mb-2 leading-snug">{exam.title}</h3>

              <div className="flex items-center space-x-4 text-xs text-slate-400 mb-6">
                <span className="flex items-center space-x-1">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span>{exam.questionCount} Questions</span>
                </span>
                <span className="flex items-center space-x-1">
                  <Layers className="w-3.5 h-3.5 text-slate-500" />
                  <span>{exam.attemptCount} Attempts</span>
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-800">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => onSelectExamForBank && onSelectExamForBank(exam.id)}
                  className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition text-center"
                >
                  Manage Questions ({exam.questionCount})
                </button>
                <button
                  onClick={() => openRevise(exam)}
                  className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-400 transition"
                  title="Revise / create version"
                >
                  Revise
                </button>
                <button
                  onClick={() => handleToggleActive(exam)}
                  className={`p-2 rounded-xl border text-xs font-semibold transition ${
                    exam.isActive
                      ? 'text-amber-400 border-amber-500/30 hover:bg-amber-500/10'
                      : 'text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10'
                  }`}
                  title={exam.isActive ? 'Deactivate' : 'Reactivate'}
                >
                  <Power className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Exam Modal */}
      <Modal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} title="Create New Examination">
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">Exam Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Distributed Systems Final Assessment"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">Duration (Minutes) *</label>
            <input
              type="number"
              required
              min="1"
              max="300"
              value={formData.durationMinutes}
              onChange={(e) => setFormData({ ...formData, durationMinutes: e.target.value })}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
            />
          </div>

          <div className="pt-4 flex justify-end space-x-3 border-t border-slate-700">
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="px-4 py-2 rounded-xl text-slate-400 hover:text-white bg-slate-900 transition text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-sm transition"
            >
              Save Exam
            </button>
          </div>
        </form>
      </Modal>

      {/* Revise Exam Modal */}
      <Modal isOpen={reviseModalOpen} onClose={() => setReviseModalOpen(false)} title="Revise Exam (New Version)">
        <form onSubmit={handleReviseSubmit} className="space-y-4">
          <p className="text-xs text-slate-400">
            Revising an exam supersedes the previous version while preserving past attempt historical records.
          </p>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">New Version Title</label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">Duration (Minutes)</label>
            <input
              type="number"
              required
              min="1"
              value={formData.durationMinutes}
              onChange={(e) => setFormData({ ...formData, durationMinutes: e.target.value })}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
            />
          </div>

          <div className="pt-4 flex justify-end space-x-3 border-t border-slate-700">
            <button
              type="button"
              onClick={() => setReviseModalOpen(false)}
              className="px-4 py-2 rounded-xl text-slate-400 hover:text-white bg-slate-900 transition text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl text-sm transition"
            >
              Create Revision
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
