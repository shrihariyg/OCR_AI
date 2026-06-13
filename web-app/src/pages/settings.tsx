import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import { Save, RefreshCw, Key, ShieldCheck, Server, HelpCircle, ToggleLeft } from 'lucide-react';

export default function Settings() {
  const [backendUrl, setBackendUrl] = useState<string>('http://localhost:7860');
  const [token, setToken] = useState<string>('ocr-assistant-secret-token-12345');
  const [selectedProvider, setSelectedProvider] = useState<string>('');
  const [saved, setSaved] = useState<boolean>(false);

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
      
      setBackendUrl(storedUrl || defaultApiUrl);
      setToken(storedToken);
      setSelectedProvider(storedProvider);
    }
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('backend_api_url', backendUrl.replace(/\/$/, ''));
        window.localStorage.setItem('api_bearer_token', token);
        window.localStorage.setItem('selected_ai_provider', selectedProvider);
      }
    } catch (e) {
      alert('Local storage write failed. Your browser may be blocking third-party storage access inside iframes.');
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleResetDefaults = () => {
    if (!confirm('Reset settings to default?')) return;
    const defaultApiUrl = typeof window !== 'undefined'
      ? (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' ? 'http://localhost:7860' : window.location.origin)
      : 'http://localhost:7860';
    setBackendUrl(defaultApiUrl);
    setToken('ocr-assistant-secret-token-12345');
    setSelectedProvider('');
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('backend_api_url', defaultApiUrl);
        window.localStorage.setItem('api_bearer_token', 'ocr-assistant-secret-token-12345');
        window.localStorage.setItem('selected_ai_provider', '');
      }
    } catch (e) {
      // ignore block
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="min-h-screen bg-darkBg text-gray-100 flex flex-col">
      <Navbar />
      
      <main className="flex-1 w-full max-w-3xl mx-auto px-6 pb-12 flex flex-col gap-6">
        <div className="glass-panel p-6 rounded-2xl shadow-xl border-white/5 relative overflow-hidden">
          
          {/* Header */}
          <div className="pb-4 border-b border-white/5 mb-6 flex items-center justify-between">
            <div>
              <h2 className="font-bold text-lg text-white">System Settings</h2>
              <p className="text-xs text-gray-500">Configure backend connection details and LLM pipelines</p>
            </div>
            
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-xs text-gray-400 hover:text-white flex items-center gap-1 bg-white/5 px-2.5 py-1.5 rounded-lg border border-white/5 hover:bg-white/10 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset Defaults
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSave} className="flex flex-col gap-5">
            {/* Backend URL */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-indigo-300 uppercase tracking-widest font-mono flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5" />
                Backend API URL
              </label>
              <input
                type="url"
                required
                value={backendUrl}
                onChange={(e) => setBackendUrl(e.target.value)}
                placeholder="http://localhost:8000"
                className="bg-black/30 border border-white/10 rounded-xl p-3.5 text-sm font-mono text-gray-300 focus:outline-none focus:border-indigo-500/50"
              />
              <span className="text-[10px] text-gray-500">
                Specify the base URL of your FastAPI backend. Set to your Hugging Face Space URL if using remote hosting.
              </span>
            </div>

            {/* Bearer Security Token */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-indigo-300 uppercase tracking-widest font-mono flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5" />
                Authorization Bearer Token
              </label>
              <input
                type="password"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Bearer Secret Key"
                className="bg-black/30 border border-white/10 rounded-xl p-3.5 text-sm font-mono text-gray-300 focus:outline-none focus:border-indigo-500/50"
              />
              <span className="text-[10px] text-gray-500">
                Bearer security token to authenticate with your backend API endpoints. Must match backend Settings.
              </span>
            </div>

            {/* Provider Select */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-indigo-300 uppercase tracking-widest font-mono flex items-center gap-1.5">
                <ToggleLeft className="w-3.5 h-3.5" />
                Override AI Provider
              </label>
              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
                className="bg-[#0f111a] border border-white/10 rounded-xl p-3.5 text-sm text-gray-300 focus:outline-none focus:border-indigo-500/50"
              >
                <option value="">Use Backend Config Default</option>
                <option value="gemini">Google Gemini (Gemini 1.5 Flash)</option>
                <option value="openai">OpenAI GPT (GPT-4-Turbo)</option>
                <option value="claude">Anthropic Claude (Claude 3.5 Sonnet)</option>
                <option value="openrouter">OpenRouter AI (gpt-oss-120b:free)</option>
                <option value="ollama">Local Ollama (Llama/Qwen/Phi)</option>
              </select>
              <span className="text-[10px] text-gray-500">
                Forces a specific model provider. Select &quot;Use Backend Config Default&quot; to follow the server settings.
              </span>
            </div>

            {/* Actions */}
            <div className="pt-4 flex justify-end">
              <button
                type="submit"
                className="bg-gradient-to-r from-indigo-500 to-cyan-500 hover:brightness-115 text-white font-bold px-6 py-3 rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-500/15 transition-all text-sm"
              >
                {saved ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Settings Saved!
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Configuration
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Informative tutorial FAQ panel */}
        <section className="glass-panel p-6 rounded-2xl shadow-xl border-white/5 flex flex-col gap-4">
          <h3 className="font-bold text-sm text-indigo-300 flex items-center gap-2">
            <HelpCircle className="w-4.5 h-4.5 text-indigo-400" />
            Hosting and Setup Guideline
          </h3>
          
          <div className="text-xs text-gray-400 space-y-3 font-sans leading-relaxed">
            <div>
              <h4 className="font-bold text-gray-300 mb-1">Q: How do I deploy to Hugging Face Spaces?</h4>
              <p>
                Create a Hugging Face Space using the <b>Docker</b> template. Push the contents of the <code>backend/</code> folder 
                and select port <b>7860</b> (our Dockerfile handles this automatically). Retrieve the Space app URL and paste it as the Backend API URL above.
              </p>
            </div>
            
            <div>
              <h4 className="font-bold text-gray-300 mb-1">Q: How do I set up Local Ollama models?</h4>
              <p>
                Download and start Ollama on your system. Run <code>ollama pull qwen2.5:3b</code> or your preferred model. 
                Configure the backend <code>.env</code> file with <code>OLLAMA_BASE_URL=http://localhost:11434</code>.
              </p>
            </div>

            <div>
              <h4 className="font-bold text-gray-300 mb-1">Q: Are requests to Hugging Face secure?</h4>
              <p>
                Yes. Since all communication goes through HTTPS and utilizes the security Authorization Bearer Token, 
                your Space endpoint remains private and secure from general public scraping.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
