import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { post } from "../api/client";
import { toast } from "../components/Layout";

// NOTE: plan pricing, FAQ, hero, and footer content live under
// "Website Identity". This page keeps account security only.
export default function SettingsPage() {
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");

  const passMut = useMutation({
    mutationFn: (payload: { current_password: string; password: string }) =>
      post("/admin/change-password", payload),
    onSuccess: () => {
      toast("Password changed");
      setCurrentPass("");
      setNewPass("");
      setConfirmPass("");
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : "error";
      toast(`Password change failed: ${msg}`);
    },
  });

  const mismatch = confirmPass.length > 0 && newPass !== confirmPass;
  const tooLong = newPass.length > 72;
  const canSave =
    currentPass.length > 0 &&
    newPass.length >= 8 &&
    newPass.length <= 72 &&
    newPass === confirmPass &&
    !passMut.isPending;

  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-ink-primary">Settings</h1>
      <div className="space-y-4 rounded-[24px] bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-ink-primary">Change admin password</h2>
        <div>
          <label className="label" htmlFor="cur-pass">Current password</label>
          <input
            id="cur-pass"
            className="input"
            type="password"
            autoComplete="current-password"
            placeholder="Enter current password"
            value={currentPass}
            onChange={(e) => setCurrentPass(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="new-pass">New password</label>
          <input
            id="new-pass"
            className="input"
            type="password"
            autoComplete="new-password"
            placeholder="New password (8–72 characters)"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
          />
          {tooLong && (
            <p className="mt-1 text-xs text-[#991b1b]">Maximum 72 characters.</p>
          )}
        </div>
        <div>
          <label className="label" htmlFor="confirm-pass">Confirm new password</label>
          <input
            id="confirm-pass"
            className="input"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat new password"
            value={confirmPass}
            onChange={(e) => setConfirmPass(e.target.value)}
          />
          {mismatch && (
            <p className="mt-1 text-xs text-[#991b1b]">Passwords do not match.</p>
          )}
        </div>
        <button
          className="btn-primary"
          disabled={!canSave}
          onClick={() => passMut.mutate({ current_password: currentPass, password: newPass })}
        >
          {passMut.isPending ? "Saving…" : "Change Password"}
        </button>
      </div>
      <div className="rounded-[24px] bg-white p-5 text-sm text-ink-secondary shadow-sm">
        <h2 className="font-semibold text-ink-primary">Customer notifications</h2>
        <p className="mt-1">
          This build sends no email automatically. Status changes are recorded on the
          order timeline; reach the customer with the pre-filled WhatsApp links on the
          Orders page (payment received, delivery).
        </p>
      </div>
    </div>
  );
}
