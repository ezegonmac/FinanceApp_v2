"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ErrorMessage from "@/components/ErrorMessage";

// AUT-010 Administrator User Management
export default function AddUserForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN">("USER");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        if (response.status === 409) throw new Error("That email is already in use");
        if (response.status === 400) {
          throw new Error("Enter a valid email and a password of 8 to 128 characters");
        }
        if (response.status === 403) throw new Error("Only administrators can create users");
        throw new Error(body?.error ?? "Failed to create user");
      }
      setEmail("");
      setPassword("");
      setRole("USER");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      className="grid max-w-md gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
    >
      <h2>Add user</h2>
      {error && <ErrorMessage message={error} />}
      <div className="grid gap-2">
        <label htmlFor="user-email" className="text-sm font-medium">
          Email
        </label>
        <Input
          id="user-email"
          type="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={submitting}
          required
        />
      </div>
      <div className="grid gap-2">
        <label htmlFor="user-password" className="text-sm font-medium">
          Password
        </label>
        <Input
          id="user-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={submitting}
          minLength={8}
          maxLength={128}
          required
        />
        <p className="text-xs text-muted-foreground">
          8 to 128 characters. Share it with the user yourself, it is not shown again.
        </p>
      </div>
      <div className="grid gap-2">
        <label htmlFor="user-role" className="text-sm font-medium">
          Role
        </label>
        <select
          id="user-role"
          value={role}
          onChange={(e) => setRole(e.target.value as "USER" | "ADMIN")}
          disabled={submitting}
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
        >
          <option value="USER">User</option>
          <option value="ADMIN">Administrator</option>
        </select>
      </div>
      <div>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Creating..." : "Create user"}
        </Button>
      </div>
    </form>
  );
}
