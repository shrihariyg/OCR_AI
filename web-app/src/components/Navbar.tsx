import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Cpu, History, Settings, CheckCircle, AlertTriangle } from 'lucide-react';

export default function Navbar() {
  const router = useRouter();
  const [backendStatus, setBackendStatus] = useState<'connected' | 'disconnected' | 'checking'>('checking');
  
  useEffect(() => {
    const checkHealth = async () => {
      let token = 'ocr-assistant-secret-token-12345';
      let backendUrl = '';
      
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          token = window.localStorage.getItem('api_bearer_token') || 'ocr-assistant-secret-token-12345';
          backendUrl = window.localStorage.getItem('backend_api_url') || '';
        }
      } catch (e) {
        // localStorage is blocked (e.g. cross-origin iframe on mobile)
      }
      
      if (!backendUrl) {
        const defaultApiUrl = typeof window !== 'undefined'
          ? (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' ? 'http://localhost:7860' : window.location.origin)
          : 'http://localhost:7860';
        backendUrl = defaultApiUrl;
      }
      
      try {
        const response = await fetch(`${backendUrl}/health`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (response.ok) {
          setBackendStatus('connected');
        } else {
          setBackendStatus('disconnected');
        }
      } catch (error) {
        setBackendStatus('disconnected');
      }
    };
    
    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  const isActive = (path: string) => router.pathname === path;

  return (
    <nav className="sticky top-0 z-50 w-full glass-panel border-b border-white/5 px-6 py-4 flex items-center justify-between mb-8">
      {/* Brand logo */}
      <div className="flex items-center gap-2">
        <div className="w-9 h-9 bg-gradient-to-tr from-indigo-500 to-cyan-500 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
          <Cpu className="w-5 h-5 text-white animate-pulse" />
        </div>
        <div>
          <span className="font-extrabold text-lg bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-cyan-400 glow-text">
            OCR AI ASSISTANT
          </span>
          <span className="text-[10px] text-indigo-300 font-semibold block tracking-widest uppercase ml-0.5">
            Real-Time Intelligence
          </span>
        </div>
      </div>

      {/* Nav links */}
      <div className="flex items-center gap-6">
        <Link href="/" className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
          isActive('/') 
            ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30' 
            : 'text-gray-400 hover:text-white border border-transparent'
        }`}>
          <Cpu className="w-4 h-4" />
          Scanner
        </Link>
        <Link href="/history" className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
          isActive('/history') 
            ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30' 
            : 'text-gray-400 hover:text-white border border-transparent'
        }`}>
          <History className="w-4 h-4" />
          History
        </Link>
        <Link href="/settings" className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
          isActive('/settings') 
            ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30' 
            : 'text-gray-400 hover:text-white border border-transparent'
        }`}>
          <Settings className="w-4 h-4" />
          Settings
        </Link>
      </div>

      {/* Backend connection status badge */}
      <div className="flex items-center gap-2">
        {backendStatus === 'connected' && (
          <div className="flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded-full text-xs font-semibold">
            <CheckCircle className="w-3.5 h-3.5" />
            Backend Active
          </div>
        )}
        {backendStatus === 'disconnected' && (
          <div className="flex items-center gap-1.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2.5 py-1 rounded-full text-xs font-semibold animate-pulse">
            <AlertTriangle className="w-3.5 h-3.5" />
            Disconnected
          </div>
        )}
        {backendStatus === 'checking' && (
          <div className="flex items-center gap-1.5 bg-gray-500/10 text-gray-400 border border-gray-500/20 px-2.5 py-1 rounded-full text-xs font-semibold">
            <div className="w-2 h-2 rounded-full bg-gray-400 animate-ping" />
            Checking Api
          </div>
        )}
      </div>
    </nav>
  );
}
