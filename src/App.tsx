import React, { useState, useEffect, useRef } from "react";
import { 
  LayoutDashboard, 
  Scan, 
  AlertCircle, 
  CheckCircle2, 
  Package, 
  Truck, 
  History,
  TrendingUp,
  PieChart as PieChartIcon,
  BarChart3,
  Search,
  Calendar as CalendarIcon,
  Download,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet
} from "lucide-react";
import * as XLSX from "xlsx";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  Legend
} from "recharts";
import { format } from "date-fns";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { motion, AnimatePresence } from "motion/react";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
interface Order {
  id: number;
  order_code: string;
  carrier: string;
  is_duplicate: boolean;
  timestamp: string;
}

interface Stats {
  total: number;
  unique_count: number;
  duplicate_count: number;
  jt_count: number;
  spx_count: number;
  ghn_count: number;
  vtp_count: number;
  hourly: { hour: string; count: number }[];
}

// --- Components ---

const StatCard = ({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: string }) => (
  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-4">
    <div className={cn("p-3 rounded-xl", color)}>
      <Icon className="w-6 h-6 text-white" />
    </div>
    <div>
      <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">{title}</p>
      <p className="text-2xl font-bold text-gray-900">{(value ?? 0).toLocaleString()}</p>
    </div>
  </div>
);

const Scanner = ({ onNewScan, onDeleteScan, recentOrders }: { onNewScan: (order: Order) => void; onDeleteScan: (id: number) => void; recentOrders: Order[] }) => {
  const [input, setInput] = useState("");
  const [lastScan, setLastScan] = useState<Order | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const beepSuccess = useRef<HTMLAudioElement | null>(null);
  const beepError = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Audio setup
    beepSuccess.current = new Audio("https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3");
    beepError.current = new Audio("https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3");
    
    const focusInput = () => inputRef.current?.focus();
    focusInput();
    document.addEventListener("click", focusInput);
    return () => document.removeEventListener("click", focusInput);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: input.trim() }),
      });
      const data = await res.json();
      
      if (data.is_duplicate) {
        beepError.current?.play();
      } else {
        beepSuccess.current?.play();
      }

      setLastScan(data);
      onNewScan(data);
      setInput("");
    } catch (err) {
      console.error("Scan failed", err);
    }
  };

  const handleReturn = async () => {
    if (!lastScan) return;
    try {
      const res = await fetch(`/api/orders/${lastScan.id}`, { method: "DELETE" });
      if (res.ok) {
        onDeleteScan(lastScan.id);
        setLastScan(null);
      }
    } catch (err) {
      console.error("Return failed", err);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <AnimatePresence>
        {lastScan?.is_duplicate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.5, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, times: [0, 0.5, 1] }}
            className="fixed inset-0 bg-red-600 z-[100] pointer-events-none"
          />
        )}
      </AnimatePresence>

      <div className="bg-white p-8 rounded-3xl shadow-xl border border-gray-100 space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-bold text-gray-900">Ready to Scan</h2>
          <p className="text-gray-500">The input is automatically focused. Just scan the barcode.</p>
        </div>

        <form onSubmit={handleSubmit} className="relative">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Waiting for barcode..."
            className="w-full h-24 text-4xl font-mono text-center border-4 border-gray-100 rounded-2xl focus:border-blue-500 focus:ring-0 transition-all outline-none"
          />
          <div className="absolute right-6 top-1/2 -translate-y-1/2">
            <Scan className="w-8 h-8 text-gray-300 animate-pulse" />
          </div>
        </form>

        <AnimatePresence mode="wait">
          {lastScan && (
            <motion.div
              key={lastScan.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ 
                opacity: 1, 
                y: 0, 
                scale: 1,
                x: lastScan.is_duplicate ? [0, -10, 10, -10, 10, 0] : 0
              }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ 
                duration: 0.4,
                x: { duration: 0.4, times: [0, 0.2, 0.4, 0.6, 0.8, 1] }
              }}
              className={cn(
                "p-8 rounded-3xl border-4 relative overflow-hidden",
                lastScan.is_duplicate 
                  ? "bg-red-600 border-red-800 text-white shadow-2xl shadow-red-500/50" 
                  : "bg-green-50 border-green-200 text-gray-900"
              )}
            >
              {lastScan.is_duplicate && (
                <motion.div 
                  animate={{ opacity: [0.1, 0.3, 0.1] }}
                  transition={{ repeat: Infinity, duration: 1 }}
                  className="absolute inset-0 bg-white"
                />
              )}
              
              <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-6">
                  <div className={cn(
                    "p-4 rounded-2xl",
                    lastScan.is_duplicate ? "bg-white/20" : "bg-green-100"
                  )}>
                    {lastScan.is_duplicate ? (
                      <AlertCircle className="w-12 h-12 text-white" />
                    ) : (
                      <CheckCircle2 className="w-12 h-12 text-green-600" />
                    )}
                  </div>
                  <div>
                    <p className={cn(
                      "text-sm font-black uppercase tracking-[0.2em]",
                      lastScan.is_duplicate ? "text-red-100" : "text-green-600"
                    )}>
                      {lastScan.is_duplicate ? "CẢNH BÁO: TRÙNG ĐƠN" : "QUÉT THÀNH CÔNG"}
                    </p>
                    <p className={cn(
                      "text-4xl font-mono font-black",
                      lastScan.is_duplicate ? "text-white" : "text-gray-900"
                    )}>
                      {lastScan.order_code}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={cn(
                    "text-xs font-bold uppercase tracking-widest opacity-60",
                    lastScan.is_duplicate ? "text-white" : "text-gray-500"
                  )}>
                    Nhà vận chuyển
                  </p>
                  <p className={cn(
                    "text-2xl font-black",
                    lastScan.is_duplicate ? "text-white" : "text-gray-900"
                  )}>
                    {lastScan.carrier}
                  </p>
                </div>
              </div>

              {lastScan.is_duplicate && (
                <div className="mt-6 pt-6 border-t border-white/20 space-y-4">
                  <div className="flex items-center justify-center gap-2">
                    <AlertCircle className="w-5 h-5 animate-bounce" />
                    <span className="text-lg font-black uppercase tracking-widest">ĐƠN HÀNG NÀY ĐÃ ĐƯỢC QUÉT TRƯỚC ĐÓ</span>
                  </div>
                  <button
                    onClick={handleReturn}
                    className="w-full py-4 bg-white text-red-600 rounded-2xl font-black text-xl uppercase tracking-[0.2em] shadow-xl hover:bg-red-50 transition-all flex items-center justify-center gap-3"
                  >
                    <ChevronLeft className="w-6 h-6" />
                    HOÀN TRẢ ĐƠN HÀNG
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Recent Scans List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <History className="w-5 h-5 text-gray-400" />
            Recent Scans
          </h3>
          <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Last 10 Scans</span>
        </div>
        <div className="space-y-3">
          {recentOrders.slice(0, 10).map((order) => (
            <div 
              key={order.id} 
              className={cn(
                "bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between animate-in fade-in slide-in-from-top-2 duration-300",
                order.is_duplicate && "border-red-200 bg-red-50/50"
              )}
            >
              <div className="flex items-center gap-3">
                {order.is_duplicate ? (
                  <AlertCircle className="w-5 h-5 text-red-500" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-green-500" />
                )}
                <span className="font-mono font-bold text-lg text-gray-900">{order.order_code}</span>
              </div>
              <div className="flex items-center gap-4">
                <span className={cn(
                  "px-2 py-0.5 rounded-lg text-[10px] font-black uppercase",
                  order.carrier === "J&T" && "bg-blue-100 text-blue-700",
                  order.carrier === "Shopee Express" && "bg-orange-100 text-orange-700",
                  order.carrier === "GHN" && "bg-green-100 text-green-700",
                  order.carrier === "Viettel Post" && "bg-red-100 text-red-700",
                  order.carrier === "Unknown" && "bg-gray-100 text-gray-700"
                )}>
                  {order.carrier}
                </span>
                <span className="text-xs text-gray-400 font-medium">
                  {format(new Date(order.timestamp), "HH:mm:ss")}
                </span>
              </div>
            </div>
          ))}
          {recentOrders.length === 0 && (
            <div className="text-center py-12 bg-gray-50 rounded-3xl border border-dashed border-gray-200">
              <Package className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-400 font-medium">No scans yet today</p>
            </div>
          )}
        </div>
      </div>

      <div className="bg-blue-600 p-6 rounded-2xl text-white flex items-center gap-4 shadow-lg shadow-blue-200">
        <div className="p-3 bg-white/20 rounded-xl">
          <Truck className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-medium opacity-80">Carrier Detection Rules</p>
          <p className="text-sm">8: J&T | SPX: Shopee | G: GHN | VTP: Viettel</p>
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const today = format(new Date(), "yyyy-MM-dd");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/stats?startDate=${startDate}&endDate=${endDate}`);
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error("Failed to fetch stats", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [startDate, endDate]);

  // Listen for real-time updates if we are looking at "Today"
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}`);
    
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === "NEW_SCAN" || message.type === "DELETE_SCAN") {
        // If the current range includes today, refresh stats
        const now = format(new Date(), "yyyy-MM-dd");
        if (startDate <= now && endDate >= now) {
          fetchStats();
        }
      }
    };

    return () => ws.close();
  }, [startDate, endDate]);

  if (!stats && loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div></div>;
  if (!stats) return null;

  const carrierData = [
    { name: "J&T", value: stats.jt_count, color: "#3b82f6", dbName: "J&T" },
    { name: "Shopee Express", value: stats.spx_count, color: "#f97316", dbName: "Shopee Express" },
    { name: "GHN", value: stats.ghn_count, color: "#22c55e", dbName: "GHN" },
    { name: "Viettel Post", value: stats.vtp_count, color: "#ef4444", dbName: "Viettel Post" },
    { name: "UNKNOWN", value: stats.unknown_count, color: "#64748b", dbName: "UNKNOWN" },
  ].filter(d => d.value > 0);

  const handleDownloadCarrier = async (carrierName: string) => {
    try {
      const res = await fetch(`/api/orders?startDate=${startDate}&endDate=${endDate}&carrier=${encodeURIComponent(carrierName)}`);
      const data = await res.json();
      
      const worksheet = XLSX.utils.json_to_sheet(data.map((o: any) => ({
        "Mã vận đơn": o.order_code,
        "Nhà vận chuyển": o.carrier,
        "Trạng thái": o.is_duplicate ? "Trùng" : "Hợp lệ",
        "Thời gian quét": o.timestamp
      })));
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Orders");
      XLSX.writeFile(workbook, `Orders_${carrierName}_${startDate}_${endDate}.xlsx`);
    } catch (err) {
      console.error("Download failed", err);
    }
  };

  const isRange = startDate !== endDate;

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-blue-50 rounded-xl">
            <LayoutDashboard className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Dashboard Overview</h3>
            <p className="text-sm text-gray-500">
              {isRange ? `From ${startDate} to ${endDate}` : `Statistics for ${startDate}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gray-400 uppercase">From</span>
              <input 
                type="date" 
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 bg-gray-50 border border-gray-100 rounded-xl font-bold text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-gray-400 uppercase">To</span>
              <input 
                type="date" 
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 bg-gray-50 border border-gray-100 rounded-xl font-bold text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none text-sm"
              />
            </div>
          </div>
          <button 
            onClick={() => { setStartDate(today); setEndDate(today); }}
            className="px-4 py-1.5 bg-blue-50 text-blue-600 rounded-xl text-sm font-bold hover:bg-blue-100 transition-colors"
          >
            Today
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <StatCard title="Total Unique Scans" value={stats.total} icon={Package} color="bg-blue-500" />
        <StatCard title="Unique Orders" value={stats.unique_count} icon={CheckCircle2} color="bg-green-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-500" />
              Hourly Distribution
            </h3>
            <span className="px-3 py-1 bg-blue-50 text-blue-600 text-xs font-bold rounded-full">
              {isRange ? "AGGREGATED" : "HOURLY"}
            </span>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.hourly}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="hour" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  cursor={{ fill: '#f8fafc' }}
                />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-orange-500" />
              Carrier Distribution
            </h3>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={carrierData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {carrierData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={36}/>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Carrier List with Download */}
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-gray-100">
        <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
          <Truck className="w-5 h-5 text-blue-600" />
          Carrier Breakdown
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {carrierData.map((carrier) => (
            <div key={carrier.name} className="p-6 rounded-2xl border border-gray-100 bg-gray-50/50 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: carrier.color }} />
                  <span className="font-bold text-gray-900">{carrier.name}</span>
                </div>
                <span className="text-2xl font-black text-gray-900">{carrier.value}</span>
              </div>
              <button
                onClick={() => handleDownloadCarrier(carrier.dbName)}
                className="w-full py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 hover:text-blue-600 transition-all flex items-center justify-center gap-2 shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                DOWNLOAD EXCEL
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const OrderHistory = () => {
  const [selectedDate, setSelectedDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchOrdersByDate = async (date: string) => {
    setLoading(true);
    setIsSearching(false);
    try {
      const res = await fetch(`/api/orders?date=${date}`);
      const data = await res.json();
      setOrders(data);
    } catch (err) {
      console.error("Failed to fetch orders", err);
    } finally {
      setLoading(false);
    }
  };

  const searchOrders = async (query: string) => {
    if (!query.trim()) {
      fetchOrdersByDate(selectedDate);
      return;
    }
    setLoading(true);
    setIsSearching(true);
    try {
      const res = await fetch(`/api/search?q=${query}`);
      const data = await res.json();
      setOrders(data);
    } catch (err) {
      console.error("Failed to search orders", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!searchQuery) {
      fetchOrdersByDate(selectedDate);
    }
  }, [selectedDate, searchQuery]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchQuery(val);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchOrders(searchQuery);
  };

  const exportToExcel = () => {
    if (orders.length === 0) return;

    const dataToExport = orders.map(order => ({
      "Order Code": order.order_code,
      "Carrier": order.carrier,
      "Status": order.is_duplicate ? "DUPLICATE" : "OK",
      "Scan Time": format(new Date(order.timestamp), "HH:mm:ss"),
      "Date": format(new Date(order.timestamp), "yyyy-MM-dd")
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Orders");
    const filename = isSearching ? `Search_${searchQuery}.xlsx` : `Orders_${selectedDate}.xlsx`;
    XLSX.writeFile(workbook, filename);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-blue-50 rounded-xl">
            <CalendarIcon className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">History Search</h3>
            <p className="text-sm text-gray-500">Filter by date or search across all history</p>
          </div>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center gap-3 flex-1 max-w-3xl lg:justify-end">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="text"
              placeholder="Search order code..."
              value={searchQuery}
              onChange={handleSearchChange}
              className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-100 rounded-xl font-medium text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <button type="submit" className="hidden">Search</button>
          </form>
          
          <input 
            type="date" 
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setSearchQuery(""); // Clear search when date changes
            }}
            className="w-full sm:w-auto px-4 py-2 bg-gray-50 border border-gray-100 rounded-xl font-bold text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none"
          />
          
          <button
            onClick={exportToExcel}
            disabled={orders.length === 0}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-green-100"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-50 flex items-center justify-between">
          <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <History className="w-5 h-5 text-gray-400" />
            {isSearching ? `Search results for "${searchQuery}"` : `Scan History for ${selectedDate}`}
          </h3>
          <span className="px-3 py-1 bg-gray-100 text-gray-600 text-xs font-bold rounded-full">
            {orders.length} Orders
          </span>
        </div>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-20 flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50/50">
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Order Code</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Carrier</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-400 uppercase tracking-wider">Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {orders.map((order) => (
                  <tr key={order.id} className={cn("hover:bg-gray-50/50 transition-colors", order.is_duplicate && "bg-red-50/30")}>
                    <td className="px-6 py-4 font-mono font-bold text-gray-900">{order.order_code}</td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "px-3 py-1 rounded-full text-xs font-bold",
                        order.carrier === "J&T" && "bg-blue-100 text-blue-700",
                        order.carrier === "Shopee Express" && "bg-orange-100 text-orange-700",
                        order.carrier === "GHN" && "bg-green-100 text-green-700",
                        order.carrier === "Viettel Post" && "bg-red-100 text-red-700",
                        order.carrier === "Unknown" && "bg-gray-100 text-gray-700"
                      )}>
                        {order.carrier}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {order.is_duplicate ? (
                        <span className="flex items-center gap-1 text-red-600 font-bold text-sm">
                          <AlertCircle className="w-4 h-4" />
                          DUPLICATE
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-green-600 font-bold text-sm">
                          <CheckCircle2 className="w-4 h-4" />
                          OK
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {format(new Date(order.timestamp), "yyyy-MM-dd HH:mm:ss")}
                    </td>
                  </tr>
                ))}
                {orders.length === 0 && !loading && (
                  <tr>
                    <td colSpan={4} className="px-6 py-20 text-center text-gray-400 font-medium">
                      <Search className="w-8 h-8 mx-auto mb-2 opacity-20" />
                      {searchQuery ? "No matching orders found in entire history" : "No orders found for this date"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<"scan" | "dashboard" | "history">("scan");
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    // Initial data fetch
    const fetchData = async () => {
      const ordersRes = await fetch("/api/orders");
      setOrders(await ordersRes.json());
    };
    fetchData();

    // WebSocket setup
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}`);
    
    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === "NEW_SCAN") {
        setOrders(prev => {
          if (prev.some(o => o.id === message.data.id)) return prev;
          return [message.data, ...prev].slice(0, 100);
        });
      } else if (message.type === "DELETE_SCAN") {
        setOrders(prev => prev.filter(o => o.id !== message.data.id));
      }
    };

    return () => ws.close();
  }, []);

  const handleNewScan = (order: Order) => {
    setOrders(prev => [order, ...prev].slice(0, 100));
  };

  const handleDeleteScan = (id: number) => {
    setOrders(prev => prev.filter(o => o.id !== id));
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-gray-900 font-sans">
      {/* Sidebar / Nav */}
      <nav className="fixed top-0 left-0 right-0 h-20 bg-white border-b border-gray-100 z-50 px-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
            <Package className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-black tracking-tight text-gray-900">CONVEYOR<span className="text-blue-600">SCAN</span></h1>
        </div>

        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-2xl">
          <button
            onClick={() => setActiveTab("scan")}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === "scan" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
            )}
          >
            <Scan className="w-4 h-4" />
            Scan
          </button>
          <button
            onClick={() => setActiveTab("dashboard")}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === "dashboard" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
            )}
          >
            <LayoutDashboard className="w-4 h-4" />
            Dashboard
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={cn(
              "flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all",
              activeTab === "history" ? "bg-white text-blue-600 shadow-sm" : "text-gray-500 hover:text-gray-700"
            )}
          >
            <History className="w-4 h-4" />
            History
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-gray-400 uppercase">System Status</p>
            <p className="text-sm font-bold text-green-500 flex items-center justify-end gap-1">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              Online
            </p>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-32 pb-20 px-8 max-w-7xl mx-auto">
        {activeTab === "scan" && <Scanner onNewScan={handleNewScan} onDeleteScan={handleDeleteScan} recentOrders={orders} />}
        {activeTab === "dashboard" && <Dashboard />}
        {activeTab === "history" && <OrderHistory />}
      </main>

      {/* Footer / Stats Bar */}
      <footer className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 py-3 px-8 flex items-center justify-between text-xs font-bold text-gray-400 uppercase tracking-widest">
        <div className="flex gap-8">
          <span>Warehouse Conveyor System</span>
        </div>
        <div>
          {format(new Date(), "EEEE, MMMM do yyyy")}
        </div>
      </footer>
    </div>
  );
}
