import { useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Loader2, Receipt, Search } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

type PaymentMatch = {
  transaction_id: string;
  client_id: string;
  client_name: string;
  contact_number: string;
  professional_receipt: string;
  sales_invoice: string;
  plot_id?: string | null;
  transaction_kind?: string;
  plot_type?: string | null;
  block?: string | number;
  lot?: string | number;
  remaining_balance: number | string;
  status: string;
};

interface RecordPaymentLookupModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  initialTransactionId?: string;
}

function todayLocal() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatPeso(value: number | string) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export default function RecordPaymentLookupModal({
  isOpen,
  onOpenChange,
  initialTransactionId = "",
}: RecordPaymentLookupModalProps) {
  const queryClient = useQueryClient();
  const [searchOverride, setSearchOverride] = useState<{ seed: string; value: string } | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<PaymentMatch | null>(null);
  const searchSeed = `${isOpen}:${initialTransactionId}`;
  const searchTerm = searchOverride?.seed === searchSeed
    ? searchOverride.value
    : (isOpen ? initialTransactionId : "");
  const updateSearchTerm = (value: string) => {
    setSearchOverride({ seed: searchSeed, value });
  };
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayLocal());

  const { data: matches = [], isFetching, isError } = useQuery<PaymentMatch[]>({
    queryKey: ["paymentLookup", searchTerm.trim()],
    queryFn: async () => {
      const response = await api.get(
        `/payments/lookup?q=${encodeURIComponent(searchTerm.trim())}`,
      );
      return response.data;
    },
    enabled: isOpen && searchTerm.trim().length >= 2 && !selectedMatch,
    staleTime: 10_000,
  });

  // An overdue-card launch derives its selected transaction directly from the
  // lookup result; no extra state synchronization or duplicate selection is needed.
  const suggestedMatch = initialTransactionId && searchTerm.trim() === initialTransactionId
    ? matches.find((match) => match.transaction_id === initialTransactionId)
    : undefined;
  const activeMatch = selectedMatch || suggestedMatch || null;

  const paymentMutation = useMutation({
    mutationFn: async () => {
      if (!activeMatch) throw new Error("Select a transaction first.");
      const amountPaid = Number(amount);
      const balance = Number(activeMatch.remaining_balance);
      if (!Number.isFinite(amountPaid) || amountPaid <= 0) {
        throw new Error("Enter a payment amount greater than zero.");
      }
      if (amountPaid > balance) {
        throw new Error(`Amount cannot exceed the balance of ${formatPeso(balance)}.`);
      }
      if (!paymentMethod) throw new Error("Select a payment method.");
      if (!referenceNumber.trim()) {
        throw new Error("Official receipt / reference number is required.");
      }
      if (!paymentDate) throw new Error("Payment date is required.");

      const response = await api.post("/payments", {
        transaction_id: activeMatch.transaction_id,
        amount_paid: amountPaid,
        payment_method: paymentMethod,
        reference_number: referenceNumber.trim(),
        payment_date: paymentDate,
        recorded_by: localStorage.getItem("userName") || "System User",
        employee_id: localStorage.getItem("employee_id") || null,
      });
      return response.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      toast.success("Payment recorded successfully.");
      resetAndClose();
    },
    onError: (error: unknown) => {
      const message = axios.isAxiosError<{ error?: string }>(error)
        ? error.response?.data?.error
        : error instanceof Error
          ? error.message
          : undefined;
      toast.error(message || "Unable to record payment.");
    },
  });

  const resetAndClose = () => {
    setSearchOverride(null);
    setSelectedMatch(null);
    setAmount("");
    setPaymentMethod("Cash");
    setReferenceNumber("");
    setPaymentDate(todayLocal());
    onOpenChange(false);
  };

  const chooseMatch = (match: PaymentMatch) => {
    setSelectedMatch(match);
    setAmount("");
  };

  const selectedBalance = Number(activeMatch?.remaining_balance) || 0;
  const projectedBalance = Math.max(0, selectedBalance - (Number(amount) || 0));

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => (open ? onOpenChange(true) : resetAndClose())}
    >
      <DialogContent className="w-full sm:max-w-[464px] rounded-2xl border border-[#E6EBE5] bg-white p-5 sm:p-6 shadow-2xl">
        <DialogHeader className="space-y-1 pr-6 text-left">
          <DialogTitle className="text-xl font-bold text-[#313c34]">
            Record Payment
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-[#68756B]">
            Find the client or transaction first. Review the selected balance before entering a payment.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#819084]" />
            <input
              value={searchTerm}
              onChange={(event) => {
                updateSearchTerm(event.target.value);
                setSelectedMatch(null);
              }}
              placeholder="Search PR number, SI number, or client name..."
              className="h-11 w-full rounded-lg border border-[#DDE5DD] bg-white pl-9 pr-3 text-xs outline-none transition focus:border-[#4A5D4E] focus:ring-2 focus:ring-[#4A5D4E]/10"
            />
            {isFetching && (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#4A5D4E]" />
            )}
          </div>

          {!activeMatch && searchTerm.trim().length >= 2 && (
            <div className="max-h-48 overflow-y-auto rounded-lg border border-[#E6EBE5] bg-white">
              {isFetching ? (
                <p className="p-4 text-center text-xs text-gray-500">Searching transaction records…</p>
              ) : isError ? (
                <p className="p-4 text-center text-xs text-red-600">Could not search transactions. Check the backend connection.</p>
              ) : matches.length === 0 ? (
                <p className="p-4 text-center text-xs text-gray-500">No unpaid transaction matches found.</p>
              ) : (
                matches.map((match) => (
                  <button
                    key={match.transaction_id}
                    type="button"
                    onClick={() => chooseMatch(match)}
                    className="flex w-full flex-col gap-1 border-b border-[#EEF1ED] px-3 py-3 text-left last:border-b-0 hover:bg-[#F5F8F4]"
                  >
                    <span className="text-xs font-semibold text-[#313C34]">{match.client_name} · Client ID {match.client_id}</span>
                    <span className="text-[10px] text-[#68756B]">
                      {match.professional_receipt || "No PR"} / {match.sales_invoice || "No SI"} · {match.plot_id || "General transaction"}
                    </span>
                    <span className="text-[11px] font-semibold text-[#9B4A32]">Balance due: {formatPeso(match.remaining_balance)}</span>
                  </button>
                ))
              )}
            </div>
          )}

          {activeMatch && (
            <div className="rounded-lg border border-[#DCE6DA] bg-[#F4F7F2] p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#313C34]">{activeMatch.client_name} · Client ID {activeMatch.client_id}</p>
                  <p className="mt-1 text-[10px] text-[#657267]">
                    {activeMatch.professional_receipt || "No PR"} / {activeMatch.sales_invoice || "No SI"} · {activeMatch.plot_id ? `Plot ${activeMatch.plot_id}` : "General transaction"}
                  </p>
                  <p className="text-[10px] text-[#657267]">
                    {activeMatch.transaction_kind || (activeMatch.plot_id ? "Plot transaction" : "General transaction")}
                    {activeMatch.plot_id ? ` · ${activeMatch.plot_type || "Plot"}` : ""} · Transaction {activeMatch.transaction_id}
                  </p>
                </div>
                <button type="button" onClick={() => { setSelectedMatch(null); updateSearchTerm(""); setAmount(""); }} className="text-[10px] font-semibold text-[#4A5D4E] underline">Change</button>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#DCE6DA] pt-2">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#68756B]">Balance due</span>
                <span className="text-sm font-bold text-[#A34E35]">{formatPeso(selectedBalance)}</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wide text-[#526157]">Amount received *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                max={selectedBalance || undefined}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                disabled={!activeMatch || paymentMutation.isPending}
                placeholder="₱0.00"
                className="h-10 w-full rounded-md border border-[#DDE5DD] px-3 text-xs outline-none focus:border-[#4A5D4E] focus:ring-2 focus:ring-[#4A5D4E]/10 disabled:bg-gray-50"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wide text-[#526157]">Payment method *</label>
              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
                disabled={!activeMatch || paymentMutation.isPending}
                className="h-10 w-full rounded-md border border-[#DDE5DD] bg-white px-3 text-xs outline-none focus:border-[#4A5D4E] disabled:bg-gray-50"
              >
                <option value="Cash">Cash</option>
                <option value="GCash">GCash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Check">Check</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wide text-[#526157]">Official receipt / reference no. *</label>
              <input
                value={referenceNumber}
                onChange={(event) => setReferenceNumber(event.target.value)}
                disabled={!activeMatch || paymentMutation.isPending}
                placeholder="Enter PR / reference number"
                className="h-10 w-full rounded-md border border-[#DDE5DD] px-3 text-xs outline-none focus:border-[#4A5D4E] disabled:bg-gray-50"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wide text-[#526157]">Payment date *</label>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#829083]" />
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                  disabled={!activeMatch || paymentMutation.isPending}
                  className="h-10 w-full rounded-md border border-[#DDE5DD] bg-white pl-9 pr-2 text-xs outline-none focus:border-[#4A5D4E] disabled:bg-gray-50"
                />
              </div>
            </div>
          </div>

          {activeMatch && amount && Number(amount) > 0 && Number(amount) <= selectedBalance && (
            <div className="flex items-center justify-between rounded-lg bg-[#F7F8F5] px-3 py-2 text-xs">
              <span className="text-[#68756B]">Remaining balance after payment</span>
              <span className="font-bold text-[#405443]">{formatPeso(projectedBalance)}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-[#EEF1ED] pt-3">
            <button
              type="button"
              onClick={resetAndClose}
              disabled={paymentMutation.isPending}
              className="h-10 rounded-md border border-[#DDE5DD] px-4 text-xs font-semibold text-[#526157] hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!activeMatch || paymentMutation.isPending}
              onClick={() => paymentMutation.mutate()}
              className="flex h-10 items-center gap-2 rounded-md bg-[#4A5D4E] px-5 text-xs font-semibold text-white hover:bg-[#3B4B3E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {paymentMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}
              {paymentMutation.isPending ? "Saving…" : "Save Payment"}
            </button>
          </div>
          <p className="text-[10px] leading-relaxed text-[#7A867C]">
            This payment is posted to the selected general / plot transaction and updates its remaining balance.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
