import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import apiClient from '../../api/apiClient';
import ProctorPip from '../../components/ProctorPip';
import Modal from '../../components/Modal';
import {
  Clock,
  ShieldAlert,
  ShieldCheck,
  Camera,
  CheckCircle,
  Flag,
  ArrowLeft,
  ArrowRight,
  Maximize2,
  AlertTriangle,
  RotateCcw,
  Send,
  Save,
  Check,
  Monitor
} from 'lucide-react';

export default function ExamPlayer() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // State
  const [examInfo, setExamInfo] = useState(location.state?.attemptData || null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [questionId]: [selectedOptionNumbers] }
  const [flagged, setFlagged] = useState({}); // { [questionId]: boolean }
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [autosaveStatus, setAutosaveStatus] = useState('saved'); // 'saving' | 'saved'
  const [strikes, setStrikes] = useState(0);
  const [isFlagged, setIsFlagged] = useState(false);
  const [loading, setLoading] = useState(true);

  // Modals & Proctoring Setup Gate
  const [proctoringReady, setProctoringReady] = useState(false);
  const [hasWebcam, setHasWebcam] = useState(false);
  const [hasScreenShare, setHasScreenShare] = useState(false);
  const [strikeModalOpen, setStrikeModalOpen] = useState(false);
  const [strikeMessage, setStrikeMessage] = useState('');
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [resultData, setResultData] = useState(null);

  // Refs
  const proctorRef = useRef(null);
  const timerRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const awayTimerStartRef = useRef(null);
  const currentEventIdRef = useRef(null);
  const gracePeriodRef = useRef(0);
  const lastStrikeTimeRef = useRef(0);
  const isProcessingStrikeRef = useRef(false);

  // Load Attempt, Questions, and Existing Answers
  useEffect(() => {
    loadExamData();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [attemptId]);

  const loadExamData = async () => {
    try {
      const [questionsRes, answersRes] = await Promise.all([
        apiClient.get(`/student/attempts/${attemptId}/questions`),
        apiClient.get(`/student/attempts/${attemptId}/answers`)
      ]);

      setQuestions(questionsRes.data);
      setAnswers(answersRes.data || {});

      if (examInfo?.remainingSeconds) {
        setRemainingSeconds(examInfo.remainingSeconds);
        setStrikes(examInfo.focusLostCount || 0);
        setIsFlagged(examInfo.isFlagged || false);
      } else {
        // Fallback default 30 mins
        setRemainingSeconds(30 * 60);
      }

      setLoading(false);
    } catch (err) {
      console.error('Failed to load exam data:', err);
      alert('Error loading exam session. Returning to dashboard.');
      navigate('/student');
    }
  };

  // Timer countdown (only starts once proctoring setup is complete)
  useEffect(() => {
    if (loading || !proctoringReady || remainingSeconds <= 0 || resultData) return;

    timerRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleAutoSubmit('Time Expired! Your exam has been automatically submitted.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [loading, proctoringReady, resultData]);

  // Anti-Cheat Proctoring Listeners (ONLY active after permissions & setup are complete!)
  useEffect(() => {
    if (loading || !proctoringReady || resultData) return;

    const handleFocusLoss = (reason) => {
      if (isSubmittingRef.current || resultData) return;
      // Ignore during fullscreen transition grace period
      if (Date.now() < gracePeriodRef.current) return;
      // Cooldown (2.5s) so simultaneous blur + visibilitychange + fullscreenchange = 1 strike, not 3
      if (isProcessingStrikeRef.current || Date.now() - lastStrikeTimeRef.current < 2500) return;

      triggerProctorStrike(reason);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        handleFocusLoss('Tab switch or window minimization detected');
      } else {
        handleReturnFromAway();
      }
    };

    const onWindowBlur = () => {
      handleFocusLoss('Focus lost: student clicked outside examination window');
    };

    const onWindowFocus = () => {
      handleReturnFromAway();
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        handleFocusLoss('Exited locked fullscreen mode');
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [loading, proctoringReady, resultData, strikes]);

  // Request fullscreen on user prompt
  const requestFullscreenMode = () => {
    try {
      gracePeriodRef.current = Date.now() + 1800;
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch((e) => console.log('Fullscreen rejected:', e));
      }
    } catch (e) {
      console.log('Fullscreen error:', e);
    }
  };

  const handleStartScreenShare = async () => {
    if (proctorRef.current) {
      const ok = await proctorRef.current.startScreenShare();
      if (ok) {
        setHasScreenShare(true);
      }
    }
  };

  const handleBeginExam = () => {
    gracePeriodRef.current = Date.now() + 2000;
    requestFullscreenMode();
    setProctoringReady(true);
  };

  // Trigger violation strike
  const triggerProctorStrike = async (reason) => {
    isProcessingStrikeRef.current = true;
    lastStrikeTimeRef.current = Date.now();
    awayTimerStartRef.current = Date.now();
    const clientEventId = `ev_${attemptId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // 1. CAPTURE SNAPSHOT (waits 300ms so user's display has switched to other tab)
    let snapshot = null;
    let evidenceType = 'SCREENSHOT';
    if (proctorRef.current) {
      snapshot = await proctorRef.current.captureSnapshot(reason);
      if (proctorRef.current.getEvidenceType) {
        evidenceType = proctorRef.current.getEvidenceType();
      }
    }

    try {
      // 2. Record incident AND save snapshot atomically in one request
      const res = await apiClient.post(`/student/attempts/${attemptId}/events`, {
        eventType: 'FOCUS_LOST',
        clientEventId,
        screenshotData: snapshot,
        evidenceType
      });

      const { violationCount, isFlagged: flaggedStatus, attemptStatus, eventId } = res.data;
      currentEventIdRef.current = eventId;
      setStrikes(violationCount);
      setIsFlagged(flaggedStatus);

      // Backup upload if event was pre-existing without screenshot
      if (snapshot && eventId) {
        apiClient.post(`/student/attempts/${attemptId}/events/${eventId}/proctor-evidence`, {
          screenshotData: snapshot,
          evidenceType
        }).catch(() => {});
      }

      // 3. Handle Strike UI
      if (violationCount >= 3 || attemptStatus === 'SUBMITTED') {
        setStrikeMessage('VIOLATION LIMIT REACHED (3/3 Strikes). Your exam has been locked, scored, and submitted as FLAGGED.');
        setStrikeModalOpen(true);
        isSubmittingRef.current = true;
        // Fetch final result
        setTimeout(() => fetchFinalResult(), 1500);
      } else {
        setStrikeMessage(`PROCTOR VIOLATION WARNING (Strike ${violationCount} of 3)\n\nReason: ${reason}\n\nDo not switch tabs or click outside the exam. A 3rd strike will automatically terminate and flag your exam.`);
        setStrikeModalOpen(true);
      }
    } catch (err) {
      console.error('Error logging incident:', err);
    } finally {
      isProcessingStrikeRef.current = false;
    }
  };

  // Handle student returning to window
  const handleReturnFromAway = async () => {
    if (currentEventIdRef.current) {
      try {
        await apiClient.post(`/student/attempts/${attemptId}/events/${currentEventIdRef.current}/return`);
      } catch (err) {
        console.error('Error recording return:', err);
      } finally {
        currentEventIdRef.current = null;
      }
    }
  };

  // Option selection handler with autosave
  const handleOptionToggle = async (questionId, optionNumber, questionType) => {
    const current = answers[questionId] || [];
    let updated;

    if (questionType === 'MULTI') {
      if (current.includes(optionNumber)) {
        updated = current.filter((num) => num !== optionNumber);
      } else {
        updated = [...current, optionNumber];
      }
    } else {
      // SINGLE
      updated = [optionNumber];
    }

    // Optimistic UI update
    setAnswers((prev) => ({ ...prev, [questionId]: updated }));
    setAutosaveStatus('saving');

    // Background autosave
    try {
      await apiClient.post(`/student/attempts/${attemptId}/answers`, {
        questionId,
        selectedOptions: updated
      });
      setAutosaveStatus('saved');
    } catch (err) {
      console.error('Autosave error:', err);
      setAutosaveStatus('error');
    }
  };

  const handleClearResponse = async (questionId) => {
    setAnswers((prev) => ({ ...prev, [questionId]: [] }));
    setAutosaveStatus('saving');
    try {
      await apiClient.post(`/student/attempts/${attemptId}/answers`, {
        questionId,
        selectedOptions: []
      });
      setAutosaveStatus('saved');
    } catch (err) {
      console.error('Clear error:', err);
    }
  };

  const toggleFlagQuestion = (questionId) => {
    setFlagged((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  // Manual or automatic submission
  const handleSubmitExam = async () => {
    isSubmittingRef.current = true;
    try {
      const res = await apiClient.post(`/student/attempts/${attemptId}/submit`);
      setSubmitModalOpen(false);
      setResultData(res.data);
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Error submitting exam.');
    }
  };

  const handleAutoSubmit = async (reason) => {
    isSubmittingRef.current = true;
    try {
      const res = await apiClient.post(`/student/attempts/${attemptId}/submit`);
      setResultData(res.data);
      alert(reason);
    } catch (err) {
      fetchFinalResult();
    }
  };

  const fetchFinalResult = async () => {
    try {
      const historyRes = await apiClient.get('/student/history');
      const match = historyRes.data.find((h) => h.id === attemptId);
      if (match) {
        setResultData(match);
      }
    } catch (e) {
      navigate('/student');
    }
  };

  // Format time mm:ss
  const formatTime = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-300">
        Loading examination environment...
      </div>
    );
  }

  // ----------------- RESULTS VIEW -----------------
  if (resultData) {
    const percentage = resultData.totalQuestions > 0
      ? Math.round((resultData.score / resultData.totalQuestions) * 100)
      : 0;

    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 text-slate-100">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center shadow-2xl">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <CheckCircle className="w-8 h-8" />
          </div>

          <h2 className="text-2xl font-bold text-white">Assessment Submitted</h2>
          <p className="text-sm text-slate-400 mt-1 mb-6">Your answers have been graded authoritatively.</p>

          <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/60 mb-6">
            <div className="text-4xl font-extrabold text-white font-mono tracking-tight">
              {resultData.score} <span className="text-lg text-slate-400 font-sans">/ {resultData.totalQuestions}</span>
            </div>
            <div className={`mt-2 inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${
              percentage >= 50 ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
            }`}>
              Score: {percentage}% • {percentage >= 50 ? 'PASSED' : 'NEEDS IMPROVEMENT'}
            </div>

            {resultData.isFlagged && (
              <div className="mt-3 text-xs text-red-400 font-medium flex items-center justify-center space-x-1">
                <AlertTriangle className="w-4 h-4" />
                <span>Flagged for Proctor Review ({resultData.focusLostCount} strikes)</span>
              </div>
            )}
          </div>

          <button
            onClick={() => navigate('/student')}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-xl shadow-lg shadow-indigo-600/30 transition"
          >
            Return to Student Dashboard
          </button>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const currentAnswers = currentQ ? answers[currentQ.id] || [] : [];
  const answeredCount = Object.values(answers).filter((arr) => arr.length > 0).length;
  const unansweredCount = questions.length - answeredCount;
  const flaggedCount = Object.values(flagged).filter(Boolean).length;

  return (
    <div
      className="min-h-screen bg-slate-950 flex flex-col text-slate-100 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Live Proctoring Webcam & Screen Capture PiP (persists across Setup Gate & Exam) */}
      <ProctorPip
        ref={proctorRef}
        onPermissionChange={(ok) => setHasWebcam(ok)}
        onScreenShareChange={(active) => {
          setHasScreenShare(active);
          if (!active && proctoringReady && !isSubmittingRef.current && !resultData) {
            if (Date.now() >= gracePeriodRef.current && !isProcessingStrikeRef.current) {
              triggerProctorStrike('Candidate stopped screen sharing during exam');
            }
          }
        }}
      />

      {!proctoringReady ? (
        /* Pre-Exam Security & Permissions Gate (No strikes triggered here!) */
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6">
            <div className="text-center">
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-bold text-white">Pre-Exam Security Verification</h2>
              <p className="text-xs text-slate-400 mt-1">
                Complete the permissions below before your exam timer and anti-cheat monitoring begin.
              </p>
            </div>

            <div className="space-y-3">
              {/* Step 1: Webcam */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                hasWebcam ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-slate-800/60 border-slate-700'
              }`}>
                <div className="flex items-center space-x-3">
                  <Camera className={`w-5 h-5 ${hasWebcam ? 'text-emerald-400' : 'text-amber-400'}`} />
                  <div>
                    <div className="text-sm font-semibold text-white">1. Webcam Feed</div>
                    <div className="text-xs text-slate-400">
                      {hasWebcam ? 'Camera connected and streaming' : 'Optional — click Retry in corner if disabled'}
                    </div>
                  </div>
                </div>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                  hasWebcam ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                }`}>
                  {hasWebcam ? 'Ready' : 'Offline'}
                </span>
              </div>

              {/* Step 2: Entire Screen Share */}
              <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                hasScreenShare ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-indigo-500/10 border-indigo-500/30'
              }`}>
                <div className="flex items-center space-x-3">
                  <Monitor className={`w-5 h-5 flex-shrink-0 ${hasScreenShare ? 'text-emerald-400' : 'text-indigo-400'}`} />
                  <div>
                    <div className="text-sm font-semibold text-white">2. Entire Screen Share</div>
                    <div className="text-xs text-slate-400">
                      {hasScreenShare
                        ? 'Entire Screen is actively monitored'
                        : 'Select the "Entire Screen" tab in the browser prompt'}
                    </div>
                  </div>
                </div>
                {hasScreenShare ? (
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 flex-shrink-0">
                    Connected
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartScreenShare}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl shadow transition flex-shrink-0"
                  >
                    Share Screen
                  </button>
                )}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-xs text-slate-400 leading-relaxed">
              <strong className="text-slate-200">Note:</strong> No violation strikes are recorded during this setup. Monitoring only starts after you click <strong>Begin Exam</strong> below.
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={!hasScreenShare}
                onClick={handleBeginExam}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold rounded-xl shadow-lg shadow-emerald-600/20 transition flex items-center justify-center space-x-2"
              >
                <Maximize2 className="w-4 h-4" />
                <span>{hasScreenShare ? 'Enter Fullscreen & Begin Exam' : 'Share Entire Screen First to Continue'}</span>
              </button>

              {!hasScreenShare && (
                <button
                  type="button"
                  onClick={handleBeginExam}
                  className="w-full py-2 text-xs text-slate-500 hover:text-slate-300 transition"
                >
                  Continue without screen share (Webcam only)
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>

      {/* Top Sticky Assessment Bar */}
      <header className="bg-slate-900/90 border-b border-slate-800 px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-0 z-30 backdrop-blur">
        <div className="flex items-center space-x-4">
          <button
            onClick={requestFullscreenMode}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
            title="Toggle Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white truncate max-w-[200px] sm:max-w-md">
              {examInfo?.examTitle || 'ExaSecure Assessment'}
            </h2>
            <div className="flex items-center space-x-2 text-xs text-slate-400">
              <span>Question {currentIndex + 1} of {questions.length}</span>
              <span>•</span>
              <span className="flex items-center space-x-1 text-slate-400">
                {autosaveStatus === 'saving' ? (
                  <>
                    <RotateCcw className="w-3 h-3 animate-spin text-amber-400" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>Saved</span>
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Strikes count */}
        <div className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700">
          <ShieldAlert className={`w-4 h-4 ${strikes > 0 ? 'text-amber-400' : 'text-slate-400'}`} />
          <span className="text-xs font-semibold text-slate-300">
            Strikes: <strong className={strikes >= 2 ? 'text-red-400' : strikes === 1 ? 'text-amber-400' : 'text-slate-200'}>{strikes}/3</strong>
          </span>
        </div>

        {/* Right: Timer & Submit button */}
        <div className="flex items-center space-x-3">
          <div className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl border font-mono font-bold text-sm ${
            remainingSeconds < 300
              ? 'bg-red-500/10 border-red-500/40 text-red-400 animate-pulse'
              : 'bg-slate-800 border-slate-700 text-white'
          }`}>
            <Clock className="w-4 h-4 text-indigo-400" />
            <span>{formatTime(remainingSeconds)}</span>
          </div>

          <button
            onClick={() => setSubmitModalOpen(true)}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-lg shadow-emerald-600/30 transition flex items-center space-x-1.5"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Finish & Submit</span>
          </button>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col lg:flex-row gap-6">
        {/* Left: Active Question Card */}
        <main className="flex-1 flex flex-col justify-between bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xl">
          {currentQ ? (
            <div>
              {/* Question Header */}
              <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                    Question {currentIndex + 1}
                  </span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {currentQ.questionType === 'MULTI' ? 'Multiple Choice (Select all that apply)' : 'Single Choice'}
                  </span>
                </div>

                <button
                  onClick={() => toggleFlagQuestion(currentQ.id)}
                  className={`flex items-center space-x-1 text-xs font-semibold px-3 py-1 rounded-xl transition ${
                    flagged[currentQ.id]
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                      : 'text-slate-400 hover:text-slate-200 bg-slate-800/60'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5 fill-current" />
                  <span>{flagged[currentQ.id] ? 'Flagged for Review' : 'Mark for Review'}</span>
                </button>
              </div>

              {/* Question Text */}
              <h3 className="text-base sm:text-lg font-semibold text-white mb-6 leading-relaxed">
                {currentQ.questionText}
              </h3>

              {/* Options */}
              <div className="space-y-3">
                {currentQ.options.map((opt) => {
                  const isSelected = currentAnswers.includes(opt.optionNumber);
                  return (
                    <div
                      key={opt.optionNumber}
                      onClick={() => handleOptionToggle(currentQ.id, opt.optionNumber, currentQ.questionType)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center space-x-3.5 ${
                        isSelected
                          ? 'bg-indigo-600/15 border-indigo-500 text-white shadow-md shadow-indigo-500/10'
                          : 'bg-slate-800/50 border-slate-700/70 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-${currentQ.questionType === 'MULTI' ? 'md' : 'full'} border flex items-center justify-center transition-all ${
                          isSelected ? 'border-indigo-400 bg-indigo-600' : 'border-slate-600'
                        }`}
                      >
                        {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                      <span className="text-sm font-medium leading-normal">{opt.optionText}</span>
                    </div>
                  );
                })}
              </div>

              {/* Clear button */}
              {currentAnswers.length > 0 && (
                <div className="mt-4">
                  <button
                    onClick={() => handleClearResponse(currentQ.id)}
                    className="text-xs text-slate-400 hover:text-red-400 transition underline underline-offset-4"
                  >
                    Clear my response for this question
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-20 text-slate-500">No question selected</div>
          )}

          {/* Nav Controls */}
          <div className="pt-6 mt-8 border-t border-slate-800 flex items-center justify-between">
            <button
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-xl text-sm font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <button
              disabled={currentIndex === questions.length - 1}
              onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
              className="flex items-center space-x-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:pointer-events-none text-white shadow-lg shadow-indigo-600/30 transition"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </main>

        {/* Right: Question Navigator Palette */}
        <aside className="w-full lg:w-80 bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col justify-between">
          <div>
            <h4 className="text-sm font-bold text-white mb-4 uppercase tracking-wider">Question Navigator</h4>

            {/* Status Legend */}
            <div className="grid grid-cols-2 gap-2 text-xs mb-6 pb-4 border-b border-slate-800 text-slate-300">
              <div className="flex items-center space-x-2">
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-3 h-3 rounded-full bg-slate-700" />
                <span>Unanswered ({unansweredCount})</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-3 h-3 rounded-full bg-amber-400" />
                <span>Flagged ({flaggedCount})</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-3 h-3 rounded-full border-2 border-indigo-400 bg-transparent" />
                <span>Current</span>
              </div>
            </div>

            {/* Palette Grid */}
            <div className="grid grid-cols-5 gap-2 max-h-60 overflow-y-auto p-1">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = (answers[q.id] || []).length > 0;
                const isFlaggedQ = !!flagged[q.id];

                let btnClass = 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700';
                if (isFlaggedQ) {
                  btnClass = 'bg-amber-500/20 text-amber-300 border-amber-500/50';
                } else if (isAnswered) {
                  btnClass = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
                }
                if (isCurrent) {
                  btnClass += ' ring-2 ring-indigo-400 font-bold';
                }

                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-10 rounded-xl text-xs font-semibold border transition flex items-center justify-center relative ${btnClass}`}
                  >
                    {idx + 1}
                    {isFlaggedQ && <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-400" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-6 mt-6 border-t border-slate-800">
            <button
              onClick={() => setSubmitModalOpen(true)}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-sm shadow-lg shadow-emerald-600/30 transition flex items-center justify-center space-x-2"
            >
              <Send className="w-4 h-4" />
              <span>Submit Entire Exam</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Proctor Strike Alert Modal */}
      <Modal
        isOpen={strikeModalOpen}
        onClose={() => setStrikeModalOpen(false)}
        title="⚠️ Security & Proctoring Alert"
        maxWidth="max-w-lg"
      >
        <div className="space-y-4 text-sm text-slate-300">
          <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 flex items-start space-x-3">
            <ShieldAlert className="w-6 h-6 flex-shrink-0 text-red-400 mt-0.5" />
            <div className="whitespace-pre-line text-xs sm:text-sm font-medium leading-relaxed">
              {strikeMessage}
            </div>
          </div>

          <p className="text-xs text-slate-400">
            A screenshot/webcam snapshot of this violation event has been uploaded to the examination administration panel.
          </p>

          <div className="pt-3 flex justify-end">
            <button
              onClick={() => {
                setStrikeModalOpen(false);
                requestFullscreenMode();
              }}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm rounded-xl transition"
            >
              I Understand & Resume Exam
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirm Submission Modal */}
      <Modal
        isOpen={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        title="Confirm Exam Submission"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-sm text-slate-300">
          <p>Are you sure you want to finish and submit your exam? You cannot modify your answers once submitted.</p>

          <div className="grid grid-cols-3 gap-2 p-3 bg-slate-800/80 rounded-xl border border-slate-700 text-center text-xs">
            <div>
              <span className="block text-slate-400">Answered</span>
              <strong className="text-emerald-400 text-base">{answeredCount}</strong>
            </div>
            <div>
              <span className="block text-slate-400">Unanswered</span>
              <strong className="text-slate-300 text-base">{unansweredCount}</strong>
            </div>
            <div>
              <span className="block text-slate-400">Flagged</span>
              <strong className="text-amber-400 text-base">{flaggedCount}</strong>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end space-x-3">
            <button
              onClick={() => setSubmitModalOpen(false)}
              className="px-4 py-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition"
            >
              Continue Test
            </button>
            <button
              onClick={handleSubmitExam}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-lg shadow-emerald-600/30 transition"
            >
              Yes, Submit Exam
            </button>
          </div>
        </div>
      </Modal>
        </>
      )}
    </div>
  );
}
