import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { Building2, CheckCircle2, MapPin, Shield, User as UserIcon, X } from "lucide-react";
import { supabase } from "../services/supabase";
import { ArrowSwap } from "./MotionPrimitives";

export interface OperatorProfile {
  fullName: string;
  organization: string;
  operatorRole: string;
  station: string;
  email: string;
  initials: string;
}

export function extractOperatorProfile(user: User): OperatorProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const email = user.email ?? "operator@reliefswarm.org";
  const fallbackName = email.split("@")[0].replace(/[._-]+/g, " ");
  const fullName =
    typeof meta.full_name === "string" && meta.full_name.trim()
      ? meta.full_name.trim()
      : fallbackName;
  const organization =
    typeof meta.organization === "string" && meta.organization.trim()
      ? meta.organization.trim()
      : "Emergency Logistics Network";
  const operatorRole =
    typeof meta.operator_role === "string" && meta.operator_role.trim()
      ? meta.operator_role.trim()
      : "Command Coordinator";
  const station =
    typeof meta.station === "string" && meta.station.trim()
      ? meta.station.trim()
      : "Hyderabad Corridor";

  const parts = fullName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : fullName.slice(0, 2).toUpperCase();

  return { fullName, organization, operatorRole, station, email, initials };
}

interface ProfileModalProps {
  user: User;
  onClose: () => void;
  onUpdated: (updatedUser: User) => void;
}

export function ProfileModal({ user, onClose, onUpdated }: ProfileModalProps) {
  const profile = extractOperatorProfile(user);
  const [fullName, setFullName] = useState(profile.fullName);
  const [organization, setOrganization] = useState(profile.organization);
  const [operatorRole, setOperatorRole] = useState(profile.operatorRole);
  const [station, setStation] = useState(profile.station);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      const { data, error: updateErr } = await supabase.auth.updateUser({
        data: {
          full_name: fullName.trim(),
          organization: organization.trim(),
          operator_role: operatorRole,
          station: station.trim(),
        },
      });
      if (updateErr) throw updateErr;
      if (data.user) {
        onUpdated(data.user);
      }
      setSavedMsg("Operator profile updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0d0c]/55 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#0d0d0c]/12 bg-white p-7 text-[#0d0d0c] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#0d0d0c]/10 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0d0d0c] text-sm font-medium text-white">
              {profile.initials}
            </div>
            <div>
              <p className="elq-eyebrow">Operator Dossier</p>
              <h2
                id="profile-modal-title"
                className="mt-0.5 text-xl font-medium tracking-[-0.02em] text-[#0d0d0c]"
              >
                {profile.fullName}
              </h2>
              <p className="text-xs text-[#737373]">{profile.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close operator profile modal"
            className="rounded-full p-2 text-[#737373] transition-colors hover:bg-[#f5f5f5] hover:text-[#0d0d0c]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prof-name"
                className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#525252]"
              >
                <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="elq-input"
              />
            </div>

            <div>
              <label
                htmlFor="prof-role"
                className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#525252]"
              >
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Operational Title
              </label>
              <select
                id="prof-role"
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prof-org"
                className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#525252]"
              >
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                Organization / Agency
              </label>
              <input
                id="prof-org"
                type="text"
                required
                minLength={2}
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="elq-input"
              />
            </div>

            <div>
              <label
                htmlFor="prof-station"
                className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#525252]"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Assigned Station
              </label>
              <input
                id="prof-station"
                type="text"
                required
                value={station}
                onChange={(e) => setStation(e.target.value)}
                className="elq-input"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
              {error}
            </p>
          )}

          {savedMsg && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>{savedMsg}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-[#0d0d0c]/10 pt-4">
            <button type="button" onClick={onClose} className="elq-btn-outline px-5 py-2">
              Close
            </button>
            <button type="submit" disabled={saving} className="elq-btn-dark group px-5 py-2">
              {saving ? "Saving..." : "Save Profile"}
              <ArrowSwap />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
