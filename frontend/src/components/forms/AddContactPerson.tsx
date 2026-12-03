import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface Props {
  clientId: string;
  transactions: any[];
  onSuccess?: () => void;
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "ngrok-skip-browser-warning": "true", "Content-Type": "application/json" },
});

const RELATIONSHIP_OPTIONS = [
  "Spouse", "Child", "Parent", "Sibling", "Grandchild", "Relative",
  "Legal Representative", "Friend / Associate", "Other",
];

export default function AddContactPerson({ clientId, transactions, onSuccess }: Props) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({ transaction_id: "", first_name: "", last_name: "", relation: "", contact_number: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const selectedTransactionId = transactions.length === 1
    ? transactions[0].transaction_id
    : formData.transaction_id;

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post(`/contacts/${clientId}/contact-persons`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client", clientId] });
      toast.success("Emergency contact added successfully!");
      setFormData({ transaction_id: "", first_name: "", last_name: "", relation: "", contact_number: "" });
      setErrors({});
      onSuccess?.();
    },
    onError: (error: any) => toast.error(error.response?.data?.error || "Failed to add emergency contact."),
  });

  const update = (field: keyof typeof formData, value: string) => {
    setFormData((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: "" }));
  };

  const handlePhoneChange = (value: string) => {
    let cleaned = value.replace(/[^\d+]/g, "");
    if (!cleaned.startsWith("+63")) {
      const digits = cleaned.replace(/\D/g, "");
      if (digits.startsWith("63")) cleaned = `+${digits}`;
      else if (digits.startsWith("0")) cleaned = `+63${digits.slice(1)}`;
      else if (digits) cleaned = `+63${digits}`;
    }
    update("contact_number", cleaned.slice(0, 13));
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!selectedTransactionId) next.transaction_id = "An associated plot transaction is required.";
    if (!formData.first_name.trim()) next.first_name = "First name is required.";
    if (!formData.last_name.trim()) next.last_name = "Last name is required.";
    if (!formData.relation) next.relation = "Relationship is required.";
    if (!/^\+639\d{9}$/.test(formData.contact_number)) next.contact_number = "Use a valid Philippine mobile number (+639XXXXXXXXX).";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) {
      toast.error("Please complete the required emergency-contact details.");
      return;
    }
    mutation.mutate({
      ...formData,
      transaction_id: selectedTransactionId,
      employee_id: localStorage.getItem("employee_id") || null,
    });
  };

  const selectClass = (field: string) => `h-10 w-full rounded-md border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#4a5a4a] ${errors[field] ? "border-red-500" : "border-gray-300"}`;
  const fieldError = (field: string) => errors[field] ? <p className="text-xs text-red-500">{errors[field]}</p> : null;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Associated Plot Transaction *</Label>
        {transactions.length === 1 ? (
          <div className="rounded-md border border-[#DCE4DD] bg-[#F4F7F3] px-3 py-2.5 text-sm text-[#3D4A3D]">
            Plot {transactions[0].plot_id || "—"} · {String(transactions[0].transaction_id).slice(0, 8).toUpperCase()} <span className="ml-1 text-xs text-gray-500">(carried forward)</span>
          </div>
        ) : (
          <select className={selectClass("transaction_id")} value={formData.transaction_id} onChange={(e) => update("transaction_id", e.target.value)}>
            <option value="">Select a plot transaction</option>
            {transactions.map((txn) => <option key={txn.transaction_id} value={txn.transaction_id}>Plot {txn.plot_id || "Unassigned"} · {String(txn.transaction_id).slice(0, 8).toUpperCase()}</option>)}
          </select>
        )}
        {fieldError("transaction_id")}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5"><Label>First Name *</Label><Input placeholder="e.g. Maria" value={formData.first_name} onChange={(e) => update("first_name", e.target.value)} />{fieldError("first_name")}</div>
        <div className="space-y-1.5"><Label>Last Name *</Label><Input placeholder="e.g. Santos" value={formData.last_name} onChange={(e) => update("last_name", e.target.value)} />{fieldError("last_name")}</div>
        <div className="space-y-1.5"><Label>Relationship *</Label><select className={selectClass("relation")} value={formData.relation} onChange={(e) => update("relation", e.target.value)}><option value="">Select relationship</option>{RELATIONSHIP_OPTIONS.map((option) => <option key={option}>{option}</option>)}</select>{fieldError("relation")}</div>
        <div className="space-y-1.5"><Label>Mobile Number *</Label><Input placeholder="+63 9XX XXX XXXX" value={formData.contact_number} onChange={(e) => handlePhoneChange(e.target.value)} />{fieldError("contact_number")}</div>
      </div>
      <Button type="submit" disabled={mutation.isPending} className="w-full bg-[#4A5D4E] hover:bg-[#3b4b3e] text-white">
        {mutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Add Contact"}
      </Button>
    </form>
  );
}
