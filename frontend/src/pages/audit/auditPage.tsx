import { useState, useEffect } from "react";
import axios from "axios";
import { format } from "date-fns";
import {
  Search,
  Download,
  Trash2,
  UserCheck,
  Upload,
  FileText,
  ChevronLeft,
  ChevronRight,
  X,
  RotateCcw,
} from "lucide-react";

interface AuditLog {
  audit_id: string;
  employee_id: string;
  employee_name: string;
  action_type: string;
  action_description: string;
  date_time: string;
}

interface DeletedRecord {
  id: string;
  record_id: string;
  record_type: string;
  record_name: string;
  deleted_by_name: string;
  deleted_by_id: string;
  deleted_at: string;
}

interface Stats {
  totalLogs: number;
  deletedRecords: number;
  activeUsers: number;
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "ngrok-skip-browser-warning": "true",
    "Content-Type": "application/json",
  },
});

export default function AuditLogs() {
  // State Management
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalLogs: 0,
    deletedRecords: 0,
    activeUsers: 0,
  });
  const [activeTab, setActiveTab] = useState("Activity Logs");
  const [search, setSearch] = useState("");
  const [actionType, setActionType] = useState("All Actions");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalLogsCount, setTotalLogsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Recovery Drawer States
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [deletedRecords, setDeletedRecords] = useState<DeletedRecord[]>([]);
  const [drawerTab, setDrawerTab] = useState("All");
  const [drawerSearch, setDrawerSearch] = useState("");

  // Helper to safely parse dates without crashing date-fns if undefined/null
  const safeFormatDate = (dateString: string, formatStr: string) => {
    try {
      if (!dateString) return "N/A";
      return format(new Date(dateString), formatStr);
    } catch (e) {
      return "N/A";
    }
  };

  // Style helper mapping icons and color classes to action types
  const getActionStyles = (type: string) => {
    const lowerType = type ? type.toLowerCase() : "";
    if (lowerType.includes("delete") || lowerType.includes("remove")) {
      return {
        bg: "bg-red-50 text-red-700 border-red-100",
        dotBg: "bg-red-500",
        icon: <Trash2 className="w-4 h-4 text-white" />,
      };
    }
    if (
      lowerType.includes("login") ||
      lowerType.includes("logout") ||
      lowerType.includes("add") ||
      lowerType.includes("link")
    ) {
      return {
        bg: "bg-emerald-50 text-emerald-700 border-emerald-100",
        dotBg: "bg-emerald-500",
        icon: <UserCheck className="w-4 h-4 text-white" />,
      };
    }
    if (lowerType.includes("upload")) {
      return {
        bg: "bg-blue-50 text-blue-700 border-blue-100",
        dotBg: "bg-blue-500",
        icon: <Upload className="w-4 h-4 text-white" />,
      };
    }
    return {
      bg: "bg-amber-50 text-amber-700 border-amber-100",
      dotBg: "bg-amber-500",
      icon: <FileText className="w-4 h-4 text-white" />,
    };
  };

  // Fetch core table logs & calculations
  const fetchLogsData = async () => {
    setLoading(true);
    try {
      const [logsRes, statsRes] = await Promise.all([
        api.get(`${API_BASE_URL}/audit-logs`, {
          params: {
            page: currentPage,
            search,
            action_type: actionType,
            tab: activeTab,
          },
        }),
        api.get(`${API_BASE_URL}/audit-logs/summary-stats`),
      ]);

      setLogs(logsRes.data.logs || []);
      setTotalPages(logsRes.data.pagination?.totalPages || 1);
      setTotalLogsCount(logsRes.data.pagination?.totalLogs || 0);
      setStats(statsRes.data);
    } catch (err) {
      console.error("Error collecting system log adjustments:", err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch items inside soft-delete drawer
  const fetchDeletedRecords = async () => {
    try {
      const res = await api.get(`${API_BASE_URL}/audit-logs/deleted-records`, {
        params: { category: drawerTab, search: drawerSearch },
      });
      setDeletedRecords(res.data || []);
    } catch (err) {
      console.error("Error sourcing deleted archives:", err);
    }
  };

  useEffect(() => {
    fetchLogsData();
  }, [currentPage, activeTab, actionType, search]);

  useEffect(() => {
    if (isDrawerOpen) fetchDeletedRecords();
  }, [isDrawerOpen, drawerTab, drawerSearch]);

  const handleRestore = async (record_id: string, record_type: string) => {
    if (
      !confirm(`Are you sure you want to restore this ${record_type} record?`)
    )
      return;
    try {
      await api.post(`${API_BASE_URL}/audit-logs/restore`, {
        record_id,
        record_type,
      });
      fetchDeletedRecords();
      fetchLogsData();
    } catch (err) {
      alert("Could not restore the record. Please try again.");
    }
  };

  const exportCurrentPageCsv = () => {
    const columns = ["Date", "Actor", "Actor ID", "Action", "Details"];
    const escapeCsv = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = logs.map((log) => [
      safeFormatDate(log.date_time, "yyyy-MM-dd HH:mm:ss"),
      log.employee_name,
      log.employee_id,
      log.action_type,
      log.action_description,
    ]);
    const csv = [columns, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `audit-logs-page-${currentPage}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="nhw-page min-h-full space-y-5 relative overflow-x-hidden">
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
        <div>
          <h1 className="text-[30px] leading-9 font-serif font-bold text-[#313c34]">Logs &amp; Audit Trail</h1>
          <p className="text-sm text-[#66736A] mt-1">Review staff and system changes across client, plot, payment, and account records.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setIsDrawerOpen(true)}
            className="h-10 px-4 rounded-xl border border-[#DCE4DD] bg-white text-[#4A5D4E] text-xs font-semibold hover:bg-[#F5F8F5] transition"
          >
            <Trash2 className="inline-block w-3.5 h-3.5 mr-2" />Deleted Records ({stats.deletedRecords})
          </button>
          <button
            onClick={exportCurrentPageCsv}
            disabled={logs.length === 0}
            className="h-10 px-4 rounded-xl bg-[#4A5D4E] text-white text-xs font-semibold hover:bg-[#3B4B3E] disabled:opacity-40 transition"
          >
            <Download className="inline-block w-3.5 h-3.5 mr-2" />Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-3 items-stretch xl:items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#98A39B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search actor, target, or action..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
            className="w-full h-10 text-xs pl-9 pr-4 border border-[#EAEFEA] rounded-xl focus:outline-none focus:border-[#8A9B8E] bg-white"
          />
        </div>
        <select
          value={actionType}
          onChange={(e) => { setActionType(e.target.value); setCurrentPage(1); }}
          className="h-10 min-w-[150px] px-3 border border-[#EAEFEA] rounded-xl text-xs text-[#526157] bg-white"
        >
          <option>All Actions</option>
          <option value="CLIENT_REGISTERED">Client Registered</option>
          <option value="PAYMENT_RECORDED">Payment Recorded</option>
          <option value="PLOT_STATUS_UPDATED">Plot Status Updated</option>
          <option value="CLIENT_UPDATED">Client Updated</option>
        </select>
        <select
          value={activeTab}
          onChange={(e) => { setActiveTab(e.target.value); setCurrentPage(1); }}
          className="h-10 min-w-[150px] px-3 border border-[#EAEFEA] rounded-xl text-xs text-[#526157] bg-white"
        >
          <option>Activity Logs</option>
          <option>System Events</option>
        </select>
        <div className="text-[10px] text-[#829087] font-medium whitespace-nowrap xl:ml-auto">
          {totalLogsCount.toLocaleString()} activity records
        </div>
      </div>

      <div className="bg-white border border-[#EAEFEA] rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap">
            <thead className="bg-[#F3F5F2] border-b border-[#EAEFEA]">
              <tr>
                { ["Date", "Actor / Role", "Action", "Target / Details", "Amount", "Result"].map((heading) => (
                  <th key={heading} className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-[#65736A]">{heading}</th>
                )) }
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1ED]">
              {loading ? (
                <tr><td colSpan={6} className="py-12 text-center text-sm text-[#87938A]">Loading activity records…</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center text-sm text-[#87938A]">No activity records matched your filters.</td></tr>
              ) : logs.map((log) => {
                const actionStyle = getActionStyles(log.action_type);
                return (
                  <tr key={log.audit_id} className="hover:bg-[#FAFBF9] transition-colors">
                    <td className="px-4 py-4 text-xs text-[#526157]">{safeFormatDate(log.date_time, "MM/dd/yyyy")}</td>
                    <td className="px-4 py-4">
                      <p className="text-xs font-semibold text-[#313C34]">{log.employee_name || "System"}</p>
                      <p className="text-[10px] text-[#8A958D] mt-0.5">{log.employee_id || "System"}</p>
                    </td>
                    <td className="px-4 py-4"><span className={`inline-flex px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wide border ${actionStyle.bg}`}>{log.action_type?.replace(/_/g, " ") || "Activity"}</span></td>
                    <td className="px-4 py-4 text-xs text-[#526157] max-w-[420px] whitespace-normal">{log.action_description}</td>
                    <td className="px-4 py-4 text-xs text-[#87938A]">—</td>
                    <td className="px-4 py-4"><span className="text-[10px] font-semibold text-[#4A6A53]">Logged</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="border-t border-[#EAEFEA] p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7B877F]">
          <div>Showing <span className="font-semibold text-[#46544A]">{totalLogsCount === 0 ? 0 : (currentPage - 1) * 10 + 1}–{Math.min(currentPage * 10, totalLogsCount)}</span> of <span className="font-semibold text-[#46544A]">{totalLogsCount}</span> activity records</div>
          <div className="flex items-center gap-2">
            <button disabled={currentPage === 1} onClick={() => setCurrentPage((page) => page - 1)} className="p-2 rounded-lg border border-[#EAEFEA] hover:bg-[#F7F9F6] disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
            <span className="px-2 font-semibold text-[#46544A]">Page {currentPage} of {totalPages}</span>
            <button disabled={currentPage === totalPages} onClick={() => setCurrentPage((page) => page + 1)} className="p-2 rounded-lg border border-[#EAEFEA] hover:bg-[#F7F9F6] disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>
      </div>

      {/* Recovery Drawer */}
      <div
        className={`fixed inset-y-0 right-0 w-full sm:w-[450px] bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out border-l border-slate-200 flex flex-col ${
          isDrawerOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Drawer Heading */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center">
              <Trash2 className="w-4 h-4 text-amber-700" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Deleted Records
              </h2>
              <p className="text-xs text-slate-400">
                Recover soft-deleted data elements.
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsDrawerOpen(false)}
            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub Category*/}
        <div className="px-4 pt-3 border-b border-slate-100 flex gap-4 text-xs font-bold text-slate-400">
          {["All", "Files", "Clients", "Contacts"].map((tab) => (
            <button
              key={tab}
              onClick={() => setDrawerTab(tab)}
              className={`pb-2 relative ${drawerTab === tab ? "text-slate-800" : "hover:text-slate-600"}`}
            >
              {tab}
              {drawerTab === tab && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-800" />
              )}
            </button>
          ))}
        </div>

        {/* Isolated Drawer */}
        <div className="p-4 border-b border-slate-100">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search deleted records..."
              value={drawerSearch}
              onChange={(e) => setDrawerSearch(e.target.value)}
              className="w-full text-xs pl-9 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:bg-white bg-slate-50"
            />
          </div>
        </div>

        {/* Dynamic Populated Scroll */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
          {deletedRecords.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 font-medium">
              No files currently staged for removal in this scope.
            </div>
          ) : (
            deletedRecords.map((rec) => (
              <div
                key={rec.id}
                className="p-3 flex items-center justify-between hover:bg-slate-50 rounded-xl transition"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center border border-slate-200 mt-0.5">
                    <FileText className="w-4 h-4 text-slate-500" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-700">
                      {rec.record_name}{" "}
                      <span className="font-normal text-slate-400">
                        ({rec.record_id})
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Deleted by:{" "}
                      <span className="text-slate-600 font-medium">
                        {rec.deleted_by_name}
                      </span>
                    </p>
                    <span className="text-[10px] bg-slate-100 text-slate-400 px-1.5 py-0.2 rounded font-mono font-bold mt-1 inline-block">
                      {rec.deleted_by_id}
                    </span>
                  </div>
                </div>

                <div className="text-right flex flex-col items-end gap-2">
                  <span className="text-[10px] text-slate-400 font-medium">
                    {safeFormatDate(rec.deleted_at, "MMM dd, yyyy")}
                    <br />
                    {safeFormatDate(rec.deleted_at, "hh:mm a")}
                  </span>
                  <button
                    onClick={() =>
                      handleRestore(rec.record_id, rec.record_type)
                    }
                    className="text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 border border-emerald-200 rounded-lg flex items-center gap-1 transition shadow-sm"
                  >
                    <RotateCcw className="w-3 h-3" /> Restore
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
