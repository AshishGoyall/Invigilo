import React, { useState, useEffect } from 'react';
import apiClient from '../../api/apiClient';
import Modal from '../../components/Modal';
import { ShieldAlert, Camera, Eye, AlertTriangle, Clock, CheckCircle } from 'lucide-react';

export default function ProctorTab() {
  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [attempts, setAttempts] = useState([]);
  const [selectedAttemptId, setSelectedAttemptId] = useState('');
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);

  // Evidence Modal
  const [evidenceModalOpen, setEvidenceModalOpen] = useState(false);
  const [selectedEvidence, setSelectedEvidence] = useState(null);

  useEffect(() => {
    loadExams();
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      loadAttempts(selectedExamId);
    }
  }, [selectedExamId]);

  useEffect(() => {
    if (selectedAttemptId) {
      loadEvents(selectedAttemptId);
    } else {
      setEvents([]);
    }
  }, [selectedAttemptId]);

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
      // Auto-select first attempt with strikes if any
      const flaggedOne = res.data.find((a) => a.focusLostCount > 0);
      if (flaggedOne) {
        setSelectedAttemptId(flaggedOne.id);
      } else if (res.data.length > 0) {
        setSelectedAttemptId(res.data[0].id);
      } else {
        setSelectedAttemptId('');
      }
    } catch (err) {
      console.error('Error loading attempts:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadEvents = async (attemptId) => {
    try {
      const res = await apiClient.get(`/admin/attempts/${attemptId}/events`);
      setEvents(res.data);
    } catch (err) {
      console.error('Error loading proctor events:', err);
    }
  };

  const handleInspectEvidence = async (eventId) => {
    try {
      const res = await apiClient.get(`/admin/events/${eventId}/evidence`);
      setSelectedEvidence(res.data);
      setEvidenceModalOpen(true);
    } catch (err) {
      alert('No visual evidence found for this incident.');
    }
  };

  const currentAttempt = attempts.find((a) => a.id === selectedAttemptId);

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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Attempts with Violations list */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <h3 className="text-sm font-bold text-white mb-3 uppercase tracking-wider">Candidate Sessions</h3>

          {loading ? (
            <div className="text-center py-8 text-slate-400 text-xs">Loading sessions...</div>
          ) : attempts.length === 0 ? (
            <div className="text-center py-8 text-slate-500 text-xs">No candidate sessions yet.</div>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {attempts.map((att) => {
                const isSelected = att.id === selectedAttemptId;
                return (
                  <div
                    key={att.id}
                    onClick={() => setSelectedAttemptId(att.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-md shadow-indigo-500/10'
                        : 'bg-slate-800/40 border-slate-700/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-xs text-white">{att.student?.fullName || 'Student'}</div>
                      <div className="text-[10px] text-slate-400">
                        {att.student?.enrollmentNumber || `@${att.student?.username}`}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className={`inline-flex items-center space-x-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        att.isFlagged ? 'bg-red-500/15 text-red-400 border border-red-500/30' : att.focusLostCount > 0 ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-400'
                      }`}>
                        {att.focusLostCount} Strikes
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Incident Timeline & Evidence Inspector */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-white">Proctoring Incident Timeline</h3>
                <p className="text-xs text-slate-400">
                  {currentAttempt ? `Inspecting ${currentAttempt.student?.fullName} (${currentAttempt.focusLostCount} recorded violations)` : 'Select a candidate to review'}
                </p>
              </div>

              {currentAttempt && (
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                  currentAttempt.isFlagged ? 'bg-red-500/20 text-red-300 border border-red-500/40' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                }`}>
                  Status: {currentAttempt.proctoringStatus}
                </span>
              )}
            </div>

            {/* Events timeline */}
            {events.length === 0 ? (
              <div className="text-center py-16 text-slate-500">
                <CheckCircle className="w-12 h-12 text-emerald-500/50 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-300">Clean Session — No Violations Recorded</p>
                <p className="text-xs text-slate-500 mt-1">This student maintained full focus throughout the test.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {events.map((ev) => (
                  <div
                    key={ev._id}
                    className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/80 flex items-center justify-between"
                  >
                    <div className="flex items-start space-x-3">
                      <div className={`p-2 rounded-lg mt-0.5 ${ev.resultViolationCount >= 3 ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'}`}>
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-sm text-white">Strike #{ev.resultViolationCount}</span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-700 text-slate-300">
                            {ev.eventType}
                          </span>
                          {ev.isLongAbsence && (
                            <span className="text-[10px] font-bold text-red-400 bg-red-500/10 px-1.5 py-0.5 rounded">
                              LONG ABSENCE (&gt;30s)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 mt-1 flex items-center space-x-3">
                          <span>{new Date(ev.recordedAt).toLocaleTimeString()}</span>
                          {ev.awayDurationMs && (
                            <span>• Away duration: {Math.round(ev.awayDurationMs / 1000)}s</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleInspectEvidence(ev._id)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center space-x-1.5 shadow transition"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>View Snapshot</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Snapshot Evidence Viewer Modal */}
      <Modal
        isOpen={evidenceModalOpen}
        onClose={() => setEvidenceModalOpen(false)}
        title="Proctor Violation Visual Evidence"
        maxWidth="max-w-4xl"
      >
        {selectedEvidence && (
          <div className="space-y-4">
            <div className="relative aspect-video bg-black rounded-2xl overflow-hidden border border-slate-700 shadow-2xl flex items-center justify-center">
              <img
                src={selectedEvidence.screenshotData}
                alt="Proctor Violation Evidence"
                className="w-full h-full object-contain"
              />
              <div className="absolute top-2 left-2 bg-slate-950/80 px-2.5 py-1 rounded-md text-[10px] font-mono text-emerald-400 border border-slate-700">
                EVIDENCE TYPE: {selectedEvidence.evidenceType}
              </div>
              <div className="absolute bottom-2 right-2 bg-slate-950/80 px-2.5 py-1 rounded-md text-[10px] font-mono text-slate-300 border border-slate-700">
                TIMESTAMP: {new Date(selectedEvidence.recordedAt).toLocaleString()}
              </div>
            </div>

            <p className="text-xs text-slate-400 text-center">
              Captured automatically via browser media canvas at the exact millisecond of the focus-loss incident.
            </p>

            <div className="flex justify-end pt-2 border-t border-slate-700">
              <button
                onClick={() => setEvidenceModalOpen(false)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-sm font-semibold transition"
              >
                Close Viewer
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
