import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Check, Loader2, ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Hooks & Child Components
import { useAddress } from "../../hooks/useAddress";
import AddTransaction from "./AddTransaction";
import AddContactPerson from "./AddContactPerson";
import AddCoPurchaser from "./AddCoPurchaser";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

interface MegaFormProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  initialClientId?: string;
}

const STEPS = [
  { id: 1, title: "Client", description: "Registration" },
  { id: 2, title: "Transaction", description: "Ledger Setup" },
  { id: 3, title: "Contact", description: "Primary Contact" },
  { id: 4, title: "Co-Purchaser", description: "Optional" },
  { id: 5, title: "Review", description: "Confirm" },
];

const formatPeso = (value: unknown) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);

export default function MegaForm({ isOpen, setIsOpen, initialClientId }: MegaFormProps) {
  const queryClient = useQueryClient();
  const currentEncoderId = localStorage.getItem("employee_id") || "";

  const [currentStep, setCurrentStep] = useState(initialClientId ? 2 : 1);
  const [clientId, setClientId] = useState<string | null>(initialClientId || null);
  const [createdTransactions, setCreatedTransactions] = useState<any[]>([]);

  const [clientMode, setClientMode] = useState<"new" | "existing">(
    initialClientId ? "existing" : "new",
  );
  const [existingClientId, setExistingClientId] = useState(initialClientId || "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [selectedProvince, setSelectedProvince] = useState<string>("");
  const [selectedCity, setSelectedCity] = useState<string>("");
  const [selectedBarangay, setSelectedBarangay] = useState<string>("");
  const { provinces, cities, barangays } = useAddress(
    selectedProvince,
    selectedCity,
    selectedBarangay,
  );

  const [clientData, setClientData] = useState({
    first_name: "",
    last_name: "",
    middle_name: "",
    birthdate: "",
    civil_status: "",
    contact_number: "",
    prepared_by: currentEncoderId,
    no_middle_name: false,
    street_address: "",
    zip_code: "",
  });

  // Fetch Employees and Existing Clients
  const { data: employees = [], isLoading: isLoadingEmployees } = useQuery({
    queryKey: ["employees"],
    queryFn: async () => {
      const res = await api.get(`/employees`);
      return res.data;
    },
  });

  const { data: clients = [], isLoading: isLoadingClients } = useQuery({
    queryKey: ["clients"],
    queryFn: async () => {
      const res = await api.get(`/clients`);
      return res.data;
    },
  });

  const reviewTransactionId = createdTransactions[0]?.transaction_id || "";
  const { data: reviewTransaction, isLoading: isLoadingReviewTransaction, isError: isReviewTransactionError } = useQuery({
    queryKey: ["pafReviewTransaction", reviewTransactionId],
    queryFn: async () => {
      const res = await api.get(`/transactions/${encodeURIComponent(reviewTransactionId)}`);
      return res.data;
    },
    enabled: isOpen && currentStep === 5 && Boolean(reviewTransactionId),
  });
  const reviewClient = clients.find((client: any) => client.client_id === clientId);

  // Resetter
  const resetForm = () => {
    setCurrentStep(1);
    setClientId(null);
    setCreatedTransactions([]);
    setClientMode("new");
    setExistingClientId("");
    setErrors({});
    setClientData({
      first_name: "",
      last_name: "",
      middle_name: "",
      birthdate: "",
      civil_status: "",
      contact_number: "",
      prepared_by: currentEncoderId,
      no_middle_name: false,
      street_address: "",
      zip_code: "",
    });
    setSelectedProvince("");
    setSelectedCity("");
    setSelectedBarangay("");
    setIsOpen(false);
  };

  // Validation and Formatting
  const handleContactChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let cleaned = e.target.value.replace(/[^\d+]/g, "");
    if (!cleaned.startsWith("+63")) {
      const digits = cleaned.replace(/\D/g, "");
      if (digits.startsWith("63")) cleaned = "+" + digits;
      else if (digits.startsWith("0")) cleaned = "+63" + digits.substring(1);
      else if (digits.length > 0) cleaned = "+63" + digits;
    }
    if (cleaned.length > 13) cleaned = cleaned.substring(0, 13);

    setClientData({ ...clientData, contact_number: cleaned });
    if (errors.contact_number)
      setErrors((prev) => ({ ...prev, contact_number: "" }));
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setClientData({ ...clientData, [field]: value });
    if (errors[field])
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
  };

  const validateClientStep = () => {
    const newErrors: Record<string, string> = {};

    if (clientMode === "existing") {
      if (!existingClientId)
        newErrors.existingClientId = "Please select an existing client.";
      if (!clientData.prepared_by)
        newErrors.prepared_by = "Please select assisting staff.";
    } else {
      if (!clientData.first_name.trim())
        newErrors.first_name = "First name is required.";
      if (!clientData.last_name.trim())
        newErrors.last_name = "Last name is required.";

      if (!clientData.contact_number) {
        newErrors.contact_number = "Contact number is required.";
      } else if (
        clientData.contact_number.length !== 13 ||
        !clientData.contact_number.startsWith("+639")
      ) {
        newErrors.contact_number = "Must be a 13-digit PH number (+639...).";
      }

      if (!clientData.birthdate) newErrors.birthdate = "Birthdate is required.";
      if (!clientData.civil_status)
        newErrors.civil_status = "Civil status is required.";
      if (!selectedProvince) newErrors.province = "Province is required.";
      if (!selectedCity) newErrors.city = "City is required.";
      if (!selectedBarangay) newErrors.barangay = "Barangay is required.";
      if (!String(clientData.street_address || "").trim()) newErrors.street_address = "Street / house number is required.";
      if (!String(clientData.zip_code || "").trim()) newErrors.zip_code = "ZIP code is required.";
      if (!clientData.prepared_by)
        newErrors.prepared_by = "Please select assisting staff.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Add Client Mutation
  const addClientMutation = useMutation({
    mutationFn: async () => {
      const currentYear = new Date().getFullYear().toString().slice(-2);
      const randomNumbers = Math.floor(10000 + Math.random() * 90000);
      const generatedClientId = `${currentYear}-${randomNumbers}`;

      const provName =
        provinces?.find((p: any) => p.code === selectedProvince)?.name || "";
      const cityName =
        cities?.find((c: any) => c.code === selectedCity)?.name || "";
      const brgyName =
        barangays?.find((b: any) => b.code === selectedBarangay)?.name || "";

      const payload = {
        client_id: generatedClientId,
        ...clientData,
        province: provName,
        city: cityName,
        barangay: brgyName,
        created_at: new Date().toISOString(),
        employee_id: currentEncoderId,
      };

      const res = await api.post(`/clients`, payload);
      return { ...res.data, client_id: generatedClientId };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      toast.success("Client Registered", {
        description: "Proceeding to transaction setup.",
      });
      setClientId(data.client_id);
      setCurrentStep(2);
    },
    onError: () => toast.error("Failed to register client."),
  });

  const handleClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateClientStep()) {
      toast.error("Please fill in all required fields correctly.");
      return;
    }

    if (clientMode === "existing") {
      setClientId(existingClientId);
      setCurrentStep(2);
    } else {
      addClientMutation.mutate();
    }
  };

  const handleNextStep = () => setCurrentStep((prev) => prev + 1);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40"
        onClick={resetForm}
      />
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-2xl bg-[#faf8f5] shadow-2xl overflow-y-auto border-l border-gray-200 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-[#EAEFEA] bg-white sticky top-0 z-20 shadow-sm">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-xl font-bold text-[#1e293b]">
                Purchase Application Form (PAF)
              </h2>
              <p className="text-[#4A5D4E]/80 text-sm font-medium mt-1">
                Complete the pipeline to assign plots and contacts.
              </p>
            </div>
            <button
              onClick={resetForm}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-400 hover:text-red-500"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="flex items-center justify-between mt-8 relative">
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-[2px] bg-gray-100 -z-10"></div>
            {STEPS.map((step) => {
              const isCompleted = currentStep > step.id;
              const isActive = currentStep === step.id;
              return (
                <div
                  key={step.id}
                  className="flex flex-col items-center bg-white px-2 z-10"
                >
                  <div
                    className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-sm",
                      isCompleted
                        ? "bg-[#4a5a4a] text-white"
                        : isActive
                          ? "border-2 border-[#4a5a4a] text-[#4a5a4a] bg-white"
                          : "border-2 border-gray-200 text-gray-400 bg-gray-50",
                    )}
                  >
                    {isCompleted ? <Check className="w-4 h-4" /> : step.id}
                  </div>
                  <p
                    className={cn(
                      "text-[10px] uppercase tracking-wider font-bold mt-2 text-center",
                      isActive ? "text-[#313c34]" : "text-gray-400",
                    )}
                  >
                    {step.title}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="p-8 flex-1">
          {/* Add Client / Select Existing One */}
          {currentStep === 1 && (
            <form
              onSubmit={handleClientSubmit}
              className="animate-in fade-in slide-in-from-right-4 duration-500 space-y-6"
            >
              {/* Mode Toggle */}
              <div className="flex bg-gray-100 p-1 rounded-lg mb-6 w-full max-w-sm">
                <button
                  type="button"
                  onClick={() => {
                    setClientMode("new");
                    setErrors({});
                  }}
                  className={cn(
                    "flex-1 py-2.5 text-xs uppercase tracking-wider font-bold rounded-md transition-all",
                    clientMode === "new"
                      ? "bg-white text-[#4a5a4a] shadow-sm"
                      : "text-gray-500 hover:text-gray-700",
                  )}
                >
                  Register New
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClientMode("existing");
                    setErrors({});
                  }}
                  className={cn(
                    "flex-1 py-2.5 text-xs uppercase tracking-wider font-bold rounded-md transition-all",
                    clientMode === "existing"
                      ? "bg-white text-[#4a5a4a] shadow-sm"
                      : "text-gray-500 hover:text-gray-700",
                  )}
                >
                  Existing Profile
                </button>
              </div>

              {clientMode === "existing" ? (
                <div className="space-y-2 bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
                  <Label>Select Client *</Label>
                  <select
                    className={cn(
                      "flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:ring-[#4a5a4a]",
                      errors.existingClientId
                        ? "border-red-500"
                        : "border-gray-200",
                    )}
                    value={existingClientId}
                    onChange={(e) => {
                      setExistingClientId(e.target.value);
                      if (errors.existingClientId)
                        setErrors((p) => ({ ...p, existingClientId: "" }));
                    }}
                    disabled={isLoadingClients}
                  >
                    <option value="">
                      {isLoadingClients
                        ? "Syncing clients..."
                        : "Search for client..."}
                    </option>
                    {clients.map((c: any) => (
                      <option key={c.client_id} value={c.client_id}>
                        {c.client_id} — {c.last_name}, {c.first_name}
                      </option>
                    ))}
                  </select>
                  {errors.existingClientId && (
                    <p className="text-xs text-red-500 font-medium">
                      {errors.existingClientId}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-4 bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>First Name *</Label>
                      <Input
                        className={errors.first_name ? "border-red-500" : ""}
                        value={clientData.first_name}
                        onChange={(e) =>
                          handleInputChange("first_name", e.target.value)
                        }
                      />
                      {errors.first_name && (
                        <p className="text-xs text-red-500 font-medium">
                          {errors.first_name}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Last Name *</Label>
                      <Input
                        className={errors.last_name ? "border-red-500" : ""}
                        value={clientData.last_name}
                        onChange={(e) =>
                          handleInputChange("last_name", e.target.value)
                        }
                      />
                      {errors.last_name && (
                        <p className="text-xs text-red-500 font-medium">
                          {errors.last_name}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Middle Name <span className="text-xs font-normal text-gray-400">(optional)</span></Label>
                      <Input
                        value={clientData.no_middle_name ? "" : clientData.middle_name}
                        disabled={clientData.no_middle_name}
                        placeholder="e.g. Reyes"
                        onChange={(e) => handleInputChange("middle_name", e.target.value)}
                      />
                      <label className="inline-flex items-center gap-2 text-xs text-[#526157]">
                        <input
                          type="checkbox"
                          checked={clientData.no_middle_name}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setClientData((previous) => ({
                              ...previous,
                              no_middle_name: checked,
                              middle_name: checked ? "" : previous.middle_name,
                            }));
                          }}
                        />
                        No middle name
                      </label>
                    </div>
                    <div className="space-y-2">
                      <Label>Contact Number *</Label>
                      <Input
                        className={cn(
                          "font-mono",
                          errors.contact_number ? "border-red-500" : "",
                        )}
                        placeholder="+639..."
                        value={clientData.contact_number}
                        onChange={handleContactChange}
                      />
                      {errors.contact_number && (
                        <p className="text-xs text-red-500 font-medium">
                          {errors.contact_number}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Birthdate *</Label>
                      <Input
                        type="date"
                        className={errors.birthdate ? "border-red-500" : ""}
                        value={clientData.birthdate}
                        onChange={(e) => handleInputChange("birthdate", e.target.value)}
                      />
                      <p className="text-[10px] text-gray-400">Select the year first, then month and day.</p>
                      {errors.birthdate && (
                        <p className="text-xs text-red-500 font-medium">
                          {errors.birthdate}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Civil Status *</Label>
                      <select
                        className={cn(
                          "flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:ring-[#4a5a4a]",
                          errors.civil_status
                            ? "border-red-500"
                            : "border-gray-200",
                        )}
                        value={clientData.civil_status}
                        onChange={(e) =>
                          handleInputChange("civil_status", e.target.value)
                        }
                      >
                        <option value="">Select Status</option>
                        <option value="Single">Single</option>
                        <option value="Married">Married</option>
                        <option value="Widowed">Widowed</option>
                      </select>
                      {errors.civil_status && (
                        <p className="text-xs text-red-500 font-medium">
                          {errors.civil_status}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>Province *</Label>
                      <select
                        className={cn(
                          "flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm",
                          errors.province
                            ? "border-red-500"
                            : "border-gray-200",
                        )}
                        value={selectedProvince}
                        onChange={(e) => {
                          setSelectedProvince(e.target.value);
                          setSelectedCity("");
                          setSelectedBarangay("");
                          if (errors.province)
                            setErrors((p) => ({ ...p, province: "" }));
                        }}
                      >
                        <option value="">Select Province</option>
                        {provinces?.map((p: any) => (
                          <option key={p.code} value={p.code}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      {errors.province && (
                        <p className="text-xs text-red-500 font-medium">
                          {errors.province}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>City/Municipality *</Label>
                      <select
                        disabled={!selectedProvince}
                        className={cn(
                          "flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm",
                          errors.city ? "border-red-500" : "border-gray-200",
                        )}
                        value={selectedCity}
                        onChange={(e) => {
                          setSelectedCity(e.target.value);
                          setSelectedBarangay("");
                          if (errors.city)
                            setErrors((p) => ({ ...p, city: "" }));
                        }}
                      >
                        <option value="">Select City</option>
                        {cities?.map((c: any) => (
                          <option key={c.code} value={c.code}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      {errors.city && (
                        <p className="text-xs text-red-500 font-medium">
                          {errors.city}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Barangay *</Label>
                      <select
                        disabled={!selectedCity}
                        className={cn(
                          "flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm",
                          errors.barangay
                            ? "border-red-500"
                            : "border-gray-200",
                        )}
                        value={selectedBarangay}
                        onChange={(e) => {
                          setSelectedBarangay(e.target.value);
                          if (errors.barangay)
                            setErrors((p) => ({ ...p, barangay: "" }));
                        }}
                      >
                        <option value="">Select Brgy</option>
                        {barangays?.map((b: any) => (
                          <option key={b.code} value={b.code}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                      {errors.barangay && (
                        <p className="text-xs text-red-500 font-medium">
                          {errors.barangay}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2 space-y-2">
                      <Label>Street / House Number *</Label>
                      <Input
                        placeholder="House no., street, subdivision"
                        className={errors.street_address ? "border-red-500" : ""}
                        value={String(clientData.street_address || "")}
                        onChange={(e) => handleInputChange("street_address", e.target.value)}
                      />
                      {errors.street_address && <p className="text-xs text-red-500">{errors.street_address}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label>ZIP Code *</Label>
                      <Input
                        placeholder="e.g. 4100"
                        inputMode="numeric"
                        value={String(clientData.zip_code || "")}
                        onChange={(e) => handleInputChange("zip_code", e.target.value.replace(/\D/g, "").slice(0, 10))}
                      />
                      {errors.zip_code && <p className="text-xs text-red-500">{errors.zip_code}</p>}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-gray-100">
                <Label className="text-sm font-semibold text-gray-700">
                  Prepared By (Assisting Staff) *
                </Label>
                <select
                  disabled={isLoadingEmployees}
                  className={cn(
                    "flex h-10 w-full rounded-md border bg-white px-3 py-2 text-sm focus:ring-[#4a5a4a] text-gray-800",
                    errors.prepared_by ? "border-red-500" : "border-gray-200",
                  )}
                  value={clientData.prepared_by}
                  onChange={(e) =>
                    handleInputChange("prepared_by", e.target.value)
                  }
                >
                  <option value="">
                    {isLoadingEmployees
                      ? "-- Syncing Employee Database... --"
                      : "-- Select Assisting Employee --"}
                  </option>
                  {employees.map((emp: any) => (
                    <option key={emp.employee_id} value={emp.employee_id}>
                      {emp.first_name} {emp.last_name} ({emp.employee_id})
                    </option>
                  ))}
                </select>
                {errors.prepared_by && (
                  <p className="text-xs text-red-500 font-medium">
                    {errors.prepared_by}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={addClientMutation.isPending}
                className="w-full bg-[#4a5a4a] text-white h-12 mt-4 shadow-sm hover:bg-[#3a4a3f]"
              >
                {addClientMutation.isPending ? (
                  <Loader2 className="animate-spin h-5 w-5" />
                ) : clientMode === "new" ? (
                  "Register Client & Continue"
                ) : (
                  "Confirm Client & Continue"
                )}
              </Button>
            </form>
          )}

          {/* Transaction */}
          {currentStep === 2 && clientId && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-500">
              <AddTransaction
                clientId={clientId}
                preparedBy={employees.find((emp: any) => emp.employee_id === clientData.prepared_by)
                  ? `${employees.find((emp: any) => emp.employee_id === clientData.prepared_by).first_name} ${employees.find((emp: any) => emp.employee_id === clientData.prepared_by).last_name}`
                  : (localStorage.getItem("userName") || "")}
                onSuccess={(txnData: any) => {
                  setCreatedTransactions([txnData]);
                  setCurrentStep(3);
                }}
              />
            </div>
          )}

          {/* Contact Person */}
          {currentStep === 3 && clientId && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-500 space-y-4">
              <div className="flex justify-between items-center bg-blue-50 p-4 rounded-xl border border-blue-100">
                <p className="text-sm text-blue-800">
                  Assign a primary Contact Person for this transaction.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleNextStep}
                  className="bg-white hover:bg-blue-50 text-blue-700 border-blue-200"
                >
                  Skip Step <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
              <AddContactPerson
                clientId={clientId}
                transactions={createdTransactions}
                onSuccess={handleNextStep}
              />
            </div>
          )}

          {/* Co-Purchaser */}
          {currentStep === 4 && clientId && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-500 space-y-4">
              <div className="flex justify-between items-center bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                <p className="text-sm text-indigo-800">
                  Co-Purchasers are optional. Skip if not applicable.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleNextStep}
                  className="bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200"
                >
                  Skip & Finish <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
              <AddCoPurchaser
                clientId={clientId}
                transactions={createdTransactions}
                onSuccess={handleNextStep}
              />
            </div>
          )}

          {/* Final PAF Review */}
          {currentStep === 5 && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-500 space-y-5 pb-4">
              <div>
                <h3 className="text-lg font-bold text-[#313c34]">Review the details before confirming this transaction.</h3>
                <p className="mt-1 text-xs text-[#68756B]">Check the client, plot, and payment information saved in the previous steps.</p>
              </div>

              {isLoadingReviewTransaction ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-[#E5EBE3] bg-white p-8 text-sm text-[#68756B]">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading transaction review…
                </div>
              ) : isReviewTransactionError || !reviewTransaction ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  Transaction details could not be loaded. Use Back to review the previous step or close and reopen the PAF.
                </div>
              ) : (
                <>
                  <section className="rounded-xl border border-[#E5EBE3] bg-white p-4 shadow-sm">
                    <h4 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[#405443]">Client &amp; Plot</h4>
                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                      <div>
                        <p className="text-[#7A867C]">Client</p>
                        <p className="mt-1 font-semibold text-[#313c34]">
                          {reviewClient
                            ? `${reviewClient.first_name} ${reviewClient.middle_name ? `${reviewClient.middle_name} ` : ""}${reviewClient.last_name}`
                            : `${clientData.first_name} ${clientData.last_name}`.trim() || clientId}
                        </p>
                        <p className="mt-0.5 text-[10px] text-[#879187]">Client ID: {clientId}</p>
                      </div>
                      <div>
                        <p className="text-[#7A867C]">Plot</p>
                        <p className="mt-1 font-semibold text-[#313c34]">{reviewTransaction.plot_id} · {reviewTransaction.plot_type || "Plot"}</p>
                      </div>
                      <div>
                        <p className="text-[#7A867C]">Plot size</p>
                        <p className="mt-1 font-semibold text-[#313c34]">{reviewTransaction.plot_size || "2.44 sqm"} · Standard size</p>
                      </div>
                      <div>
                        <p className="text-[#7A867C]">Transaction reference</p>
                        <p className="mt-1 font-semibold text-[#313c34]">{reviewTransaction.professional_receipt || "—"} / {reviewTransaction.sales_invoice || "—"}</p>
                      </div>
                    </div>
                  </section>

                  <section className="rounded-xl border border-[#E5EBE3] bg-white p-4 shadow-sm">
                    <h4 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[#405443]">Payment Summary</h4>
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Contract price</span><strong className="text-[#313c34]">{formatPeso(reviewTransaction.plot_price)}</strong></div>
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Spot discount</span><strong className="text-right text-amber-700">Eligibility pending confirmation</strong></div>
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Downpayment</span><strong className="text-[#313c34]">{formatPeso(reviewTransaction.downpayment)}</strong></div>
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Balance after downpayment</span><strong className="text-[#313c34]">{formatPeso(reviewTransaction.remaining_balance)}</strong></div>
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Interest method</span><strong className="text-amber-700">Pending confirmation</strong></div>
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Interest rate</span><strong className="text-amber-700">Pending confirmation</strong></div>
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Total interest</span><strong className="text-amber-700">To be calculated</strong></div>
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Total payable</span><strong className="text-amber-700">To be calculated</strong></div>
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Monthly amortization</span><strong className="text-amber-700">To be calculated</strong></div>
                      <div className="flex items-center justify-between gap-3"><span className="text-[#68756B]">Payment term / schedule</span><strong className="text-[#313c34]">{Number(reviewTransaction.years_to_pay || 1)} {Number(reviewTransaction.years_to_pay || 1) === 1 ? "Year" : "Years"} · {Number(reviewTransaction.years_to_pay || 1) * 12} monthly installments</strong></div>
                    </div>
                  </section>

                  <section className="rounded-xl border border-[#E8D9B8] bg-[#FBF6EA] p-4">
                    <h4 className="text-[10px] font-bold uppercase tracking-wide text-[#8A6221]">Terms to Confirm</h4>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#796747]">
                      Interest method, rate basis, late penalties, and spot-discount eligibility must be approved before final figures are quoted. Values marked pending are not final.
                    </p>
                  </section>
                </>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-[#E7ECE5] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCurrentStep(4)}
                  className="border-[#D8E1D7] text-[#526157]"
                >
                  Back
                </Button>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.print()}
                    disabled={!reviewTransaction}
                    className="border-[#D8E1D7] text-[#405443]"
                  >
                    Preview Agreement
                  </Button>
                  <Button
                    type="button"
                    disabled
                    title="Final confirmation is disabled until the payment terms are approved."
                    className="bg-[#D9E0D9] text-[#788278]"
                  >
                    Confirm after approval
                  </Button>
                </div>
              </div>
              <p className="text-center text-[10px] text-[#859087]">
                Your client and transaction records are saved. Final financial confirmation remains pending approval.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
