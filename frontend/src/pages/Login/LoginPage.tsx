import { useState } from "react";
import axios from "axios";
import { User, Lock, Eye, EyeOff, ShieldCheck } from "lucide-react";

// Lalaag ko kuta mukha ni Lowell
// import LoginBG from "../../assets/login-bg.png";
import LoginBG from "../../assets/login-1.jpg";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "ngrok-skip-browser-warning": "true",
    "Content-Type": "application/json",
  },
});

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetUsername, setResetUsername] = useState("");
  const [resetMobile, setResetMobile] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMessage("");
    setIsSubmittingReset(true);
    try {
      const response = await api.post(`${API_BASE_URL}/auth/password-reset-request`, {
        username: resetUsername.trim(),
        mobile_number: resetMobile.trim(),
      });
      setResetMessage(response.data.message || "Your request has been received.");
    } catch (error: unknown) {
      const message = axios.isAxiosError<{ error?: string }>(error)
        ? error.response?.data?.error
        : error instanceof Error
          ? error.message
          : undefined;
      setResetMessage(
        message || "Unable to submit your request. Please contact your administrator.",
      );
    } finally {
      setIsSubmittingReset(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const response = await api.post(`${API_BASE_URL}/auth/login`, {
        username,
        password,
      });
      // Save the JWT token returned by the backend to local Storage
      // This token will be used for authenticating future API requests to protected routes
      localStorage.setItem("token", response.data.token);
      // Saves the usersname and roles to the local storage so that we can use it
      localStorage.setItem("employee_id", response.data.user.employee_id);
      localStorage.setItem(
        "userName",
        response.data.user.display_name || response.data.user.name,
      );
      localStorage.setItem("userRole", response.data.user.role);
      // Redirect to the Landing Page after Successful login
      // Palitan nlng ni sa Dashboard pag na Implement na tultol
      window.location.href = "/dashboard";
    } catch (error: unknown) {
      // If the backend sends back a 401 (Unauthorized), show an alert.
      const message = axios.isAxiosError<{ error?: string }>(error)
        ? error.response?.data?.error
        : error instanceof Error
          ? error.message
          : undefined;
      alert(message || "Failed to login. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row font-sans bg-[#FDFCF8]">
      {/* left Side: Branding */}
      <div className="relative hidden md:flex md:w-[51.1%] bg-gray-900 items-center justify-center p-12 text-center overflow-hidden">
        {/* Background Image */}
        <div
          className="absolute inset-0 z-0 opacity-60 bg-cover bg-center"
          style={{
            backgroundImage: `url(${LoginBG})`,
          }}
        />
        {/* Gradient Overlay */}
        <div className="absolute inset-0 z-0 bg-gradient-to-b from-transparent to-[#2a332c]/80" />

        <div className="relative z-10 flex flex-col items-center mt-[-10%]">
          {/* Pa-Insert nlng ki Logo kung trip nindo */}
          {/* Insert digdi */}
          <div className="flex items-center gap-4 text-[#e2dcc8] text-sm tracking-widest mb-4">
            <span>EST.</span>
            <div className="w-8 h-[1px] bg-[#e2dcc8]"></div>
            <span>1996</span>
          </div>

          <h1 className="text-4xl md:text-5xl font-serif text-[#f9f8f3] tracking-wide mb-2">
            NEW HEAVEN'S WAY
          </h1>
          <h2 className="text-lg md:text-xl text-[#e2dcc8] tracking-[0.2em] uppercase mb-8">
            Memorial Garden
          </h2>

          <p className="text-[#f9f8f3] text-sm max-w-sm leading-relaxed opacity-90">
            Honoring lives. Preserving memories.
            <br />
            Serving generations with care and respect.
          </p>
        </div>
      </div>

      {/* Right Side: Login Form */}
      <div className="w-full md:flex-1 flex items-center justify-center bg-[#FDFCF8] p-6 md:p-10">
        <div className="w-full max-w-[448px]">
          <div className="text-center mb-8">
            <h2 className="text-[24px] leading-8 font-serif text-[#313c34] mb-2 font-bold">
              {showResetPassword ? "Reset Password" : "Welcome Back"}
            </h2>
            <p className="text-gray-500 text-sm">
              {showResetPassword
                ? "Enter your username and registered mobile number."
                : "Please sign in to continue to your account"}
            </p>
            <div className="flex items-center justify-center mt-6">
              <div className="w-16 h-[1px] bg-gray-300"></div>
              <svg
                className="w-4 h-4 mx-2 text-gray-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 22c4-4 4-10 0-14-4 4-4 10 0 14z" />
              </svg>
              <div className="w-16 h-[1px] bg-gray-300"></div>
            </div>
          </div>

          {showResetPassword ? (
            <form onSubmit={handleResetRequest} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">Username</label>
                <input
                  type="text"
                  autoComplete="username"
                  placeholder="Enter your username"
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-3 focus:border-[#4A5D4E] focus:outline-none focus:ring-1 focus:ring-[#4A5D4E]"
                  value={resetUsername}
                  onChange={(e) => setResetUsername(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-gray-700">Registered mobile number</label>
                <input
                  type="tel"
                  autoComplete="tel"
                  placeholder="+63 9XX XXX XXXX"
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-3 focus:border-[#4A5D4E] focus:outline-none focus:ring-1 focus:ring-[#4A5D4E]"
                  value={resetMobile}
                  onChange={(e) => setResetMobile(e.target.value)}
                  required
                />
              </div>
              <div className="rounded-lg border border-[#E2E9E1] bg-[#F4F7F2] p-3 text-xs text-[#526157]">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wide">Reset Instructions</p>
                Requests are recorded for administrator follow-up. Automatic SMS or email delivery is not enabled until the approved recovery channel is configured.
              </div>
              {resetMessage && (
                <p role="status" className="rounded-md bg-[#F4F7F2] p-3 text-xs leading-relaxed text-[#405443]">
                  {resetMessage}
                </p>
              )}
              <button
                type="submit"
                disabled={isSubmittingReset}
                className="w-full rounded-lg bg-[#4A5D4E] py-3 font-medium text-white transition-colors hover:bg-[#3b4b3e] disabled:opacity-60"
              >
                {isSubmittingReset ? "Submitting request…" : "Request Password Reset"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetPassword(false);
                  setResetMessage("");
                }}
                className="w-full py-2 text-sm font-semibold text-[#405443] hover:underline"
              >
                ← Back to Sign In
              </button>
              <p className="text-center text-[10px] text-gray-400">Never share a password reset code with anyone.</p>
            </form>
          ) : (
            <>
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Username</label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                      <User className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      placeholder="Enter your username"
                      autoComplete="username"
                      className="w-full rounded-lg border border-gray-200 bg-transparent py-3 pl-10 pr-3 focus:border-[#4A5D4E] focus:outline-none focus:ring-1 focus:ring-[#4A5D4E]"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Password</label>
                  <div className="relative">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                      <Lock className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full rounded-lg border border-gray-200 bg-transparent py-3 pl-10 pr-10 focus:border-[#4A5D4E] focus:outline-none focus:ring-1 focus:ring-[#4A5D4E]"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  className="mt-4 w-full rounded-lg bg-[#4A5D4E] py-3 font-medium text-white transition-colors hover:bg-[#3b4b3e]"
                >
                  Sign In
                </button>
              </form>
              <button
                type="button"
                onClick={() => setShowResetPassword(true)}
                className="mt-5 w-full text-center text-sm font-semibold text-[#4A5D4E] hover:underline"
              >
                Forgot Password?
              </button>
            </>
          )}

          {/* Footer */}
          <div className="mt-8 pt-6 border-t border-gray-200 flex items-center justify-center gap-2 text-xs text-gray-500">
            <ShieldCheck className="h-4 w-4" />
            <span>Secure access. Authorized personnel only.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
