import { notFound } from "next/navigation";
import { prisma } from "@repo/db";
import { isAdmin } from "@/lib/currentUser";
import UsersTable from "@/components/users/UsersTable";
import AddUserForm from "@/components/users/AddUserForm";

export const dynamic = "force-dynamic";

// AUT-010 Administrator User Management
// ADM-005 Administrator-Only Access
export default async function UsersPage() {
  if (!(await isAdmin())) notFound();

  // The password hash is never selected.
  const users = await prisma.user.findMany({
    select: { id: true, email: true, role: true, created_at: true },
    orderBy: { id: "asc" },
  });

  return (
    <div className="grid gap-6">
      <div>
        <h1>Users</h1>
        <p>Create users and see who has access.</p>
      </div>
      <UsersTable
        users={users.map((user) => ({
          ...user,
          created_at: user.created_at.toISOString(),
        }))}
      />
      <AddUserForm />
    </div>
  );
}
