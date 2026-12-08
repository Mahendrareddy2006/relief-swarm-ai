import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Building2, CheckCircle2, Lock, Mail, MapPin, User, X } from "lucide-react";
import { supabase, supabaseConfigError } from "../services/supabase";
import { ArrowSwap } from "./MotionPrimitives";

interface SupabaseAuthModalProps {
  initialMode?: "login" | "signup";
  onClose: () => void;
}

export function SupabaseAuthModal({
  initialMode = "login",
  onClose,
}: SupabaseAuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [fullName, setFullName] = useState("");
  const [organization, setOrganization] = useState("");
  const [operatorRole, setOperatorRole] = useState("Command Coordinator");
  const [station, setStation] = useState("Hyderabad Corridor");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!supabase) {
      setError(supabaseConfigError ?? "Supabase client is not configured.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const { error: authErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authErr) throw authErr;
        onClose();
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              organization: organization.trim() || "Emergency Logistics Network",
              operator_role: operatorRole,
              station: station.trim() || "Hyderabad Corridor",
            },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          onClose();
        } else {
          setNotice(
            "Operator account created. Please check your email inbox to confirm your address before signing in."
          );
          setMode("login");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="supabase-auth-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0d0d0c]/60 p-4 backdrop-blur-sm"
    >
      <div className="relative my-6 w-full max-w-md rounded-2xl border border-[#0d0d0c]/12 bg-white p-7 text-[#0d0d0c] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#0d0d0c]/10 pb-4">
          <div>
            <p className="elq-eyebrow">Operator Gate</p>
            <h2
              id="supabase-auth-title"
              className="mt-1.5 text-2xl font-medium tracking-[-0.025em] text-[#0d0d0c]"
            >
              {mode === "login" ? "Enter Command Center" : "Create Operator Profile"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="rounded-full p-2 text-[#737373] transition-colors hover:bg-[#f5f5f5] hover:text-[#0d0d0c]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {supabaseConfigError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">Configuration Missing</p>
              <p className="mt-0.5 text-rose-800">{supabaseConfigError}</p>
            </div>
          </div>
        )}

        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mt-5 grid grid-cols-2 gap-1 rounded-full border border-[#0d0d0c]/10 bg-[#f5f5f5] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-full py-2 text-xs font-medium transition-all ${
              mode === "login"
                ? "bg-[#0d0d0c] text-white shadow-sm"
                : "text-[#525252] hover:text-[#0d0d0c]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`rounded-full py-2 text-xs font-medium transition-all ${
              mode === "signup"
                ? "bg-[#0d0d0c] text-white shadow-sm"
                : "text-[#525252] hover:text-[#0d0d0c]"
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === "signup" && (
            <>
              <div>
                <label
                  htmlFor="sb-fullname"
                  className="block text-xs font-medium uppercase tracking-wider text-[#525252]"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-[#737373]"
                    aria-hidden="true"
                  />
                  <input
                    id="sb-fullname"
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Mahendra Reddy"
                    className="elq-input pl-10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sb-org"
                    className="block text-xs font-medium uppercase tracking-wider text-[#525252]"
                  >
                    Organization
                  </label>
                  <div className="relative">
                    <Building2
                      className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-[#737373]"
                      aria-hidden="true"
                    />
                    <input
                      id="sb-org"
                      type="text"
                      required
                      minLength={2}
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="State Relief Force"
                      className="elq-input pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="sb-role"
                    className="block text-xs font-medium uppercase tracking-wider text-[#525252]"
                  >
                    Operational Title
                  </label>
                  <select
                    id="sb-role"
                    value={operatorRole}
                    onChange={(e) => setOperatorRole(e.target.value)}
                    className="elq-input"
                  >
                    <option value="Command Coordinator">Command Coordinator</option>
                    <option value="Field Dispatcher">Field Dispatcher</option>
                    <option value="Supply Hub Officer">Supply Hub Officer</option>
                    <option value="Field Observer">Field Observer</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="sb-station"
                  className="block text-xs font-medium uppercase tracking-wider text-[#525252]"
                >
                  Assigned Station / Corridor
                </label>
                <div className="relative">
                  <MapPin
                    className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-[#737373]"
                    aria-hidden="true"
                  />
                  <input
                    id="sb-station"
                    type="text"
                    required
                    value={station}
                    onChange={(e) => setStation(e.target.value)}
                    placeholder="Hyderabad Sector 1"
                    className="elq-input pl-10"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="sb-email"
              className="block text-xs font-medium uppercase tracking-wider text-[#525252]"
            >
              Operator Email
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-[#737373]"
                aria-hidden="true"
              />
              <input
                id="sb-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@reliefswarm.org"
                className="elq-input pl-10"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="sb-password"
              className="block text-xs font-medium uppercase tracking-wider text-[#525252]"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3.5 top-4 h-4 w-4 text-[#737373]"
                aria-hidden="true"
              />
              <input
                id="sb-password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="elq-input pl-10"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || Boolean(supabaseConfigError)}
            className="elq-btn-dark group w-full py-3"
          >
            {loading
              ? "Authenticating..."
              : mode === "login"
              ? "Sign In & Enter"
              : "Create Profile & Enter"}
            <ArrowSwap />
          </button>
        </form>
      </div>
    </div>
  );
}
