import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Plus, TrendingUp, X, ChevronLeft, ChevronRight } from "lucide-react";

import AddPlot from "../../components/forms/AddPlots";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "ngrok-skip-browser-warning": "true",
    "Content-Type": "application/json",
  },
});

const PLOTS_PER_PAGE = 10;

export default function PlotsPage() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("All Types");
  const [statusFilter, setStatusFilter] = useState("All Statuses");

  const userRole = localStorage.getItem("userRole") || "Staff";
  const isAdmin = userRole === "Admin";
  const employeeId = localStorage.getItem("employee_id");

  const [bulkData, setBulkData] = useState({
    plot_type: "Lawn Lot",
    new_price: 0,
    employee_id: employeeId,
  });

  const {
    data: plots,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["plots"],
    queryFn: async () => {
      const res = await api.get(`${API_BASE_URL}/plots`);
      return res.data;
    },
  });

  const handleBulkUpdate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !confirm(
        `Are you sure you want to change ALL Available ${bulkData.plot_type}s to ₱${bulkData.new_price}?`,
      )
    ) {
      return;
    }

    try {
      const res = await api.put(`${API_BASE_URL}/plots/bulk-price`, bulkData);
      alert(`${res.data.message} (${res.data.plots_affected} plots changed)`);
      refetch();
    } catch (error) {
      alert("Error updating prices.");
    }
  };

  if (isLoading) {
    return <div className="p-8 text-gray-500 text-sm">Loading plots...</div>;
  }

  const filteredPlots = (plots ?? []).filter((plot: any) => {
    const search = searchTerm.trim().toLowerCase();
    const matchesSearch = !search ||
      [plot.plot_id, plot.block, plot.lot, plot.plot_type].some((value) => String(value ?? "").toLowerCase().includes(search));
    const matchesType = typeFilter === "All Types" || plot.plot_type === typeFilter;
    const matchesStatus = statusFilter === "All Statuses" || plot.status === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });
  const totalPlots = filteredPlots.length;
  const totalPages = Math.max(1, Math.ceil(totalPlots / PLOTS_PER_PAGE));
  const paginatedPlots = filteredPlots.slice((page - 1) * PLOTS_PER_PAGE, page * PLOTS_PER_PAGE);

  return (
    <div className="nhw-page min-h-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-[30px] leading-9 font-serif font-bold text-[#313c34]">
            Cemetery Plots Management
          </h1>
          <p className="text-gray-500 mt-1">
            Manage blocks, lots, and pricing.
          </p>
        </div>

        <button
          onClick={() => setIsDrawerOpen(true)}
          className="bg-[#4A5D4E] hover:bg-[#3B4B3E] text-white px-5 py-3 rounded-xl flex items-center gap-2 transition shadow-sm"
        >
          <Plus className="h-4 w-4" />
          {isAdmin ? "Add Single Plot" : "Request Plot Addition"}
        </button>
      </div>

      {/* Bulk Price Update — Admin only */}
      {isAdmin && (
        <div className="bg-white p-5 md:p-6 rounded-2xl shadow-sm border border-[#EAEFEA]">
          <div className="flex items-center gap-2 mb-5">
            <TrendingUp className="h-5 w-5 text-[#4a5a4a]" />
            <h2 className="text-base font-bold text-[#313c34]">
              Bulk Price Update
            </h2>
          </div>

          <form
            onSubmit={handleBulkUpdate}
            className="flex flex-col md:flex-row gap-4"
          >
            <select
              className="border border-gray-200 rounded-lg px-4 py-3 bg-white focus:outline-none focus:ring-1 focus:ring-[#4a5a4a] focus:border-[#4a5a4a]"
              value={bulkData.plot_type}
              onChange={(e) =>
                setBulkData({ ...bulkData, plot_type: e.target.value })
              }
            >
              <option value="Lawn Type">Lawn Type</option>
              <option value="Kennedy Type">Kennedy Type</option>
              <option value="Family Type">Family Type</option>
              <option value="Mausoleum">Mausoleum</option>
              <option value="Mini Mausoleum">Mini Mausoleum</option>
            </select>

            <input
              type="number"
              placeholder="New Price (₱)"
              className="border border-gray-200 rounded-lg px-4 py-3 w-full md:w-48 focus:outline-none focus:ring-1 focus:ring-[#4a5a4a] focus:border-[#4a5a4a]"
              value={bulkData.new_price || ""}
              onChange={(e) =>
                setBulkData({
                  ...bulkData,
                  new_price: parseFloat(e.target.value) || 0,
                })
              }
              required
            />

            <button
              type="submit"
              className="bg-amber-500 hover:bg-amber-600 text-white px-6 py-3 rounded-lg font-medium transition"
            >
              Apply Changes
            </button>
          </form>
        </div>
      )}

      {/* Plot Table */}
      <div className="bg-white border border-[#EAEFEA] rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAEFEA] bg-white flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#313c34]">Plots</h2>
          <div className="flex flex-col sm:flex-row flex-wrap gap-2">
            <input value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }} placeholder="Search block, lot, or plot type..." className="h-9 min-w-[220px] px-3 text-xs border border-[#EAEFEA] rounded-lg" />
            <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} className="h-9 px-3 text-xs border border-[#EAEFEA] rounded-lg bg-white">
              <option>All Types</option><option>Lawn Type</option><option>Kennedy Type</option><option>Family Type</option><option>Mausoleum</option><option>Mini Mausoleum</option>
            </select>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="h-9 px-3 text-xs border border-[#EAEFEA] rounded-lg bg-white">
              <option>All Statuses</option><option>Available</option><option>Occupied</option><option>Reserved</option><option>Sold</option>
            </select>
          </div>
          <span className="text-[10px] text-[#829087] font-semibold whitespace-nowrap">{totalPlots} TOTAL</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap">
            <thead className="bg-[#F3F5F2] border-b border-[#EAEFEA]">
              <tr>
                <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-[#65736A]">
                  Plot ID
                </th>
                <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-[#65736A]">
                  Block / Lot
                </th>
                <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-[#65736A]">
                  Type
                </th>
                <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-[#65736A]">
                  Base Price
                </th>
                <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-[#65736A]">
                  Status
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {paginatedPlots.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-10 text-center text-gray-400"
                  >
                    No Plots Found.
                  </td>
                </tr>
              )}

              {paginatedPlots.map((plot: any) => (
                <tr key={plot.plot_id} className="hover:bg-[#F8FAF7] transition border-b border-[#EEF1ED]">
                  <td className="px-6 py-4 font-mono font-semibold text-[#4A5D4E] text-xs">
                    {plot.plot_id}
                  </td>
                  <td className="px-6 py-4 text-[#4B5B50] text-xs">
                    Block {plot.block} - Lot {plot.lot}
                  </td>
                  <td className="px-6 py-4 text-[#4B5B50] text-xs">{plot.plot_type}</td>
                  <td className="px-6 py-4 font-semibold text-[#303B33] text-xs">
                    ₱{Number(plot.price).toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        plot.status === "Available"
                          ? "bg-green-100 text-green-700"
                          : plot.status === "Sold"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {plot.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        {totalPlots > 0 && (
          <div className="px-6 py-3 border-t border-[#EAEFEA] flex items-center justify-between bg-[#FAFBF9]">
            <p className="text-[11px] text-gray-400 font-medium">
              Showing{" "}
              <span className="font-bold text-gray-600">
                {(page - 1) * PLOTS_PER_PAGE + 1}–
                {Math.min(page * PLOTS_PER_PAGE, totalPlots)}
              </span>{" "}
              of <span className="font-bold text-gray-600">{totalPlots}</span>
            </p>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-gray-500"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                <button
                  key={pg}
                  onClick={() => setPage(pg)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-colors ${
                    pg === page
                      ? "bg-[#4a5a4a] text-white"
                      : "text-gray-500 hover:bg-gray-100"
                  }`}
                >
                  {pg}
                </button>
              ))}

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-gray-500"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Request Plot Drawer */}
      {isDrawerOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-40 transition-opacity"
            onClick={() => setIsDrawerOpen(false)}
          />

          <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white shadow-2xl overflow-y-auto border-l border-gray-100">
            <div className="flex justify-between items-center px-6 py-5 border-b border-gray-100 bg-[#faf8f5]">
              <h2 className="text-xl font-bold text-[#1e293b]">
                {isAdmin ? "Add New Plot" : "Request Plot Addition"}
              </h2>
              <button
                onClick={() => setIsDrawerOpen(false)}
                className="text-gray-400 hover:text-red-500 transition"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="p-6">
              <AddPlot />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
