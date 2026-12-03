import { useState, useMemo, useEffect } from "react";
import axios from "axios";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Trash2,
  Pencil,
  Eye,
  Plus,
  Search,
  MoreHorizontal,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { useAddress } from "../../hooks/useAddress";

// Form Components
import MegaForm from "@/components/forms/MegaForm";
import EditClientSheet from "../../components/forms/EditClientSheet";

type Client = {
  client_id: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  birthdate: Date;
  civil_status: string;
  contact_number: string;
  province: string;
  city: string;
  barangay: string;
  registration_status?: "Complete" | "Incomplete";
};

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "ngrok-skip-browser-warning": "true",
    "Content-Type": "application/json",
  },
});

function ClientPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Custom UI
  const employeeId = localStorage.getItem("employee_id") || "EMP-001";

  // Sheet
  const [isOpen, setIsOpen] = useState(false);
  const [resumeClientId, setResumeClientId] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  // Search and filter
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCivilStatus, setFilterCivilStatus] = useState("All");

  // Table state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Address data
  const [selectedProvince, setSelectedProvince] = useState<string>("");
  const [selectedCity, setSelectedCity] = useState<string>("");
  const [selectedBarangay, setSelectedBarangay] = useState<string>("");
  const { provinces, cities, barangays } = useAddress(
    selectedProvince,
    selectedCity,
    selectedBarangay,
  );


  // Edit form
  const [editFormData, setEditFormData] = useState({
    client_id: "",
    first_name: "",
    middle_name: "",
    last_name: "",
    civil_status: "",
    contact_number: "",
    birthdate: new Date(),
    province: "",
    city: "",
    barangay: "",
    street_address: "",
    zip_code: "",
    no_middle_name: false,
  });

  // Fetch clients from the backend
  const {
    data: clients = [],
    isLoading,
    isError,
  } = useQuery<Client[]>({
    queryKey: ["clients"],
    queryFn: async () => {
      const response = await api.get(`${API_BASE_URL}/clients`);
      return response.data;
    },
  });
  // Fetch employees from the backend
  const { data: employees = [] } = useQuery({
    queryKey: ["employees"],
    queryFn: async () => {
      const response = await api.get(`${API_BASE_URL}/employees`);
      return response.data;
    },
  });


  // Edit client mutation
  const editClientMutation = useMutation({
    mutationFn: async ({
      clientId,
      formData,
    }: {
      clientId: string;
      formData: any;
    }) => {
      const userRole = localStorage.getItem("userRole");
      const currentEmployeeName =
        localStorage.getItem("userName") || "Staff Member";

      if (userRole === "Admin") {
        return api.put(`/clients/${clientId}`, formData);
      } else {
        return api.post(`/requests/stage-edit-client/${clientId}`, {
          submitter_name: currentEmployeeName,
          edit_data: formData, // Flat form object (e.g., { first_name: 'James', ... })
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client"] });
      toast.success("Action processed successfully!");
    },
    onError: () => toast.error("Failed to process update request."),
  });

  const currentEmployee = employees.find(
    (emp: any) => emp.employee_id === employeeId,
  );
  const submitterName = currentEmployee
    ? `${currentEmployee.first_name} ${currentEmployee.last_name}`
    : "Front Office Staff";

  // Delete client mutation
  const deleteClientMutation = useMutation({
    mutationFn: async (clientID: string) => {
      // ROUTE TO REQUEST QUEUE INSTEAD OF DIRECT DELETE
      return await api.post(
        `${API_BASE_URL}/requests/stage-client/${clientID}`,
        {
          submitter_name: submitterName, // Matches backend requirement
        },
      );
    },
    onSuccess: () => {
      // Invalidate client queries to keep layout uniform
      queryClient.invalidateQueries({ queryKey: ["clients"] });

      toast.success("Deletion Requested", {
        description:
          "This removal request has been sent to the Admin queue for review.",
      });
    },
    onError: (error) => {
      console.error("Error staging client deletion:", error);
      toast.error("Error", {
        description: "Could not submit deletion request.",
      });
    },
  });


  const handleEditClient = (e: React.FormEvent) => {
    e.preventDefault();
    editClientMutation.mutate({
      clientId: editFormData.client_id,
      formData: {
        ...editFormData,
        employee_id: employeeId,
        edited_by: submitterName,
        province: provinces?.find((item: any) => item.code === editFormData.province)?.name || editFormData.province,
        city: cities?.find((item: any) => item.code === editFormData.city)?.name || editFormData.city,
        barangay: barangays?.find((item: any) => item.code === editFormData.barangay)?.name || editFormData.barangay,
        middle_name: editFormData.no_middle_name ? "" : editFormData.middle_name,
      },
    });
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterCivilStatus]);

  // Filtering clients by search and status
  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
      const matchesSearch =
        client.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.last_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.client_id.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCivil =
        filterCivilStatus === "All" ||
        client.civil_status?.toLowerCase() === filterCivilStatus.toLowerCase();
      return matchesSearch && matchesCivil;
    });
  }, [clients, searchTerm, filterCivilStatus]);

  const paginatedClients = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredClients.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredClients, currentPage]);

  const totalPages = Math.ceil(filteredClients.length / itemsPerPage) || 1;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#faf8f5] text-xl font-bold text-slate-700">
        Loading cemetery records...
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#faf8f5] text-xl font-bold text-red-500">
        Error: Could not connect to the database. Is your Express server
        running?
      </div>
    );
  }

  return (
    <div className="nhw-page min-h-full space-y-6">
        {/* Header section */}
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-[30px] leading-9 font-serif font-bold text-[#313c34] mb-1">Clients</h2>
            <p className="text-gray-500 text-sm">
              Manage and view all registered cemetery clients.
            </p>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search clients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-white border-[#EAEFEA] h-11 shadow-sm rounded-xl"
            />
          </div>

          <select
            className="h-11 px-4 py-2 bg-white border border-[#EAEFEA] rounded-xl text-sm shadow-sm outline-none text-[#4B5B50] min-w-[160px]"
            value={filterCivilStatus}
            onChange={(e) => setFilterCivilStatus(e.target.value)}
          >
            <option value="All">Civil Status</option>
            <option value="Single">Single</option>
            <option value="Married">Married</option>
            <option value="Widowed">Widowed</option>
          </select>

          {/* Add client button */}
          <Button
            onClick={() => {
              setResumeClientId(null);
              setIsOpen(true);
            }}
            className="bg-[#4A5D4E] hover:bg-[#3B4B3E] text-white shadow-sm h-11 rounded-xl px-5"
          >
            <Plus className="mr-2 h-4 w-4" /> Register Client
          </Button>
        </div>

        {/* Client table */}
        <div className="bg-white rounded-2xl border border-[#EAEFEA] shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-auto max-h-[60vh]">
            <Table>
              <TableHeader className="bg-[#F3F5F2] sticky top-0 z-10 shadow-sm">
                <TableRow className="hover:bg-transparent border-b-gray-200">
                  <TableHead className="font-bold text-[#59675E] text-[10px] uppercase tracking-wider py-4 pl-6">
                    Client ID
                  </TableHead>
                  <TableHead className="font-bold text-[#59675E] text-[10px] uppercase tracking-wider py-4">
                    Name
                  </TableHead>
                  <TableHead className="font-bold text-[#59675E] text-[10px] uppercase tracking-wider py-4">
                    Contact
                  </TableHead>
                  <TableHead className="font-bold text-[#59675E] text-[10px] uppercase tracking-wider py-4">
                    Civil Status
                  </TableHead>
                  <TableHead className="font-bold text-[#59675E] text-[10px] uppercase tracking-wider py-4">
                    Registration
                  </TableHead>
                  <TableHead className="font-bold text-[#59675E] text-[10px] uppercase tracking-wider py-4 text-center pr-6 w-24">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedClients.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-32 text-center text-gray-500"
                    >
                      No clients found matching your search.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedClients.map((client) => {
                    const fullName =
                      `${client.first_name} ${client.middle_name ? client.middle_name + " " : ""}${client.last_name}`.trim();

                    return (
                      <TableRow
                        key={client.client_id}
                        className="border-b border-[#EEF1ED] hover:bg-[#F8FAF7] transition-colors"
                      >
                        <TableCell className="py-4 pl-6 text-[#526157] font-semibold text-xs">
                          {client.client_id}
                        </TableCell>

                        <TableCell className="py-4 text-[#303B33] font-semibold text-sm">
                          {fullName}
                        </TableCell>

                        <TableCell className="py-4 text-[#6B7280] text-xs">
                          {client.contact_number}
                        </TableCell>
                        <TableCell className="py-4">
                          <Badge
                            variant="outline"
                            className={cn(
                              "rounded border-none font-medium px-2.5 py-0.5",
                              client.civil_status?.toLowerCase() === "single"
                                ? "bg-[#e4ebd8] text-[#4a5a4a]"
                                : client.civil_status?.toLowerCase() ===
                                    "married"
                                  ? "bg-[#e4ebd8] text-[#4a5a4a]"
                                  : "bg-[#f0e3cc] text-[#7a6a4f]",
                            )}
                          >
                            {client.civil_status}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-4">
                          <Badge
                            variant="outline"
                            className={cn(
                              "rounded border-none px-2.5 py-1 text-[10px] font-semibold",
                              client.registration_status === "Complete"
                                ? "bg-[#E7F0E6] text-[#436449]"
                                : "bg-[#FFF2D9] text-[#8A6221]",
                            )}
                          >
                            {client.registration_status || "Incomplete"}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-4 pr-6 text-center">
                          {client.registration_status === "Incomplete" ? (
                            <Button
                              type="button"
                              variant="ghost"
                              className="h-8 px-2 text-xs font-semibold text-[#4A5D4E] hover:bg-[#F1F5EF]"
                              onClick={() => {
                                setResumeClientId(client.client_id);
                                setIsOpen(true);
                              }}
                            >
                              Resume
                            </Button>
                          ) : (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                className="h-8 w-8 p-0 text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                              >
                                <MoreHorizontal className="h-5 w-5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="bg-white border border-gray-200 rounded-md shadow-lg py-1"
                            >
                              <DropdownMenuItem
                                className="cursor-pointer text-gray-700"
                                onClick={() =>
                                  navigate(`/clients/${client.client_id}`)
                                }
                              >
                                <Eye className="mr-2 h-4 w-4" />
                                <span>View</span>
                              </DropdownMenuItem>

                              <DropdownMenuItem
                                className="cursor-pointer text-gray-700"
                                onClick={() => {
                                  setEditFormData({
                                    client_id: client.client_id,
                                    first_name: client.first_name,
                                    middle_name: client.middle_name || "",
                                    last_name: client.last_name,
                                    contact_number: client.contact_number,
                                    civil_status: client.civil_status,
                                    birthdate: client.birthdate,
                                    province: client.province,
                                    city: client.city,
                                    barangay: client.barangay,
                                    street_address: (client as any).street_address || "",
                                    zip_code: (client as any).zip_code || "",
                                    no_middle_name: !client.middle_name,
                                  });

                                  setSelectedProvince(client.province);
                                  setSelectedCity(client.city);
                                  setSelectedBarangay(client.barangay);

                                  setIsEditOpen(true);
                                }}
                              >
                                <Pencil className="mr-2 h-4 w-4" />
                                <span>Edit</span>
                              </DropdownMenuItem>

                              <DropdownMenuItem
                                className="cursor-pointer text-red-600 focus:text-red-700 focus:bg-red-50"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Are you sure you want to remove ${fullName}?`,
                                    )
                                  ) {
                                    deleteClientMutation.mutate(
                                      client.client_id,
                                    );
                                  }
                                }}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                <span>Delete</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Pagination footer */}
        <div className="flex items-center justify-between mt-6 text-sm text-gray-500">
          <span>
            Showing{" "}
            {(currentPage - 1) * itemsPerPage +
              (paginatedClients.length > 0 ? 1 : 0)}{" "}
            to {(currentPage - 1) * itemsPerPage + paginatedClients.length} of{" "}
            {filteredClients.length} entries
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="h-8 w-8 bg-white border-gray-200 text-gray-400 disabled:opacity-50"
            >
              &lt;
            </Button>
            <span className="px-3 text-gray-700 font-medium">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="h-8 w-8 bg-white border-gray-200 text-gray-400 disabled:opacity-50"
            >
              &gt;
            </Button>
          </div>
        </div>
      {/* Extracted sheets */}
      <MegaForm
        key={resumeClientId || "register-client"}
        isOpen={isOpen}
        setIsOpen={(open) => {
          setIsOpen(open);
          if (!open) setResumeClientId(null);
        }}
        initialClientId={resumeClientId || undefined}
      />

      <EditClientSheet
        isOpen={isEditOpen}
        setIsOpen={setIsEditOpen}
        editFormData={editFormData}
        setEditFormData={setEditFormData}
        handleEditClient={handleEditClient}
        provinces={provinces}
        cities={cities}
        barangays={barangays}
        selectedProvince={selectedProvince}
        setSelectedProvince={setSelectedProvince}
        selectedCity={selectedCity}
        setSelectedCity={setSelectedCity}
        selectedBarangay={selectedBarangay}
        setSelectedBarangay={setSelectedBarangay}
        isPending={editClientMutation.isPending}
      />
    </div>
  );
}

export default ClientPage;
