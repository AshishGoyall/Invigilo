import React, { useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import { CameraOff, Monitor, RefreshCw } from 'lucide-react';

const ProctorPip = forwardRef(({ onScreenShareChange, onPermissionChange }, ref) => {
  const webcamVideoRef = useRef(null);
  const screenVideoRef = useRef(null);
  const canvasRef = useRef(null);

  const hasWebcamRef = useRef(false);
  const hasScreenRef = useRef(false);
  const webcamStreamRef = useRef(null);
  const screenStreamRef = useRef(null);

  const [hasWebcam, setHasWebcam] = useState(false);
  const [hasScreen, setHasScreen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  // Initialize Webcam
  const startWebcam = async () => {
    try {
      if (webcamStreamRef.current) {
        webcamStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      const userStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      });
      webcamStreamRef.current = userStream;
      hasWebcamRef.current = true;
      setHasWebcam(true);
      if (webcamVideoRef.current) {
        webcamVideoRef.current.srcObject = userStream;
        await webcamVideoRef.current.play().catch(() => {});
      }
      if (onPermissionChange) onPermissionChange(true);
      return true;
    } catch (err) {
      console.warn('[ProctorPip] Webcam access unavailable:', err);
      hasWebcamRef.current = false;
      setHasWebcam(false);
      if (onPermissionChange) onPermissionChange(false);
      return false;
    }
  };

  useEffect(() => {
    startWebcam();
    return () => {
      if (webcamStreamRef.current) {
        webcamStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Initialize Screen Share - Specifically requesting Entire Screen
  const startScreenShare = async () => {
    try {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
      }

      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'monitor',
          cursor: 'always'
        },
        audio: false,
        selfBrowserSurface: 'exclude',
        preferCurrentTab: false
      });

      const track = displayStream.getVideoTracks()[0];
      const settings = track.getSettings();

      // Check if user selected a single tab or window instead of Entire Screen
      if (settings.displaySurface && settings.displaySurface !== 'monitor') {
        track.stop();
        alert(
          "⚠️ ENTIRE SCREEN REQUIRED:\n\nYou selected a single tab or window.\n\nTo allow ExaSecure to capture any other tab or window you switch to, you MUST select the 'Entire Screen' tab in the share prompt."
        );
        hasScreenRef.current = false;
        setHasScreen(false);
        screenStreamRef.current = null;
        if (onScreenShareChange) onScreenShareChange(false);
        return false;
      }

      screenStreamRef.current = displayStream;
      hasScreenRef.current = true;
      setHasScreen(true);

      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = displayStream;
        await screenVideoRef.current.play().catch(() => {});
      }

      if (onScreenShareChange) onScreenShareChange(true);

      // Listen for when student terminates sharing
      track.onended = () => {
        hasScreenRef.current = false;
        screenStreamRef.current = null;
        setHasScreen(false);
        if (onScreenShareChange) onScreenShareChange(false);
      };

      return true;
    } catch (err) {
      console.warn('[ProctorPip] Screen share prompt closed or denied:', err);
      hasScreenRef.current = false;
      setHasScreen(false);
      if (onScreenShareChange) onScreenShareChange(false);
      return false;
    }
  };

  // Expose methods to ExamPlayer
  useImperativeHandle(ref, () => ({
    startScreenShare,
    startWebcam,
    hasScreen: () => hasScreenRef.current,
    hasWebcam: () => hasWebcamRef.current,

    getEvidenceType: () => {
      if (hasScreenRef.current && hasWebcamRef.current) return 'SCREEN_AND_WEBCAM';
      if (hasScreenRef.current) return 'SCREEN_CAPTURE';
      if (hasWebcamRef.current) return 'WEBCAM';
      return 'SCREENSHOT';
    },

    captureSnapshot: async (violationReason = 'FOCUS_LOST') => {
      if (!canvasRef.current) return null;

      // Wait 300ms so the user's display has switched to and rendered the other tab/app
      await new Promise((resolve) => setTimeout(resolve, 300));

      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');

      const width = 1280;
      const height = 720;
      canvas.width = width;
      canvas.height = height;

      // 1. Fill base dark canvas
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, width, height);

      // 2. Capture Entire Screen (shows the other tab / window the student switched to!)
      let screenCaptured = false;
      const sVid = screenVideoRef.current;
      if (sVid && hasScreenRef.current && sVid.readyState >= 2 && sVid.videoWidth > 0) {
        try {
          ctx.drawImage(sVid, 0, 0, width, height);
          screenCaptured = true;
        } catch (e) {
          console.warn('Error drawing screen frame:', e);
        }
      }

      // 3. Inset Webcam video
      const wVid = webcamVideoRef.current;
      if (wVid && hasWebcamRef.current && wVid.readyState >= 2 && wVid.videoWidth > 0) {
        try {
          if (screenCaptured) {
            // Draw as PiP in bottom-right corner
            const pipWidth = 280;
            const pipHeight = 210;
            const pipX = width - pipWidth - 24;
            const pipY = height - pipHeight - 24;

            ctx.fillStyle = '#1e293b';
            ctx.fillRect(pipX - 4, pipY - 4, pipWidth + 8, pipHeight + 8);
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 3;
            ctx.strokeRect(pipX - 4, pipY - 4, pipWidth + 8, pipHeight + 8);

            ctx.save();
            ctx.translate(pipX + pipWidth, pipY);
            ctx.scale(-1, 1);
            ctx.drawImage(wVid, 0, 0, pipWidth, pipHeight);
            ctx.restore();

            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.fillRect(pipX, pipY + pipHeight - 24, pipWidth, 24);
            ctx.fillStyle = '#f8fafc';
            ctx.font = 'bold 12px sans-serif';
            ctx.fillText('CANDIDATE WEBCAM', pipX + 10, pipY + pipHeight - 8);
          } else {
            // Webcam only (keep aspect ratio centered on dark background)
            ctx.save();
            ctx.translate(width, 0);
            ctx.scale(-1, 1);
            ctx.drawImage(wVid, 0, 0, width, height);
            ctx.restore();
          }
        } catch (e) {
          console.warn('Error drawing webcam frame:', e);
        }
      } else if (!screenCaptured) {
        // Fallback simulation
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 36px sans-serif';
        ctx.fillText('PROCTOR VIOLATION SNAPSHOT', width / 2 - 300, height / 2 - 30);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '20px sans-serif';
        ctx.fillText('No active screen share or webcam stream available', width / 2 - 260, height / 2 + 20);
      }

      // 4. Draw Header Overlay Banner
      ctx.fillStyle = 'rgba(239, 68, 68, 0.92)';
      ctx.fillRect(0, 0, width, 52);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('EXASECURE PROCTOR VIOLATION: ' + violationReason.toUpperCase(), 24, 33);

      ctx.font = '14px monospace';
      const timeStr = new Date().toLocaleString();
      const timeWidth = ctx.measureText(timeStr).width;
      ctx.fillText(timeStr, width - timeWidth - 24, 33);

      return canvas.toDataURL('image/jpeg', 0.82);
    }
  }));

  return (
    <>
      <div className={`fixed bottom-4 right-4 z-40 transition-all duration-300 ${isMinimized ? 'w-20' : 'w-64 sm:w-72'}`}>
        <div className="bg-slate-900/95 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden backdrop-blur">
          {/* Top Header */}
          <div className="px-3 py-2 bg-slate-800/90 border-b border-slate-700/60 flex items-center justify-between text-xs">
            <div className="flex items-center space-x-1.5">
              <span className={`w-2 h-2 rounded-full ${hasWebcam ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span className="font-bold text-slate-200 uppercase tracking-wider text-[10px]">
                {hasWebcam ? 'Proctor Live' : 'Cam Offline'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsMinimized(!isMinimized)}
              className="text-slate-400 hover:text-white text-[10px] font-semibold"
            >
              {isMinimized ? 'Expand' : 'Min'}
            </button>
          </div>

          {/* Content */}
          {!isMinimized && (
            <div>
              {/* Webcam Live Box */}
              <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
                {hasWebcam ? (
                  <video
                    ref={webcamVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover transform scale-x-[-1]"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-3 text-center">
                    <CameraOff className="w-7 h-7 text-amber-400/80 mb-1" />
                    <span className="text-xs text-slate-400 font-medium">Camera Disabled</span>
                    <button
                      type="button"
                      onClick={startWebcam}
                      className="mt-1.5 text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center space-x-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Retry Camera</span>
                    </button>
                  </div>
                )}
                <div className="absolute bottom-1 right-2 bg-slate-950/80 px-1.5 py-0.5 rounded text-[9px] text-emerald-400 font-mono">
                  LIVE
                </div>
              </div>

              {/* Screen Share Status / Button */}
              <div className="p-2.5 bg-slate-800/60 border-t border-slate-700/60">
                {hasScreen ? (
                  <div className="flex items-center space-x-2 text-xs text-emerald-400 font-medium">
                    <Monitor className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span className="truncate">Entire Screen Monitored</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startScreenShare}
                    className="w-full py-1.5 px-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg flex items-center justify-center space-x-1.5 transition shadow"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Share Entire Screen</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/*
        IMPORTANT: Do NOT use display:none ('hidden') on screenVideoRef!
        Chromium stops decoding video frames when display:none is set, causing blank captures.
        Instead, keep it 2x2px at near-zero opacity so frames continuously decode in the background.
      */}
      <video
        ref={screenVideoRef}
        autoPlay
        playsInline
        muted
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '2px',
          height: '2px',
          opacity: 0.001,
          pointerEvents: 'none',
          zIndex: -1
        }}
      />
      <canvas ref={canvasRef} className="hidden" />
    </>
  );
});

export default ProctorPip;
