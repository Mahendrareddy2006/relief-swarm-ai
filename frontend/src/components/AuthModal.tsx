import { useState, type FormEvent } from "react";
import { Shield, X } from "lucide-react";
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-blue-700" aria-hidden="true" />
            <h2 id="auth-modal-title" className="text-lg font-bold text-slate-900">
              {mode === "login" ? "Command Sign In" : "Register Operator"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 rounded-xl bg-slate-100 p-2.5 text-xs text-slate-700">
          <p className="font-semibold text-slate-900">Quick RBAC Demo Accounts:</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => quickFill("coordinator@relief.org", "relief123")}
              className="rounded bg-blue-700 px-2 py-1 font-semibold text-white"
            >
              Coordinator
            </button>
            <button
              type="button"
              onClick={() => quickFill("supplier@relief.org", "supply123")}
              className="rounded bg-emerald-700 px-2 py-1 font-semibold text-white"
            >
              Supplier
            </button>
            <button
              type="button"
              onClick={() => quickFill("viewer@relief.org", "view123")}
              className="rounded bg-slate-700 px-2 py-1 font-semibold text-white"
            >
              Viewer (Read-Only)
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === "register" && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-slate-800">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-slate-800">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="auth-pass" className="block text-sm font-medium text-slate-800">
              Password
            </label>
            <input
              id="auth-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {mode === "register" && (
            <div>
              <label htmlFor="auth-role" className="block text-sm font-medium text-slate-800">
                Role
              </label>
              <select
                id="auth-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="coordinator">Coordinator</option>
                <option value="dispatcher">Dispatcher</option>
                <option value="supplier">Supplier</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-700 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {loading ? "Authenticating..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <p className="mt-3 text-center text-xs text-slate-600">
          {mode === "login" ? "Need an operator account?" : "Already registered?"}{" "}
          <button
            type="button"
            onClick={() => setMode(mode === "login" ? "register" : "login")}
            className="font-semibold text-blue-700 underline"
          >
            {mode === "login" ? "Register" : "Sign In"}
          </button>
        </p>
      </div>
    </div>
  );
}
