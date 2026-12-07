"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";

// AUT-010 Administrator User Management
export type UserRow = {
  id: number;
  email: string;
  role: "ADMIN" | "USER";
  created_at: string;
};

const columns: ColumnDef<UserRow>[] = [
  { accessorKey: "email", header: "Email" },
  {
    accessorKey: "role",
    header: "Role",
    cell: ({ row }) => (
      <Badge variant={row.original.role === "ADMIN" ? "info" : "secondary"}>
        {row.original.role === "ADMIN" ? "Administrator" : "User"}
      </Badge>
    ),
  },
  {
    accessorKey: "created_at",
    header: "Created",
    cell: ({ row }) =>
      new Date(row.original.created_at).toLocaleDateString("en-GB"),
  },
];

export default function UsersTable({ users }: { users: UserRow[] }) {
  return (
    <DataTable
      columns={columns}
      data={users}
      emptyMessage="No users."
      enablePagination
    />
  );
}
