import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/currentUser";
import AdminJobsPanel from "./jobs-panel";
import AdminJobsTable from "./jobs-table";
import DebugToggle from "@/components/debug/DebugToggle";

// ADM-005 Administrator-Only Access
export default async function AdminPage() {
  if (!(await isAdmin())) notFound();
  return (
    <div>
      <h1>Admin</h1>
      <p>Manual operations for maintenance tasks.</p>

      <h2>Debug Mode</h2>
      <DebugToggle />

      <br />
      <br />

      <AdminJobsPanel />
      <br />
      <h2>Job Runs</h2>
      <AdminJobsTable />
    </div>
  );
}
