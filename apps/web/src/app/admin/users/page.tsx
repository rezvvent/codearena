"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { User } from "@/types";
import { formatDate } from "@/lib/utils";
import {
  Users,
  ShieldCheck,
  User as UserIcon,
  Search,
  Loader2,
  ArrowLeft,
} from "lucide-react";

export default function AdminUsersPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!authLoading && !isAdmin) {
      router.push("/");
      return;
    }

    async function fetchUsers() {
      try {
        const data = await api.admin.listUsers();
        setUsers(data);
      } catch {
        setUsers([]);
      } finally {
        setLoading(false);
      }
    }

    if (isAdmin) {
      fetchUsers();
    }
  }, [isAdmin, authLoading, router]);

  const filteredUsers = users.filter(
    (u) =>
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  if (loading || authLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground text-sm font-mono">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading users directory...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/admin"
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="h-3 w-3" /> Admin Dashboard
            </Link>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Users className="h-6 w-6" />
            Registered Users ({users.length})
          </h1>
          <p className="text-xs text-muted-foreground">
            Platform accounts, roles, and profiles.
          </p>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search username or email..."
            className="h-9 w-52 sm:w-64 pl-9 pr-3 rounded-lg bg-card border border-border text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* Users Table */}
      <div className="border border-border/80 rounded-xl overflow-hidden bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-border/60 bg-muted/40 text-xs font-semibold text-muted-foreground">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4 w-32">Role</th>
                <th className="py-3 px-4 w-40">Registered</th>
                <th className="py-3 px-4 w-28 text-right">Profile</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border/40 text-xs">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-secondary/20 transition-colors">
                  {/* Username */}
                  <td className="py-3.5 px-4 font-mono font-medium text-foreground">
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded-full bg-foreground/10 flex items-center justify-center text-[10px] font-bold">
                        {u.username.charAt(0).toUpperCase()}
                      </div>
                      <span>{u.username}</span>
                    </div>
                  </td>

                  {/* Email */}
                  <td className="py-3.5 px-4 text-muted-foreground font-mono">
                    {u.email}
                  </td>

                  {/* Role */}
                  <td className="py-3.5 px-4 font-mono">
                    {u.role === "ADMIN" ? (
                      <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 font-semibold">
                        <ShieldCheck className="h-3 w-3" />
                        ADMIN
                      </span>
                    ) : (
                      <span className="text-muted-foreground text-[11px]">
                        USER
                      </span>
                    )}
                  </td>

                  {/* Joined Date */}
                  <td className="py-3.5 px-4 text-muted-foreground font-sans">
                    {formatDate(u.created_at)}
                  </td>

                  {/* Action */}
                  <td className="py-3.5 px-4 text-right font-sans">
                    <Link
                      href={`/profile/${u.username}`}
                      className="text-primary hover:underline font-medium"
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
