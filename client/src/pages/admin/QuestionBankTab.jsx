import React, { useState, useEffect } from 'react';
import apiClient from '../../api/apiClient';
import Modal from '../../components/Modal';
import { Plus, Trash2, CheckCircle, HelpCircle, Layers } from 'lucide-react';

export default function QuestionBankTab({ preselectedExamId }) {
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState(preselectedExamId || '');
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);

  // Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    questionText: '',
    questionType: 'SINGLE',
    options: [
      { optionNumber: 1, optionText: '', isCorrect: true },
      { optionNumber: 2, optionText: '', isCorrect: false },
      { optionNumber: 3, optionText: '', isCorrect: false },
      { optionNumber: 4, optionText: '', isCorrect: false }
    ]
  });

  useEffect(() => {
    loadExams();
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      loadQuestions(selectedExamId);
    }
  }, [selectedExamId]);

  const loadExams = async () => {
    try {
      const res = await apiClient.get('/admin/exams');
      setExams(res.data);
      if (!selectedExamId && res.data.length > 0) {
        setSelectedExamId(res.data[0].id);
      }
    } catch (err) {
      console.error('Error loading exams:', err);
    }
  };

  const loadQuestions = async (examId) => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/admin/exams/${examId}/questions`);
      setQuestions(res.data);
    } catch (err) {
      console.error('Error loading questions:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddOption = () => {
    setFormData((prev) => ({
      ...prev,
      options: [
        ...prev.options,
        { optionNumber: prev.options.length + 1, optionText: '', isCorrect: false }
      ]
    }));
  };

  const handleRemoveOption = (idx) => {
    if (formData.options.length <= 2) {
      alert('A question must have at least 2 options.');
      return;
    }
    const updated = formData.options.filter((_, i) => i !== idx).map((opt, i) => ({
      ...opt,
      optionNumber: i + 1
    }));
    setFormData((prev) => ({ ...prev, options: updated }));
  };

  const handleOptionCorrectToggle = (idx) => {
    setFormData((prev) => {
      if (prev.questionType === 'SINGLE') {
        const updated = prev.options.map((opt, i) => ({
          ...opt,
          isCorrect: i === idx
        }));
        return { ...prev, options: updated };
      } else {
        // MULTI
        const updated = prev.options.map((opt, i) => (i === idx ? { ...opt, isCorrect: !opt.isCorrect } : opt));
        return { ...prev, options: updated };
      }
    });
  };

  const handleOptionTextChange = (idx, text) => {
    const updated = [...formData.options];
    updated[idx].optionText = text;
    setFormData({ ...formData, options: updated });
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!selectedExamId) return;

    // Validate that at least one option is correct
    const hasCorrect = formData.options.some((o) => o.isCorrect);
    if (!hasCorrect) {
      alert('Please mark at least one option as the correct answer.');
      return;
    }

    try {
      await apiClient.post(`/admin/exams/${selectedExamId}/questions`, formData);
      setCreateModalOpen(false);
      setFormData({
        questionText: '',
        questionType: 'SINGLE',
        options: [
          { optionNumber: 1, optionText: '', isCorrect: true },
          { optionNumber: 2, optionText: '', isCorrect: false },
          { optionNumber: 3, optionText: '', isCorrect: false },
          { optionNumber: 4, optionText: '', isCorrect: false }
        ]
      });
      loadQuestions(selectedExamId);
    } catch (err) {
      alert(err.response?.data?.message || 'Error creating question');
    }
  };

  const handleDelete = async (questionId) => {
    if (!window.confirm('Delete this question?')) return;
    try {
      await apiClient.delete(`/admin/questions/${questionId}`);
      loadQuestions(selectedExamId);
    } catch (err) {
      alert('Error deleting question');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top selector and action bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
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

        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold flex items-center justify-center space-x-2 shadow-lg shadow-indigo-600/30 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Question</span>
        </button>
      </div>

      {/* Questions list */}
      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading questions...</div>
      ) : questions.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/50 rounded-2xl border border-slate-800">
          <HelpCircle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-slate-300">No questions found for this exam</h3>
          <p className="text-slate-500 text-sm">Click "Add New Question" above to start populating this test.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <div key={q._id} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="flex items-start space-x-3">
                  <span className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400 font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-400 mr-2 uppercase">
                      {q.questionType}
                    </span>
                    <h4 className="text-base font-semibold text-white mt-1 leading-snug">{q.questionText}</h4>
                  </div>
                </div>

                <button
                  onClick={() => handleDelete(q._id)}
                  className="p-1.5 text-slate-400 hover:text-red-400 rounded-lg hover:bg-slate-800 transition"
                  title="Delete question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Options display */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4 pt-4 border-t border-slate-800/80">
                {q.options.map((opt) => (
                  <div
                    key={opt.optionNumber}
                    className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
                      opt.isCorrect
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300 font-medium'
                        : 'bg-slate-800/50 border-slate-700/60 text-slate-300'
                    }`}
                  >
                    <span className="flex items-center space-x-2">
                      <span className="w-5 h-5 rounded-full bg-slate-700 text-slate-300 font-bold flex items-center justify-center text-[10px]">
                        {opt.optionNumber}
                      </span>
                      <span>{opt.optionText}</span>
                    </span>
                    {opt.isCorrect && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center space-x-1">
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Correct</span>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Question Modal */}
      <Modal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} title="Author Question" maxWidth="max-w-2xl">
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
              Question Text *
            </label>
            <textarea
              required
              rows={3}
              value={formData.questionText}
              onChange={(e) => setFormData({ ...formData, questionText: e.target.value })}
              placeholder="e.g. Which layer of the OSI model coordinates reliable end-to-end data transfer?"
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
              Question Type
            </label>
            <div className="flex space-x-4">
              <label className="flex items-center space-x-2 text-sm text-slate-300 cursor-pointer">
                <input
                  type="radio"
                  name="qType"
                  value="SINGLE"
                  checked={formData.questionType === 'SINGLE'}
                  onChange={() => setFormData({ ...formData, questionType: 'SINGLE' })}
                  className="text-indigo-600"
                />
                <span>Single Choice</span>
              </label>
              <label className="flex items-center space-x-2 text-sm text-slate-300 cursor-pointer">
                <input
                  type="radio"
                  name="qType"
                  value="MULTI"
                  checked={formData.questionType === 'MULTI'}
                  onChange={() => setFormData({ ...formData, questionType: 'MULTI' })}
                  className="text-indigo-600"
                />
                <span>Multiple Choice (Multiple Correct)</span>
              </label>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Answer Options (Check the correct answers)
              </label>
              <button
                type="button"
                onClick={handleAddOption}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
              >
                + Add Another Option
              </button>
            </div>

            <div className="space-y-2">
              {formData.options.map((opt, idx) => (
                <div key={idx} className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => handleOptionCorrectToggle(idx)}
                    className={`p-2 rounded-xl border text-xs font-semibold flex items-center space-x-1 transition ${
                      opt.isCorrect
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                    title="Toggle correct status"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>Correct</span>
                  </button>

                  <input
                    type="text"
                    required
                    placeholder={`Option ${opt.optionNumber} text`}
                    value={opt.optionText}
                    onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-sm"
                  />

                  {formData.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(idx)}
                      className="p-2 text-slate-400 hover:text-red-400 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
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
              Save Question
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
