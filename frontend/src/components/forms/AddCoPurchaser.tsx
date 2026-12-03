import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { useAddress } from "@/hooks/useAddress";

interface Props {
  clientId: string;
  transactions: any[];
  onSuccess?: () => void;
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "ngrok-skip-browser-warning": "true", "Content-Type": "application/json" },
});

const RELATIONSHIP_OPTIONS = [
  "Spouse", "Child", "Parent", "Sibling", "Grandchild", "Relative",
  "Legal Representative", "Friend / Associate", "Other",
];

const emptyForm = {
  transaction_id: "",
  first_name: "",
  last_name: "",
  middle_name: "",
  no_middle_name: false,
  relation: "",
  birthdate: "",
  civil_status: "",
  contact_number: "",
  province: "",
  city: "",
  barangay: "",
  street_address: "",
  zip_code: "",
};

export default function AddCoPurchaser({ clientId, transactions, onSuccess }: Props) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [provinceCode, setProvinceCode] = useState("");
  const [cityCode, setCityCode] = useState("");
  const [barangayCode, setBarangayCode] = useState("");
  const { provinces = [], cities = [], barangays = [] } = useAddress(provinceCode, cityCode, barangayCode);

  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post(`/contacts/${clientId}/co-purchasers`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client", clientId] });
      toast.success("Co-purchaser added successfully!");
      setFormData(emptyForm);
      setProvinceCode(""); setCityCode(""); setBarangayCode("");
      setErrors({});
      onSuccess?.();
    },
    onError: (error: any) => toast.error(error.response?.data?.error || "Failed to add co-purchaser."),
  });

  const update = (field: keyof typeof emptyForm, value: string | boolean) => {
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

  const selectedTransactionId = transactions.length === 1
    ? transactions[0].transaction_id
    : formData.transaction_id;

  const validate = () => {
    const next: Record<string, string> = {};
    if (!selectedTransactionId) next.transaction_id = "A plot transaction is required.";
    if (!formData.first_name.trim()) next.first_name = "First name is required.";
    if (!formData.last_name.trim()) next.last_name = "Last name is required.";
    if (!formData.no_middle_name && formData.middle_name && !/^[a-zA-Z\sñÑ-]+$/.test(formData.middle_name)) next.middle_name = "Use letters only.";
    if (!formData.relation) next.relation = "Relationship is required.";
    if (!formData.birthdate) next.birthdate = "Birthdate is required.";
    if (!formData.civil_status) next.civil_status = "Civil status is required.";
    if (!/^\+639\d{9}$/.test(formData.contact_number)) next.contact_number = "Use a valid Philippine mobile number (+639XXXXXXXXX).";
    if (!formData.province) next.province = "Province is required.";
    if (!formData.city) next.city = "City / municipality is required.";
    if (!formData.barangay) next.barangay = "Barangay is required.";
    if (!formData.street_address.trim()) next.street_address = "Street / house number is required.";
    if (!formData.zip_code.trim()) next.zip_code = "ZIP code is required.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) {
      toast.error("Please complete the required co-purchaser details.");
      return;
    }
    mutation.mutate({
      ...formData,
      transaction_id: selectedTransactionId,
      middle_name: formData.no_middle_name ? "" : formData.middle_name,
      prepared_by: localStorage.getItem("userName") || "",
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
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Middle Name <span className="font-normal text-gray-400">(optional)</span></Label>
          <Input placeholder="e.g. Reyes" value={formData.no_middle_name ? "" : formData.middle_name} disabled={formData.no_middle_name} onChange={(e) => update("middle_name", e.target.value)} />
          <label className="inline-flex items-center gap-2 text-xs text-[#526157]"><input type="checkbox" checked={formData.no_middle_name} onChange={(e) => { update("no_middle_name", e.target.checked); if (e.target.checked) update("middle_name", ""); }} />No middle name</label>
          {fieldError("middle_name")}
        </div>
        <div className="space-y-1.5"><Label>Relationship *</Label><select className={selectClass("relation")} value={formData.relation} onChange={(e) => update("relation", e.target.value)}><option value="">Select relationship</option>{RELATIONSHIP_OPTIONS.map((option) => <option key={option}>{option}</option>)}</select>{fieldError("relation")}</div>
        <div className="space-y-1.5"><Label>Birthdate *</Label><Input type="date" value={formData.birthdate} onChange={(e) => update("birthdate", e.target.value)} /><p className="text-[10px] text-gray-400">Select the year first, then month and day.</p>{fieldError("birthdate")}</div>
        <div className="space-y-1.5"><Label>Civil Status *</Label><select className={selectClass("civil_status")} value={formData.civil_status} onChange={(e) => update("civil_status", e.target.value)}><option value="">Select Status</option><option>Single</option><option>Married</option><option>Widowed</option><option>Divorced</option></select>{fieldError("civil_status")}</div>
        <div className="space-y-1.5"><Label>Mobile Number *</Label><Input placeholder="+63 9XX XXX XXXX" value={formData.contact_number} onChange={(e) => handlePhoneChange(e.target.value)} />{fieldError("contact_number")}</div>
      </div>

      <div className="border-t border-gray-100 pt-4 space-y-3">
        <h3 className="text-sm font-semibold text-[#313c34]">Address Details</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1.5"><Label>Province *</Label><select className={selectClass("province")} value={provinceCode} onChange={(e) => { const code = e.target.value; setProvinceCode(code); setCityCode(""); setBarangayCode(""); update("province", provinces.find((item: any) => item.code === code)?.name || ""); update("city", ""); update("barangay", ""); }}><option value="">Select Province</option>{provinces.map((item: any) => <option key={item.code} value={item.code}>{item.name}</option>)}</select>{fieldError("province")}</div>
          <div className="space-y-1.5"><Label>City / Municipality *</Label><select className={selectClass("city")} value={cityCode} disabled={!provinceCode} onChange={(e) => { const code = e.target.value; setCityCode(code); setBarangayCode(""); update("city", cities.find((item: any) => item.code === code)?.name || ""); update("barangay", ""); }}><option value="">Select City</option>{cities.map((item: any) => <option key={item.code} value={item.code}>{item.name}</option>)}</select>{fieldError("city")}</div>
          <div className="space-y-1.5"><Label>Barangay *</Label><select className={selectClass("barangay")} value={barangayCode} disabled={!cityCode} onChange={(e) => { const code = e.target.value; setBarangayCode(code); update("barangay", barangays.find((item: any) => item.code === code)?.name || ""); }}><option value="">Select Barangay</option>{barangays.map((item: any) => <option key={item.code} value={item.code}>{item.name}</option>)}</select>{fieldError("barangay")}</div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2 space-y-1.5"><Label>Street / House Number *</Label><Input placeholder="House no., street, subdivision" value={formData.street_address} onChange={(e) => update("street_address", e.target.value)} />{fieldError("street_address")}</div>
          <div className="space-y-1.5"><Label>ZIP Code *</Label><Input inputMode="numeric" placeholder="4100" value={formData.zip_code} onChange={(e) => update("zip_code", e.target.value.replace(/\D/g, "").slice(0, 10))} />{fieldError("zip_code")}</div>
        </div>
      </div>

      <Button type="submit" disabled={mutation.isPending} className="w-full bg-[#4A5D4E] hover:bg-[#3b4b3e] text-white">
        {mutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : "Add Co-Purchaser"}
      </Button>
    </form>
  );
}
