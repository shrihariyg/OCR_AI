import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import { Search, Trash2, Calendar, Database, Sparkles, ChevronDown, ChevronUp, BarChart3, Clock, Flame } from 'lucide-react';

interface HistoryItem {
  id: number;
  question: string;
  answer: string;
  category: string;
  provider: string;
  created_at: string;
}

export default function History() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  
  // Custom API configuration from localStorage
  const [apiUrl, setApiUrl] = useState<string>('http://localhost:8000');
  const [token, setToken] = useState<string>('ocr-assistant-secret-token-12345');

  const fetchHistory = async (url: string, apiToken: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${url}/history`, {
        headers: {
          'Authorization': `Bearer ${apiToken}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('Failed to fetch history', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const defaultApiUrl = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:7860'
        : window.location.origin;
      
      let storedUrl = '';
      let storedToken = 'ocr-assistant-secret-token-12345';
      
      try {
        if (window.localStorage) {
          storedUrl = window.localStorage.getItem('backend_api_url') || '';
          storedToken = window.localStorage.getItem('api_bearer_token') || 'ocr-assistant-secret-token-12345';
        }
      } catch (e) {
        // localStorage is blocked (e.g. cross-origin iframe on mobile)
      }
      
      const finalUrl = storedUrl || defaultApiUrl;
      setApiUrl(finalUrl);
      setToken(storedToken);
      fetchHistory(finalUrl, storedToken);
    }
  }, []);

  const handleClearHistory = async () => {
    if (!confirm('Are you sure you want to permanently clear all history?')) return;
    try {
      const res = await fetch(`${apiUrl}/history`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        setHistory([]);
      } else {
        alert('Failed to clear history.');
      }
    } catch (err) {
      alert('Error connecting to backend.');
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedId(expandedId === id ? null : id);
  };

  // Filters
  const filteredHistory = history.filter(item => 
    item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.answer.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Computations for premium analytics cards
  const totalScans = history.length;
  const cacheHits = history.filter(item => item.provider.toLowerCase().includes('cached')).length;
  const hitRatio = totalScans > 0 ? Math.round((cacheHits / totalScans) * 100) : 0;
  
  return (
    <div className="min-h-screen bg-darkBg text-gray-100 flex flex-col">
      <Navbar />
      
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 pb-12 flex flex-col gap-6">
        
        {/* Analytics row */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-panel p-5 rounded-2xl flex items-center gap-4 border-white/5 shadow-lg relative overflow-hidden">
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 text-indigo-400">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold tracking-wider uppercase">Scanned Questions</p>
              <h3 className="text-2xl font-black text-white mt-0.5">{totalScans}</h3>
            </div>
          </div>
          
          <div className="glass-panel p-5 rounded-2xl flex items-center gap-4 border-white/5 shadow-lg relative overflow-hidden">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 text-emerald-400">
              <Flame className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold tracking-wider uppercase">Cache Hit Rate</p>
              <h3 className="text-2xl font-black text-white mt-0.5">{hitRatio}%</h3>
            </div>
          </div>

          <div className="glass-panel p-5 rounded-2xl flex items-center gap-4 border-white/5 shadow-lg relative overflow-hidden">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 flex items-center justify-center border border-cyan-500/20 text-cyan-400">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-gray-500 font-semibold tracking-wider uppercase">Local DB Latency</p>
              <h3 className="text-2xl font-black text-white mt-0.5">&lt; 15 ms</h3>
            </div>
          </div>
        </section>

        {/* History Search & List Card */}
        <section className="glass-panel rounded-2xl shadow-xl border-white/5 flex flex-col overflow-hidden">
          
          {/* Header toolbar */}
          <div className="p-6 border-b border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h2 className="font-bold text-lg text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-400" />
              Intelligence Log History
            </h2>
            
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search questions or categories..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-black/30 border border-white/10 text-xs text-gray-300 pl-10 pr-4 py-2 rounded-lg focus:outline-none focus:border-indigo-500/50 w-full sm:w-64"
                />
              </div>
              
              <button
                onClick={handleClearHistory}
                disabled={totalScans === 0}
                className="bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 disabled:opacity-40 transition-all text-xs font-bold text-rose-400 px-3.5 py-2 rounded-lg flex items-center gap-1.5 shadow-md"
              >
                <Trash2 className="w-4 h-4" />
                Clear Cache
              </button>
            </div>
          </div>

          {/* List display */}
          <div className="p-6">
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16">
                <div className="w-8 h-8 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
                <p className="text-sm text-gray-500">Retrieving logs from backend cache...</p>
              </div>
            ) : filteredHistory.length === 0 ? (
              <div className="text-center py-20 text-gray-500">
                <Database className="w-10 h-10 text-indigo-500/20 mx-auto mb-3" />
                <p className="font-bold text-sm text-gray-400">No logs found</p>
                <p className="text-xs text-gray-600 mt-1">Scan screens or papers using the Assistant app/dashboard.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {filteredHistory.map((item) => {
                  const isExpanded = expandedId === item.id;
                  const isCachedItem = item.provider.toLowerCase().includes('cached');
                  
                  return (
                    <div 
                      key={item.id} 
                      className={`border rounded-xl transition-all ${
                        isExpanded 
                          ? 'border-indigo-500/30 bg-indigo-500/[0.02]' 
                          : 'border-white/5 hover:border-white/10 hover:bg-white/[0.01]'
                      }`}
                    >
                      {/* Row Clickable Header */}
                      <div 
                        onClick={() => toggleExpand(item.id)}
                        className="p-4 flex items-center justify-between gap-4 cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="bg-cyan-500/10 text-cyan-400 border border-cyan-500/10 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider">
                            {item.category}
                          </span>
                          <p className="text-sm font-semibold text-gray-300 truncate max-w-[200px] sm:max-w-md md:max-w-xl">
                            {item.question}
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-4 flex-shrink-0">
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                            isCachedItem 
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' 
                              : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/10'
                          }`}>
                            {isCachedItem ? 'Cached Hit' : 'API Generated'}
                          </span>
                          
                          <div className="flex items-center gap-1.5 text-xs text-gray-500 font-mono hidden sm:flex">
                            <Calendar className="w-3.5 h-3.5" />
                            {new Date(item.created_at).toLocaleDateString()}
                          </div>
                          
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-gray-400" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-gray-400" />
                          )}
                        </div>
                      </div>

                      {/* Collapsible Panel content */}
                      {isExpanded && (
                        <div className="px-4 pb-5 border-t border-white/5 pt-4 flex flex-col gap-4 bg-black/10 rounded-b-xl">
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest font-mono">Parsed Question</span>
                            <p className="text-xs text-gray-300 font-mono bg-black/40 p-3 rounded-lg border border-white/5 select-all">
                              {item.question}
                            </p>
                          </div>
                          
                          <div className="flex flex-col gap-1.5">
                            <span className="text-[10px] text-indigo-300 font-bold uppercase tracking-widest font-mono flex items-center gap-1">
                              <Sparkles className="w-3 h-3" />
                              AI Generated Answer
                            </span>
                            <div className="text-sm text-gray-200 bg-black/25 border border-white/5 p-4 rounded-lg leading-relaxed whitespace-pre-wrap">
                              {item.answer}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between text-[11px] text-gray-500 font-mono border-t border-white/5 pt-3">
                            <div>
                              Engine: <span className="text-indigo-400">{item.provider}</span>
                            </div>
                            <div>
                              Record ID: <span className="text-cyan-400">#{item.id}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

      </main>
    </div>
  );
}
