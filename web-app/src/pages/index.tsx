import React, { useState, useEffect, useRef } from 'react';
import Navbar from '../components/Navbar';
import { Upload, Image as ImageIcon, Send, Sparkles, Brain, Check, Play, Clock, ShieldAlert, Camera, X, RefreshCw } from 'lucide-react';

// Word-set overlap Jaccard similarity checker
const getSimilarity = (str1: string, str2: string): number => {
  const words1 = new Set(str1.toLowerCase().match(/\w+/g) || []);
  const words2 = new Set(str2.toLowerCase().match(/\w+/g) || []);
  if (words1.size === 0 || words2.size === 0) return 0;
  
  let intersection = 0;
  words1.forEach(word => {
    if (words2.has(word)) intersection++;
  });
  
  // Calculate union mathematically: |A union B| = |A| + |B| - |A intersection B|
  const unionSize = words1.size + words2.size - intersection;
  return intersection / unionSize;
};

export default function Home() {
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState<string>('');
  const [loadingOcr, setLoadingOcr] = useState<boolean>(false);
  const [loadingAnswer, setLoadingAnswer] = useState<boolean>(false);
  const [answer, setAnswer] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [provider, setProvider] = useState<string>('');
  const [latency, setLatency] = useState<number>(0);
  const [isCached, setIsCached] = useState<boolean>(false);
  const [answerLength, setAnswerLength] = useState<'short' | 'long'>('long');
  
  // Camera scan states
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Live Auto-Solve states
  const [isLiveMode, setIsLiveMode] = useState<boolean>(false);
  const [liveStatus, setLiveStatus] = useState<string>('Initializing Live Scan...');
  const [liveOverlayMinimized, setLiveOverlayMinimized] = useState<boolean>(false);

  // Refs for tracking stability state in background interval
  const lastOcrTextRef = useRef<string>('');
  const stableCountRef = useRef<number>(0);
  const lastSolvedTextRef = useRef<string>('');
  const liveIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Custom API configuration from localStorage
  const [apiUrl, setApiUrl] = useState<string>('http://localhost:7860');
  const [token, setToken] = useState<string>('ocr-assistant-secret-token-12345');
  const [selectedProvider, setSelectedProvider] = useState<string>('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const defaultApiUrl = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:7860'
        : window.location.origin;
      
      let storedUrl = '';
      let storedToken = 'ocr-assistant-secret-token-12345';
      let storedProvider = '';
      
      try {
        if (window.localStorage) {
          storedUrl = window.localStorage.getItem('backend_api_url') || '';
          storedToken = window.localStorage.getItem('api_bearer_token') || 'ocr-assistant-secret-token-12345';
          storedProvider = window.localStorage.getItem('selected_ai_provider') || '';
        }
      } catch (e) {
        // localStorage is blocked (e.g. cross-origin iframe on mobile)
      }
      
      setApiUrl(storedUrl || defaultApiUrl);
      setToken(storedToken);
      setSelectedProvider(storedProvider);
    }
    // Cleanup stream and interval on unmount
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
      if (liveIntervalRef.current) {
        clearInterval(liveIntervalRef.current);
      }
    };
  }, [cameraStream]);

  // Global keydown listener for Escape key to cancel
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isCameraActive) {
          stopCamera();
        } else if (previewUrl) {
          handleClearImage();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCameraActive, previewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImage(file);
      setPreviewUrl(URL.createObjectURL(file));
      setOcrText('');
      setAnswer('');
      triggerOcr(file);
    }
  };

  const handleClearImage = () => {
    setImage(null);
    setPreviewUrl(null);
    setOcrText('');
    setAnswer('');
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      setCameraStream(stream);
      setIsCameraActive(true);
      setIsLiveMode(false);
      // Wait for React to render video element
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);
    } catch (err) {
      alert("Could not access your webcam. Please make sure camera permissions are allowed.");
    }
  };

  const startLiveMode = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      setCameraStream(stream);
      setIsCameraActive(true);
      setIsLiveMode(true);
      setLiveStatus('Scanning... Keep camera stable');
      
      // Reset stabilization metrics
      lastOcrTextRef.current = '';
      stableCountRef.current = 0;
      lastSolvedTextRef.current = '';
      
      // Wait for React to render video element
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);

      // Setup polling interval for capturing video frames
      if (liveIntervalRef.current) clearInterval(liveIntervalRef.current);
      liveIntervalRef.current = setInterval(() => {
        captureLiveFrame();
      }, 1800);
      
    } catch (err) {
      alert("Could not access your webcam. Please make sure camera permissions are allowed.");
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
    setIsLiveMode(false);
    if (liveIntervalRef.current) {
      clearInterval(liveIntervalRef.current);
      liveIntervalRef.current = null;
    }
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) {
            const file = new File([blob], "webcam_capture.jpg", { type: "image/jpeg" });
            setImage(file);
            setPreviewUrl(URL.createObjectURL(file));
            setOcrText('');
            setAnswer('');
            stopCamera();
            triggerOcr(file);
          }
        }, "image/jpeg", 0.95);
      }
    }
  };

  const captureLiveFrame = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) {
            const file = new File([blob], "live_capture.jpg", { type: "image/jpeg" });
            runLiveOcr(file);
          }
        }, "image/jpeg", 0.90);
      }
    }
  };

  const runLiveOcr = async (file: File) => {
    setLoadingOcr(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('lang', 'eng');

    try {
      const res = await fetch(`${apiUrl}/ocr`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (!res.ok) throw new Error('Live OCR failed');
      const data = await res.json();
      const text = data.text || '';
      
      if (!text.trim()) {
        setLiveStatus('Scanning... No text detected');
        return;
      }

      // Live update of extracted text
      setOcrText(text);
      
      // Calculate text stability
      const simWithLast = getSimilarity(text, lastOcrTextRef.current);
      
      if (simWithLast >= 0.85) {
        stableCountRef.current += 1;
        setLiveStatus(`Stable text detected (${stableCountRef.current}/2)`);
        
        if (stableCountRef.current === 2) {
          const simWithLastSolved = getSimilarity(text, lastSolvedTextRef.current);
          if (simWithLastSolved < 0.70) {
            setLiveStatus('Stable! Solving question...');
            lastSolvedTextRef.current = text;
            requestAnswer(text);
          } else {
            setLiveStatus('Question already solved.');
          }
        }
      } else {
        stableCountRef.current = 0;
        lastOcrTextRef.current = text;
        setLiveStatus('Focusing... Hold stable over question');
      }
    } catch (err) {
      // Avoid alerts on interval network failures
    } finally {
      setLoadingOcr(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setImage(file);
      setPreviewUrl(URL.createObjectURL(file));
      setOcrText('');
      setAnswer('');
      triggerOcr(file);
    }
  };

  const triggerOcr = async (file: File) => {
    setLoadingOcr(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('lang', 'eng');

    try {
      const res = await fetch(`${apiUrl}/ocr`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (!res.ok) {
        throw new Error('OCR API failed');
      }

      const data = await res.json();
      setOcrText(data.text);
      if (data.text) {
        // Automatically request answer after OCR succeeds
        requestAnswer(data.text);
      }
    } catch (err) {
      alert('OCR failed. Check backend configuration or API token in Settings.');
    } finally {
      setLoadingOcr(false);
    }
  };

  const requestAnswer = async (textToSolve: string) => {
    if (!textToSolve.trim()) return;
    setLoadingAnswer(true);
    setAnswer('');
    
    if (isLiveMode) {
      setLiveOverlayMinimized(false);
    }
    
    try {
      const payload: any = {
        question: textToSolve,
        answer_length: answerLength
      };
      if (selectedProvider) {
        payload.provider = selectedProvider;
      }

      const res = await fetch(`${apiUrl}/answer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error('Answer API failed');
      }

      const data = await res.json();
      setAnswer(data.answer);
      setCategory(data.category);
      setProvider(data.provider);
      setLatency(data.latency_ms);
      setIsCached(data.cached);
    } catch (err) {
      setAnswer('Could not resolve question. Make sure backend is running and correct tokens are set.');
    } finally {
      setLoadingAnswer(false);
    }
  };

  return (
    <div className="min-h-screen bg-darkBg text-gray-100 flex flex-col">
      <Navbar />
      
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 pb-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left pane: Image capture and scan */}
        <section className="lg:col-span-5 flex flex-col gap-6">
          <div className="glass-panel p-6 rounded-2xl flex flex-col gap-4 shadow-xl border-white/5 relative overflow-hidden">
            <h2 className="font-bold text-lg text-indigo-300 flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-indigo-400" />
              Capture Screen / Upload Image
            </h2>
            
            <div 
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className={`border-2 border-dashed border-white/10 rounded-xl aspect-[4/3] flex flex-col items-center justify-center transition-all relative overflow-hidden bg-black/20 ${isCameraActive ? 'cursor-default' : 'hover:border-indigo-500/40 cursor-pointer'}`}
              onClick={() => {
                if (!isCameraActive) {
                  document.getElementById('file-upload')?.click();
                }
              }}
            >
              {isCameraActive ? (
                <div className="w-full h-full relative flex flex-col items-center justify-center bg-black">
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    className="w-full h-full object-cover"
                  />
                  
                  {isLiveMode ? (
                    <>
                      {/* Scanning Line overlay */}
                      <div className="absolute inset-0 pointer-events-none overflow-hidden">
                        <div className="w-full h-0.5 bg-emerald-500/60 shadow-[0_0_8px_rgba(16,185,129,0.8)] absolute top-0 animate-scannerLine" />
                      </div>
                      
                      {/* Top status banner */}
                      <div className="absolute top-4 left-4 right-4 bg-black/70 border border-emerald-500/30 rounded-xl px-4 py-2 flex items-center justify-between text-xs font-mono backdrop-blur-sm shadow-lg">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                          <span className="text-emerald-400 font-bold tracking-wider">LIVE AUTO-SOLVE</span>
                        </div>
                        <span className="text-gray-300 truncate max-w-[200px]" title={liveStatus}>
                          {liveStatus}
                        </span>
                      </div>
                      
                      {/* Live Answer Overlay */}
                      {(answer || loadingAnswer) && (
                        <div className={`absolute bottom-16 left-4 right-4 ${liveOverlayMinimized ? 'h-9' : 'max-h-[55%]'} bg-black/85 border border-white/10 rounded-xl p-3 backdrop-blur-md shadow-2xl flex flex-col gap-2 transition-all duration-300 overflow-hidden`}>
                          <div className="flex items-center justify-between border-b border-white/5 pb-1.5 text-[10px] font-mono text-indigo-400 shrink-0">
                            <div className="flex items-center gap-1.5">
                              <Sparkles className="w-3 h-3 animate-pulse text-indigo-400" />
                              <span>LIVE SOLUTION ({answerLength.toUpperCase()})</span>
                            </div>
                            <div className="flex items-center gap-3">
                              {latency > 0 && !liveOverlayMinimized && <span>{latency}ms</span>}
                              {isCached && !liveOverlayMinimized && <span className="text-emerald-400">Cached</span>}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLiveOverlayMinimized(!liveOverlayMinimized);
                                }}
                                className="text-indigo-400 hover:text-indigo-300 font-bold cursor-pointer font-sans text-[10px] bg-white/5 px-2 py-0.5 rounded border border-white/5 hover:bg-white/10"
                              >
                                {liveOverlayMinimized ? 'Expand' : 'Collapse'}
                              </button>
                            </div>
                          </div>
                          
                          {!liveOverlayMinimized && (
                            <div className="flex-1 overflow-y-auto mt-1 pr-1 text-left">
                              {loadingAnswer ? (
                                <div className="flex items-center gap-2 py-4 justify-center">
                                  <div className="w-4 h-4 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
                                  <span className="text-[11px] text-gray-400 font-mono">Solving...</span>
                                </div>
                              ) : (
                                <div className="text-xs text-gray-200 leading-relaxed font-sans whitespace-pre-wrap select-all">
                                  {answer}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Bottom control button */}
                      <div className="absolute bottom-4 left-0 w-full flex items-center justify-center px-6">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            stopCamera();
                          }}
                          className="bg-rose-600 hover:bg-rose-500 text-white font-bold px-5 py-2.5 rounded-xl flex items-center gap-1.5 shadow-lg shadow-rose-600/30 text-xs transition-all hover:scale-105"
                        >
                          <X className="w-4 h-4" />
                          Stop Live Scan
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="absolute bottom-4 left-0 w-full flex items-center justify-center gap-4 px-6">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          capturePhoto();
                        }}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-md shadow-indigo-600/30 text-xs animate-pulse"
                      >
                        <Camera className="w-4 h-4" />
                        Capture Photo
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          stopCamera();
                        }}
                        className="bg-rose-600 hover:bg-rose-500 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-md shadow-rose-600/30 text-xs"
                      >
                        <X className="w-4 h-4" />
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ) : previewUrl ? (
                <div className="group relative w-full h-full flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="Screenshot Preview" className="w-full h-full object-contain" />
                  
                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center gap-2 text-white">
                    <Upload className="w-8 h-8 text-indigo-400 animate-bounce" />
                    <span className="text-xs font-semibold">Click to upload a new image</span>
                  </div>

                  {loadingOcr && <div className="scanner-line" />}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 text-gray-400 p-8 text-center w-full">
                  <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center border border-white/5 mb-2 mx-auto">
                    <Upload className="w-6 h-6 text-indigo-400" />
                  </div>
                  <p className="font-semibold text-sm">Drag and drop screenshots here</p>
                  <p className="text-xs text-gray-500">or click to browse local files (Supports JPEG, PNG)</p>
                  
                  <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        startCamera();
                      }}
                      className="bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 rounded-xl px-4 py-2 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md"
                    >
                      <Camera className="w-4 h-4" />
                      Use Camera Scan
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        startLiveMode();
                      }}
                      className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-xl px-4 py-2 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      Live Auto-Solve
                    </button>
                  </div>
                </div>
              )}
              
              <input 
                id="file-upload" 
                type="file" 
                accept="image/*" 
                className="hidden" 
                onChange={handleFileChange} 
              />
            </div>
            
            {image && !isCameraActive && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-white/5 border border-white/5 p-3 rounded-xl gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <ImageIcon className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span className="text-xs text-gray-400 truncate font-mono" title={image.name}>
                    {image.name}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      startCamera();
                    }}
                    className="bg-white/5 hover:bg-white/10 text-xs font-bold text-indigo-400 px-3 py-1.5 rounded-lg border border-white/10 transition-all flex items-center gap-1.5"
                    title="Take a new photo with camera"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Camera
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      startLiveMode();
                    }}
                    className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-xs font-bold px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5"
                    title="Start continuous live auto-solving"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    Live Auto-Solve
                  </button>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      document.getElementById('file-upload')?.click();
                    }}
                    className="bg-white/5 hover:bg-white/10 text-xs font-bold text-gray-300 px-3.5 py-1.5 rounded-lg border border-white/10 transition-all flex items-center gap-1.5"
                    title="Select a different image file"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Select New
                  </button>
                  <button 
                    onClick={() => triggerOcr(image)}
                    disabled={loadingOcr || loadingAnswer}
                    className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 transition-all text-xs font-bold text-white px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow-md shadow-indigo-600/20"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Scan Again
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* OCR text display block */}
          <div className="glass-panel p-6 rounded-2xl flex flex-col gap-3 shadow-xl border-white/5 flex-1">
            <h3 className="font-bold text-sm text-cyan-400 flex items-center gap-2">
              <Brain className="w-4 h-4" />
              Extracted OCR Content
            </h3>
            <textarea
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              placeholder="Captured question content will populate here automatically. You can edit the text before submitting."
              className="w-full flex-1 min-h-[150px] bg-black/30 border border-white/10 rounded-xl p-4 text-sm font-mono text-gray-300 focus:outline-none focus:border-indigo-500/50 resize-none"
            />
            
            {/* Toggle switch for Answer Length */}
            <div className="flex items-center justify-between bg-white/5 border border-white/5 px-4 py-2 rounded-xl text-xs font-mono text-gray-400">
              <span className="font-semibold text-gray-300">Answer Length:</span>
              <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-lg border border-white/5">
                <button
                  type="button"
                  onClick={() => setAnswerLength('short')}
                  className={`px-3 py-1 rounded-md font-bold transition-all ${answerLength === 'short' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-300'}`}
                >
                  Short
                </button>
                <button
                  type="button"
                  onClick={() => setAnswerLength('long')}
                  className={`px-3 py-1 rounded-md font-bold transition-all ${answerLength === 'long' ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:text-gray-300'}`}
                >
                  Long
                </button>
              </div>
            </div>

            <button
              onClick={() => requestAnswer(ocrText)}
              disabled={loadingAnswer || !ocrText.trim()}
              className="w-full bg-gradient-to-r from-indigo-500 to-cyan-500 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 shadow-lg hover:brightness-110 disabled:opacity-40 transition-all text-sm"
            >
              <Send className="w-4 h-4" />
              Query AI Assistant
            </button>
          </div>
        </section>

        {/* Right pane: Assistant Answer results */}
        <section className="lg:col-span-7 flex flex-col">
          <div className="glass-panel p-6 rounded-2xl flex flex-col gap-6 shadow-xl border-white/5 h-full relative overflow-hidden min-h-[500px]">
            
            {/* Header banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-white/5 gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                </div>
                <div>
                  <h2 className="font-bold text-lg text-white">AI Solution Sheet</h2>
                  <p className="text-xs text-gray-500">Real-time category-optimized response</p>
                </div>
              </div>
              
              {/* Analytics Pill Info */}
              <div className="flex flex-wrap gap-2">
                {category && (
                  <span className="bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 px-2.5 py-1 rounded-md text-xs font-mono font-bold">
                    {category}
                  </span>
                )}
                {latency > 0 && (
                  <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {latency} ms
                  </span>
                )}
                {isCached && (
                  <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-md text-xs font-mono font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Cached Hit
                  </span>
                )}
              </div>
            </div>

            {/* Answer Display */}
            <div className="flex-1 overflow-y-auto pr-2">
              {loadingAnswer ? (
                <div className="h-full flex flex-col items-center justify-center gap-4 py-20 text-center">
                  <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
                  <div>
                    <p className="font-bold text-sm text-white">Consulting AI Knowledge Bases...</p>
                    <p className="text-xs text-gray-500 mt-1">Executing question-specific system workflows</p>
                  </div>
                </div>
              ) : answer ? (
                <div className="prose prose-invert max-w-none text-gray-200 text-sm leading-relaxed whitespace-pre-wrap font-sans">
                  {answer}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center text-gray-500 p-8 border border-dashed border-white/5 rounded-xl bg-black/10">
                  <ShieldAlert className="w-10 h-10 text-indigo-500/30 mb-3" />
                  <p className="font-bold text-sm text-gray-400">Waiting for user input</p>
                  <p className="text-xs text-gray-600 mt-1.5 max-w-[280px]">
                    Upload a screenshot or type a question to get a category-optimized answer instantly.
                  </p>
                </div>
              )}
            </div>

            {/* Response Footer details */}
            {provider && !loadingAnswer && (
              <div className="border-t border-white/5 pt-4 mt-4 flex items-center justify-between text-xs text-gray-500 font-mono">
                <span>Model Engine:</span>
                <span className="text-indigo-400 font-semibold">{provider}</span>
              </div>
            )}

          </div>
        </section>

      </main>

      {/* Inline styles for scanning animations */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes scannerLine {
          0% { top: 0%; }
          50% { top: 100%; }
          100% { top: 0%; }
        }
        .animate-scannerLine {
          animation: scannerLine 3.5s infinite linear;
        }
      `}} />
    </div>
  );
}
