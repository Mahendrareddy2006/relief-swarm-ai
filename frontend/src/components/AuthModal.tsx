import { useState, type FormEvent } from "react";
import { ArrowRight, X } from "lucide-react";
import type { UserPublic, UserRole } from "../types";
import { swarmApi } from "../api/client";

interface AuthModalProps {
  onClose: () => void;
  onSuccess: (token: string, user: UserPublic) => void;
}

export function AuthModal({ onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("coordinator@relief.org");
  const [password, setPassword] = useState("relief123");
  const [role, setRole] = useState<UserRole>("coordinator");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === "login"
          ? await swarmApi.login(email, password)
          : await swarmApi.register(name, email, password, role);
      onSuccess(res.access_token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (e: string, p: string) => {
    setMode("login");
    setEmail(e);
    setPassword(p);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0d0c]/55 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#0d0d0c]/12 bg-white p-7 text-[#0d0d0c] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#0d0d0c]/10 pb-4">
          <div>
            <p className="elq-eyebrow">Backend Role Control</p>
            <h2
              id="auth-modal-title"
              className="mt-1.5 text-2xl font-medium tracking-[-0.025em] text-[#0d0d0c]"
            >
              {mode === "login" ? "RBAC Command Sign In" : "Register Operator"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in modal"
            className="rounded-full p-2 text-[#737373] transition-colors hover:bg-[#f5f5f5] hover:text-[#0d0d0c]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-[#0d0d0c]/10 bg-[#f5f5f5] p-3.5 text-xs text-[#525252]">
          <p className="font-medium text-[#0d0d0c]">Quick RBAC Demo Accounts</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => quickFill("coordinator@relief.org", "relief123")}
              className="rounded-full bg-[#0d0d0c] px-3 py-1 font-medium text-white transition-colors hover:bg-[#262624]"
            >
              Coordinator
            </button>
            <button
              type="button"
              onClick={() => quickFill("supplier@relief.org", "supply123")}
              className="rounded-full border border-[#0d0d0c]/20 bg-white px-3 py-1 font-medium text-[#0d0d0c] transition-colors hover:border-[#0d0d0c]"
            >
              Supplier
            </button>
            <button
              type="button"
              onClick={() => quickFill("viewer@relief.org", "view123")}
              className="rounded-full border border-[#0d0d0c]/20 bg-white px-3 py-1 font-medium text-[#525252] transition-colors hover:border-[#0d0d0c] hover:text-[#0d0d0c]"
            >
              Viewer (Read-Only)
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "register" && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="elq-input"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="elq-input"
            />
          </div>

          <div>
            <label htmlFor="auth-pass" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
              Password
            </label>
            <input
              id="auth-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="elq-input"
            />
          </div>

          {mode === "register" && (
            <div>
              <label htmlFor="auth-role" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
                Role
              </label>
              <select
                id="auth-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="elq-input"
              >
                <option value="coordinator">Coordinator</option>
                <option value="dispatcher">Dispatcher</option>
                <option value="supplier">Supplier</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="elq-btn-dark group w-full py-3"
          >
            {loading ? "Authenticating..." : mode === "login" ? "Sign In" : "Create Account"}
            <ArrowRight
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-[#737373]">
          {mode === "login" ? "Need an operator account?" : "Already registered?"}{" "}
          <button
            type="button"
            onClick={() => setMode(mode === "login" ? "register" : "login")}
            className="font-medium text-[#0d0d0c] underline underline-offset-4"
          >
            {mode === "login" ? "Register" : "Sign In"}
          </button>
        </p>
      </div>
    </div>
  );
}
