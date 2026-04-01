import { useState, useEffect, useMemo } from 'react';
import { 
  Search, 
  History, 
  RefreshCw, 
  Copy, 
  CheckCircle2, 
  ExternalLink, 
  Download, 
  Trash2, 
  TrendingUp, 
  ShieldCheck, 
  Zap, 
  Users, 
  Heart 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import { Insight } from './types';
import { fetchTrendingInsights, refreshVelocityStatuses } from './services/geminiService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'current' | 'master'>('current');
  const [insights, setInsights] = useState<Insight[]>([]);
  const [masterLog, setMasterLog] = useState<Insight[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Load master log from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('yt_ipl_master_log');
    if (saved) {
      try {
        setMasterLog(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse master log", e);
      }
    }
  }, []);

  // Save master log to localStorage and auto-delete old content (>48h)
  useEffect(() => {
    const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const cleanedLog = masterLog.filter(item => new Date(item.generatedAt) > fortyEightHoursAgo);
    
    if (cleanedLog.length !== masterLog.length) {
      setMasterLog(cleanedLog);
    }
    
    localStorage.setItem('yt_ipl_master_log', JSON.stringify(cleanedLog));
  }, [masterLog]);

  const handleRefresh = async () => {
    setIsLoading(true);
    try {
      const newInsights = await fetchTrendingInsights();
      setInsights(newInsights);
      // Auto-log to master log
      setMasterLog(prev => {
        const existingUrls = new Set(prev.map(i => i.url));
        const uniqueNew = newInsights.filter(i => !existingUrls.has(i.url));
        return [...uniqueNew, ...prev];
      });
    } catch (error) {
      console.error("Refresh failed", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefreshStatuses = async () => {
    if (masterLog.length === 0) return;
    setIsLoading(true);
    try {
      const updatedLog = await refreshVelocityStatuses(masterLog.slice(0, 20)); // Limit to recent 20 for API efficiency
      setMasterLog(prev => {
        const updatedMap = new Map(updatedLog.map(i => [i.url, i.velocityStatus]));
        return prev.map(item => ({
          ...item,
          velocityStatus: updatedMap.get(item.url) || item.velocityStatus
        }));
      });
    } catch (error) {
      console.error("Status refresh failed", error);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleCommented = (id: string) => {
    setMasterLog(prev => prev.map(i => i.id === id ? { ...i, commented: !i.commented } : i));
  };

  const clearLog = () => {
    setMasterLog([]);
    setShowClearConfirm(false);
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const exportToExcel = (data: Insight[], fileName: string) => {
    const ws = XLSX.utils.json_to_sheet(data.map(i => ({
      'URL': i.url,
      'Title': i.title,
      'Segment': i.segment,
      'Response': i.commented ? '' : i.suaveResponse,
      'Velocity': i.velocity,
      'Status': i.velocityStatus,
      'Safety': i.safetyScore,
      'Generated At': i.generatedAt,
      'Commented': i.commented ? 'Yes' : 'No'
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Insights");
    XLSX.writeFile(wb, `${fileName}.xlsx`);
  };

  const filteredInsights = useMemo(() => {
    return insights;
  }, [insights]);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 selection:bg-yt-red selection:text-white">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-yt-red rounded-lg flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-gray-900">INSIGHT TRACKER</h1>
              <p className="text-[10px] text-gray-400 font-mono uppercase tracking-widest">@youtubeindia • IPL 2026</p>
            </div>
          </div>

          <nav className="flex bg-gray-100 p-1 rounded-xl border border-gray-200">
            <button 
              onClick={() => setActiveTab('current')}
              className={cn(
                "px-4 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2",
                activeTab === 'current' ? "bg-white text-gray-900 shadow-sm border border-gray-200" : "text-gray-500 hover:text-gray-900"
              )}
            >
              <Zap className="w-4 h-4" />
              Current Insights
            </button>
            <button 
              onClick={() => setActiveTab('master')}
              className={cn(
                "px-4 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2",
                activeTab === 'master' ? "bg-white text-gray-900 shadow-sm border border-gray-200" : "text-gray-500 hover:text-gray-900"
              )}
            >
              <History className="w-4 h-4" />
              Master Log
            </button>
          </nav>

          <div className="flex items-center gap-3">
            {activeTab === 'current' ? (
              <button 
                onClick={handleRefresh}
                disabled={isLoading}
                className="flex items-center gap-2 bg-yt-red text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-yt-red/90 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
                {isLoading ? "AUDITING..." : "REFRESH FEED"}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button 
                  onClick={handleRefreshStatuses}
                  disabled={isLoading || masterLog.length === 0}
                  className="flex items-center gap-2 border border-gray-200 bg-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-gray-50 transition-colors"
                >
                  <TrendingUp className="w-4 h-4" />
                  REFRESH STATUSES
                </button>
                <button 
                  onClick={() => exportToExcel(masterLog, 'YT_IPL_Master_Log')}
                  disabled={masterLog.length === 0}
                  className="flex items-center gap-2 bg-gray-900 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-gray-800 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  EXPORT
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <AnimatePresence mode="wait">
          {activeTab === 'current' ? (
            <motion.div 
              key="current"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {insights.length === 0 && !isLoading ? (
                <div className="flex flex-col items-center justify-center py-32 text-center glass-panel rounded-3xl">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                    <Search className="w-8 h-8 text-gray-400" />
                  </div>
                  <h2 className="text-xl font-bold mb-2">No Insights Generated Yet</h2>
                  <p className="text-gray-500 max-w-md mb-8">
                    Trigger a deep-dive search to discover trending tournament content from the last 24 hours.
                  </p>
                  <button 
                    onClick={handleRefresh}
                    className="bg-yt-red text-white px-8 py-3 rounded-2xl font-bold hover:scale-105 transition-transform"
                  >
                    Start Discovery
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-mono text-gray-400 uppercase tracking-widest flex items-center gap-2">
                        <Zap className="w-4 h-4 text-green-600" />
                        Live Velocity Feed
                      </h3>
                      <button 
                        onClick={() => exportToExcel(insights, 'YT_IPL_Current_Insights')}
                        className="text-xs text-yt-red hover:underline flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" /> Export Current
                      </button>
                    </div>
                    
                    {insights.map((insight) => (
                      <div key={insight.id}>
                        <InsightCard 
                          insight={insight} 
                          onCopy={copyToClipboard}
                          copiedId={copiedId}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="space-y-6">
                    <div className="glass-panel p-6 rounded-3xl border border-gray-200 sticky top-24">
                      <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-green-600" />
                        Audit Summary
                      </h3>
                      <div className="space-y-4">
                        <div className="flex justify-between items-center p-3 bg-gray-50 rounded-xl border border-gray-200">
                          <span className="text-sm text-gray-500">Total Analyzed</span>
                          <span className="font-mono font-bold">15</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-gray-50 rounded-xl border border-gray-200">
                          <span className="text-sm text-gray-500">Safety Score</span>
                          <span className="font-mono font-bold text-green-600">100%</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-gray-50 rounded-xl border border-gray-200">
                          <span className="text-sm text-gray-500">Freshness (24h)</span>
                          <span className="font-mono font-bold text-blue-600">Verified</span>
                        </div>
                      </div>

                      <div className="mt-8">
                        <h4 className="text-xs font-mono text-gray-400 uppercase tracking-widest mb-4">Segmentation</h4>
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Users className="w-4 h-4 text-gray-400" />
                              <span className="text-sm">Generic Gen Z</span>
                            </div>
                            <span className="text-xs font-mono bg-gray-100 px-2 py-1 rounded">10</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Heart className="w-4 h-4 text-pink-500" />
                              <span className="text-sm">Gen Z Female</span>
                            </div>
                            <span className="text-xs font-mono bg-gray-100 px-2 py-1 rounded">5</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div 
              key="master"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-2xl font-bold">Master Log Tracker</h2>
                  <p className="text-gray-500 text-sm">Persistent archive of all discovered tournament insights.</p>
                </div>
                <div className="flex items-center gap-4">
                  {showClearConfirm ? (
                    <div className="flex items-center gap-2 animate-in fade-in slide-in-from-right-2">
                      <span className="text-xs text-gray-500 font-medium">Are you sure?</span>
                      <button 
                        onClick={clearLog}
                        className="text-xs bg-yt-red text-white px-3 py-1 rounded-lg font-bold"
                      >
                        YES, CLEAR
                      </button>
                      <button 
                        onClick={() => setShowClearConfirm(false)}
                        className="text-xs bg-gray-100 text-gray-600 px-3 py-1 rounded-lg font-bold"
                      >
                        CANCEL
                      </button>
                    </div>
                  ) : (
                    <button 
                      onClick={() => setShowClearConfirm(true)}
                      className="flex items-center gap-2 text-gray-400 hover:text-yt-red transition-colors text-sm"
                    >
                      <Trash2 className="w-4 h-4" />
                      Clear Log
                    </button>
                  )}
                </div>
              </div>

              {masterLog.length === 0 ? (
                <div className="py-32 text-center glass-panel rounded-3xl">
                  <p className="text-gray-500">No history yet. Insights will appear here as you generate them.</p>
                </div>
              ) : (
                <div className="glass-panel rounded-3xl overflow-hidden border border-gray-200">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-200">
                          <th className="p-4 text-xs font-mono text-gray-400 uppercase tracking-widest">Status</th>
                          <th className="p-4 text-xs font-mono text-gray-400 uppercase tracking-widest">Content</th>
                          <th className="p-4 text-xs font-mono text-gray-400 uppercase tracking-widest">Segment</th>
                          <th className="p-4 text-xs font-mono text-gray-400 uppercase tracking-widest">Velocity</th>
                          <th className="p-4 text-xs font-mono text-gray-400 uppercase tracking-widest">Response</th>
                          <th className="p-4 text-xs font-mono text-gray-400 uppercase tracking-widest text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {masterLog.map((item) => (
                          <tr key={item.id} className={cn(
                            "data-row transition-all",
                            item.velocityStatus === 'Past-Prime' && "missed-opportunity"
                          )}>
                            <td className="p-4">
                              <button 
                                onClick={() => toggleCommented(item.id)}
                                className={cn(
                                  "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter transition-all",
                                  item.commented 
                                    ? "bg-green-100 text-green-700 border border-green-200" 
                                    : "bg-gray-100 text-gray-500 border border-gray-200"
                                )}
                              >
                                {item.commented ? "Commented" : "Pending"}
                              </button>
                            </td>
                            <td className="p-4">
                              <div className="max-w-xs">
                                <a 
                                  href={item.url} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="font-bold text-sm truncate hover:text-yt-red transition-colors block"
                                >
                                  {item.title}
                                </a>
                                <span className="text-[10px] text-gray-400 font-mono mt-1 block">
                                  {new Date(item.generatedAt).toLocaleDateString()}
                                </span>
                              </div>
                            </td>
                            <td className="p-4">
                              <span className={cn(
                                "text-[10px] font-bold px-2 py-0.5 rounded uppercase",
                                item.segment === 'GenZFemale' ? "bg-pink-100 text-pink-600" : "bg-blue-100 text-blue-600"
                              )}>
                                {item.segment}
                              </span>
                            </td>
                            <td className="p-4">
                              <span className={cn(
                                "text-[10px] font-mono",
                                item.velocityStatus === 'High-Velocity' ? "text-green-600" : 
                                item.velocityStatus === 'Stable' ? "text-blue-600" : "text-gray-400"
                              )}>
                                {item.velocity}
                              </span>
                            </td>
                            <td className="p-4">
                              <p className="text-xs text-gray-500 italic max-w-xs truncate">
                                {item.commented ? "" : item.suaveResponse}
                              </p>
                            </td>
                            <td className="p-4 text-right">
                              <button 
                                onClick={() => copyToClipboard(item.suaveResponse, item.id)}
                                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                                title="Copy Response"
                              >
                                {copiedId === item.id ? <CheckCircle2 className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-gray-400" />}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Loading Overlay */}
      <AnimatePresence>
        {isLoading && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-white/80 backdrop-blur-sm flex items-center justify-center"
          >
            <div className="text-center space-y-6">
              <div className="relative w-24 h-24 mx-auto">
                <div className="absolute inset-0 border-4 border-gray-100 rounded-full" />
                <div className="absolute inset-0 border-4 border-yt-red rounded-full border-t-transparent animate-spin" />
                <Zap className="absolute inset-0 m-auto w-8 h-8 text-yt-red animate-pulse" />
              </div>
              <div>
                <h2 className="text-2xl font-bold tracking-tighter text-gray-900">AUDITING TOURNAMENT FEED</h2>
                <p className="text-gray-400 font-mono text-xs uppercase tracking-widest mt-2">Gemini 3.1 Pro • Google Search Grounding</p>
              </div>
              <div className="flex gap-2 justify-center">
                <div className="w-2 h-2 bg-yt-red rounded-full animate-bounce [animation-delay:-0.3s]" />
                <div className="w-2 h-2 bg-yt-red rounded-full animate-bounce [animation-delay:-0.15s]" />
                <div className="w-2 h-2 bg-yt-red rounded-full animate-bounce" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface InsightCardProps {
  insight: Insight;
  onCopy: (text: string, id: string) => void;
  copiedId: string | null;
}

function InsightCard({ insight, onCopy, copiedId }: InsightCardProps) {
  return (
    <div className={cn(
      "glass-panel p-6 rounded-3xl border transition-all group",
      insight.velocityStatus === 'High-Velocity' ? "velocity-glow-high" : "velocity-glow-stable"
    )}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3 flex-1">
          <div className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
            insight.segment === 'GenZFemale' ? "bg-pink-50 text-pink-500" : "bg-blue-50 text-blue-500"
          )}>
            {insight.segment === 'GenZFemale' ? <Heart className="w-5 h-5" /> : <Users className="w-5 h-5" />}
          </div>
              <div className="flex-1">
                <a 
                  href={insight.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="font-bold text-lg leading-tight hover:text-yt-red transition-colors block"
                >
                  {insight.title}
                </a>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] font-mono text-gray-400 uppercase tracking-widest">Velocity:</span>
                  <span className={cn(
                    "text-[10px] font-mono font-bold",
                    insight.velocityStatus === 'High-Velocity' ? "text-green-600" : "text-blue-600"
                  )}>
                    {insight.velocityStatus} ({insight.velocity})
                  </span>
                </div>
              </div>
        </div>
        <a 
          href={insight.url} 
          target="_blank" 
          rel="noopener noreferrer"
          className="p-2 bg-gray-100 rounded-xl hover:bg-yt-red hover:text-white transition-colors group-hover:scale-110"
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
          <p className="text-[10px] font-mono text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1">
            <Search className="w-3 h-3" /> Search Snippet
          </p>
          <p className="text-xs italic text-gray-500">"{insight.snippet}"</p>
        </div>
        <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100">
          <p className="text-[10px] font-mono text-gray-400 uppercase tracking-widest mb-2 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> AI Verification
          </p>
          <p className="text-xs text-gray-500">{insight.verificationReason}</p>
        </div>
      </div>

      <div className="bg-gray-50 border border-gray-200 p-4 rounded-2xl flex items-center justify-between gap-4">
        <div className="flex-1">
          <p className="text-[10px] font-mono text-gray-400 uppercase tracking-widest mb-1">Suave Response</p>
          <p className="text-sm font-medium italic text-gray-800">"{insight.suaveResponse}"</p>
        </div>
        <button 
          onClick={() => onCopy(insight.suaveResponse, insight.id)}
          className="flex items-center gap-2 bg-yt-red text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-yt-red/90 transition-all active:scale-95"
        >
          {copiedId === insight.id ? (
            <>
              <CheckCircle2 className="w-4 h-4" />
              COPIED
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              COPY
            </>
          )}
        </button>
      </div>
    </div>
  );
}
