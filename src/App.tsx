import { useState, useMemo, useEffect } from 'react';
import { 
  Users, 
  Calendar as CalendarIcon, 
  TrendingUp, 
  Instagram, 
  Search,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  Clock,
  AlertCircle,
  Play,
  RefreshCw,
  Terminal,
  ArrowUpRight,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  isSameDay, 
  isToday, 
  addMonths, 
  subMonths,
  parseISO
} from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import dashboardData from './data.json';

// --- Utils ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const StatCard = ({ title, value, icon: Icon, trend, color = "cyan" }: { title: string, value: string | number, icon: any, trend?: string, color?: "cyan" | "emerald" | "indigo" }) => {
  const colors = {
    cyan: "text-cyan-neon border-cyan-neon/20 group-hover:border-cyan-neon/50",
    emerald: "text-emerald-400 border-emerald-400/20 group-hover:border-emerald-400/50",
    indigo: "text-indigo-400 border-indigo-400/20 group-hover:border-indigo-400/50"
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card p-6 flex items-start justify-between group cursor-default"
    >
      <div>
        <p className="text-gray-400 text-sm font-medium mb-1">{title}</p>
        <h3 className={cn("text-3xl font-bold transition-colors", colors[color].split(' ')[0])}>{value}</h3>
        {trend && (
          <p className="flex items-center text-[10px] text-gray-500 mt-2 font-mono uppercase tracking-tighter">
            {trend}
          </p>
        )}
      </div>
      <div className={cn("p-3 rounded-xl bg-white/5 border transition-colors", colors[color].split(' ').slice(1).join(' '))}>
        <Icon className={cn("w-6 h-6", colors[color].split(' ')[0])} />
      </div>
    </motion.div>
  );
};

const LeadRow = ({ lead, index }: { lead: any, index: number }) => (
  <motion.div 
    initial={{ opacity: 0, x: -20 }}
    animate={{ opacity: 1, x: 0 }}
    transition={{ delay: index * 0.05 }}
    className="flex items-center justify-between p-4 mb-3 glass-card hover:bg-white/5 transition-colors group"
  >
    <div className="flex items-center gap-4">
      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm">
        {lead.username[0].toUpperCase()}
      </div>
      <div>
        <h4 className="font-semibold text-white flex items-center gap-2">
          @{lead.username}
          {lead.status === 'Followed' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          {lead.followed_back === 'Yes' && (
            <span className="text-[10px] bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
              <RefreshCw className="w-2 h-2" /> Reciprocal
            </span>
          )}
        </h4>
        <p className="text-[10px] text-gray-400 flex items-center gap-2">
          <Clock className="w-3 h-3" /> {format(parseISO(lead.timestamp), 'h:mm aa')}
          <span className="text-white/10">•</span>
          <span className="bg-white/5 px-2 py-0.5 rounded border border-white/5 uppercase tracking-widest text-[8px]">{lead.source}</span>
          {lead.status && (
            <span className={cn(
              "px-2 py-0.5 rounded border text-[8px] uppercase tracking-widest",
              lead.status === 'Followed' ? "bg-emerald-500/5 text-emerald-400 border-emerald-500/10" : "bg-orange-500/5 text-orange-400 border-orange-500/10"
            )}>
              {lead.status}
            </span>
          )}
        </p>
      </div>
    </div>
    <a 
      href={lead.link} 
      target="_blank" 
      rel="noopener noreferrer"
      className="p-2 rounded-lg bg-white/5 border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-cyan-neon/10 hover:border-cyan-neon/50 text-cyan-neon"
    >
      <ExternalLink className="w-4 h-4" />
    </a>
  </motion.div>
);

export default function App() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [jobStatus, setJobStatus] = useState<any>({ running: false, output: [] });
  const [activeTab, setActiveTab] = useState<'insights' | 'terminal'>('insights');

  // Polling for bridge status
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const res = await fetch('http://localhost:3001/api/status');
        const data = await res.json();
        setJobStatus(data);
      } catch (err) {
        console.warn('Bridge server not reachable');
      }
    };

    const timer = setInterval(fetchStatus, 2000);
    return () => clearInterval(timer);
  }, []);

  const stats = useMemo(() => {
    const allLeads = dashboardData.daily_stats.flatMap(s => s.leads);
    const followedLeads = allLeads.filter(l => l.status === 'Followed');
    const followedBack = allLeads.filter(l => l.followed_back === 'Yes');
    
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const todayData = dashboardData.daily_stats.find(s => s.date === todayStr);

    return {
      total: dashboardData.total_leads,
      today: todayData ? todayData.count : 0,
      followed: followedLeads.length,
      followedBack: followedBack.length,
      fbRate: followedLeads.length > 0 ? ((followedBack.length / followedLeads.length) * 100).toFixed(1) : "0.0",
      successRate: allLeads.length > 0 ? ((followedLeads.length / allLeads.length) * 100).toFixed(1) : "0.0"
    };
  }, []);

  const runBot = async (endpoint: string) => {
    try {
      await fetch(`http://localhost:3001/api/run/${endpoint}`, { method: 'POST' });
      setActiveTab('terminal');
    } catch (err) {
      alert('Error: Bridge server is not running on port 3001');
    }
  };

  const days = useMemo(() => {
    return eachDayOfInterval({
      start: startOfMonth(currentMonth),
      end: endOfMonth(currentMonth),
    });
  }, [currentMonth]);

  const selectedDayData = useMemo(() => {
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const dayData = dashboardData.daily_stats.find(s => s.date === dateStr);
    if (!dayData) return [];
    
    return dayData.leads.filter(l => 
      l.username.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [selectedDate, searchQuery]);

  const activityMap = useMemo(() => {
    const map: Record<string, number> = {};
    dashboardData.daily_stats.forEach(s => {
      map[s.date] = s.count;
    });
    return map;
  }, []);

  return (
    <div className="min-h-screen p-4 md:p-8 lg:p-12 text-white overflow-x-hidden selection:bg-cyan-neon/30">
      <div className="max-w-7xl mx-auto">
        {/* Top Navbar */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 mb-16">
          <div className="flex items-center gap-6">
            <div className="p-4 rounded-3xl bg-gradient-to-tr from-cyan-neon/20 to-indigo-500/20 border border-white/10 neon-glow relative">
               <Instagram className="w-8 h-8 text-cyan-neon" />
               {jobStatus.running && (
                 <motion.div 
                   animate={{ scale: [1, 1.2, 1] }} 
                   transition={{ repeat: Infinity }}
                   className="absolute -top-1 -right-1 w-3 h-3 bg-cyan-neon rounded-full shadow-[0_0_10px_#22d3ee]" 
                 />
               )}
            </div>
            <div>
              <h1 className="text-4xl font-bold font-heading tracking-tight flex items-center gap-4">
                Instagram Insights
                <span className="text-xs bg-white/5 border border-white/10 px-3 py-1 rounded-full text-gray-400 font-mono tracking-widest font-normal">PRO MAX v2.0</span>
              </h1>
              <div className="flex items-center gap-2 text-gray-500 mt-1 text-sm">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>V Region Autodirecto Management Center</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 w-full lg:w-auto">
            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => runBot('follow')}
              disabled={jobStatus.running}
              className={cn(
                "flex items-center gap-2 px-6 py-3 rounded-2xl font-bold transition-all border",
                jobStatus.running ? "bg-white/5 border-white/10 text-gray-500 opacity-50 cursor-not-allowed" : "bg-cyan-neon text-black border-cyan-neon shadow-lg shadow-cyan-neon/20 hover:neon-glow"
              )}
            >
              <Play className="w-4 h-4 fill-current" />
              {jobStatus.running && jobStatus.script?.includes('follower') ? "Follower Running..." : "Start Follower"}
            </motion.button>
            
            <button 
              onClick={() => runBot('scrape')}
              disabled={jobStatus.running}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white/5 border border-white/10 font-bold hover:bg-white/10 transition-all text-sm"
            >
              <Search className={cn("w-4 h-4", jobStatus.running && jobStatus.script?.includes('scrape') && "animate-pulse")} />
              Run Scraper
            </button>

            <button 
              onClick={() => runBot('check-follows')}
              disabled={jobStatus.running}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white/5 border border-white/10 font-bold hover:bg-white/10 transition-all text-sm"
            >
              <RefreshCw className={cn("w-4 h-4", jobStatus.running && jobStatus.script?.includes('check_follow_backs') && "animate-spin")} />
              Check Reciprocity
            </button>

            <div className="h-12 w-px bg-white/10 mx-2 hidden lg:block" />

            <div className="text-right">
              <p className="text-[10px] text-gray-500 uppercase tracking-[0.2em] font-bold">Bridge Sync</p>
              <p className="text-sm text-cyan-neon font-mono">{format(new Date(), 'HH:mm:ss')}</p>
            </div>
          </div>
        </div>

        {/* Tabs Control */}
        <div className="flex items-center gap-1 p-1 bg-white/5 rounded-2xl border border-white/10 w-fit mb-12">
           <button 
            onClick={() => setActiveTab('insights')}
            className={cn("px-6 py-2 rounded-xl text-sm font-bold transition-all", activeTab === 'insights' ? "bg-white/10 text-white shadow-xl" : "text-gray-500 hover:text-white")}
           >
             Dashboard
           </button>
           <button 
            onClick={() => setActiveTab('terminal')}
            className={cn("px-6 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2", activeTab === 'terminal' ? "bg-white/10 text-white shadow-xl" : "text-gray-500 hover:text-white")}
           >
             <Terminal className="w-4 h-4" /> Live Terminal
             {jobStatus.running && <span className="w-2 h-2 bg-cyan-neon rounded-full animate-pulse" />}
           </button>
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'insights' ? (
            <motion.div 
              key="insights"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
            >
              {/* Stats Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
                <StatCard title="Total Leads" value={stats.total} icon={Users} trend="+12% from last week" />
                <StatCard title="Follow Back Rate" value={`${stats.fbRate}%`} icon={RefreshCw} trend={`${stats.followedBack} accounts reciprocal`} color="emerald" />
                <StatCard title="Engagement Ratio" value={`${stats.successRate}%`} icon={ArrowUpRight} trend="Attempt vs Result" color="indigo" />
                <StatCard title="Follows Applied" value={stats.followed} icon={CheckCircle2} trend="Verified by status" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                {/* Calendar Section */}
                <div className="lg:col-span-4 xl:col-span-3">
                  <div className="glass-card p-6 sticky top-8">
                    <div className="flex items-center justify-between mb-8">
                      <h3 className="font-bold text-lg flex items-center gap-2 font-heading">
                        <CalendarIcon className="w-5 h-5 text-cyan-neon" />
                        History
                      </h3>
                      <div className="flex items-center gap-2">
                        <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-1 hover:bg-white/10 rounded-lg transition-colors text-gray-500 hover:text-white"><ChevronLeft className="w-4 h-4" /></button>
                        <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-1 hover:bg-white/10 rounded-lg transition-colors text-gray-500 hover:text-white"><ChevronRight className="w-4 h-4" /></button>
                      </div>
                    </div>

                    <div className="text-center mb-6 text-xs font-bold text-gray-400 uppercase tracking-widest bg-white/5 py-2 rounded-xl border border-white/5">
                      {format(currentMonth, 'MMMM yyyy')}
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center mb-2">
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => (
                        <div key={d} className="text-[10px] font-bold text-gray-600 uppercase w-full py-2">{d}</div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-2 w-full">
                      {days.map((day, idx) => {
                        const dateStr = format(day, 'yyyy-MM-dd');
                        const count = activityMap[dateStr] || 0;
                        const isSelected = isSameDay(day, selectedDate);
                        
                        return (
                          <button
                            key={idx}
                            onClick={() => setSelectedDate(day)}
                            style={{ gridColumnStart: idx === 0 ? day.getDay() + 1 : undefined }}
                            className={cn(
                              "aspect-square w-full rounded-xl flex flex-col items-center justify-center transition-all relative group overflow-hidden border",
                              isSelected ? "bg-cyan-neon text-black border-cyan-neon shadow-lg shadow-cyan-neon/30 font-black" : "bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/20"
                            )}
                          >
                            <span className="text-xs relative z-10">{format(day, 'd')}</span>
                            {count > 0 && (
                              <div className={cn("w-1 h-1 rounded-full absolute bottom-1.5", isSelected ? "bg-black" : "bg-cyan-neon")} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Leads Feed */}
                <div className="lg:col-span-8 xl:col-span-9">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8">
                    <h2 className="text-2xl font-bold flex items-center gap-4 font-heading">
                      <div className="p-3 bg-white/5 border border-white/10 rounded-2xl">
                         <Clock className="w-5 h-5 text-gray-400" />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-xs text-gray-500 uppercase tracking-[0.2em] font-normal mb-1">Activity Log</span>
                        <div className="flex items-center gap-3">
                           {format(selectedDate, 'MMMM d')}
                           <span className="text-cyan-neon bg-cyan-neon/5 py-1 px-3 rounded-full border border-cyan-neon/20 text-xs font-mono">
                            {selectedDayData.length} records
                          </span>
                        </div>
                      </div>
                    </h2>
                    <div className="relative group">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-cyan-neon transition-colors" />
                      <input 
                        type="text" 
                        placeholder="Search profiles..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-6 outline-none focus:border-cyan-neon/50 focus:ring-4 focus:ring-cyan-neon/5 transition-all w-full sm:w-80 text-sm font-medium"
                      />
                    </div>
                  </div>

                  <AnimatePresence mode="popLayout">
                    {selectedDayData.length > 0 ? (
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        {selectedDayData.map((lead, idx) => (
                          <LeadRow key={lead.username} lead={lead} index={idx} />
                        ))}
                      </div>
                    ) : (
                      <motion.div 
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                        className="py-32 glass-card flex flex-col items-center justify-center border-dashed border-white/10"
                      >
                        <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mb-6 relative">
                           <AlertCircle className="w-10 h-10 text-gray-600" />
                           <motion.div animate={{ opacity: [0.1, 0.3, 0.1] }} transition={{ repeat: Infinity }} className="absolute inset-0 rounded-full bg-white/5" />
                        </div>
                        <p className="text-gray-400 font-medium">No activity recorded for this period</p>
                        <p className="text-xs text-gray-600 mt-2">Historical data syncs automatically every 24 hours</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="terminal"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-[#0c0c0e] rounded-3xl border border-white/10 overflow-hidden shadow-2xl"
            >
              <div className="px-6 py-4 border-b border-white/5 bg-white/5 flex items-center justify-between">
                 <div className="flex items-center gap-3">
                    <div className="flex gap-1.5">
                       <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/40" />
                       <div className="w-3 h-3 rounded-full bg-orange-500/20 border border-orange-500/40" />
                       <div className="w-3 h-3 rounded-full bg-emerald-500/20 border border-emerald-500/40" />
                    </div>
                    <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest pl-4">process_monitor.sh</span>
                 </div>
                 {jobStatus.running && <span className="text-[10px] text-cyan-neon font-mono animate-pulse">● RUNNING</span>}
              </div>
              <div className="p-8 h-[600px] overflow-y-auto font-mono text-sm leading-relaxed scrollbar-hide">
                 {jobStatus.output.length === 0 ? (
                   <div className="flex flex-col items-center justify-center h-full text-gray-700">
                      <Terminal className="w-12 h-12 mb-4 opacity-20" />
                      <p>Idle. Waiting for instructions...</p>
                   </div>
                 ) : (
                   jobStatus.output.map((line: any, i: number) => (
                      <div key={i} className={cn(
                        "mb-1 flex gap-4",
                        line.type === 'stderr' ? "text-orange-400" : line.type === 'system' ? "text-indigo-400 font-bold" : "text-gray-400"
                      )}>
                        <span className="text-gray-700 whitespace-nowrap">[{line.time.split('T')[1].split('.')[0]}]</span>
                        <span className="break-all">{line.text}</span>
                      </div>
                   ))
                 )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
