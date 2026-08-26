"use client";

import Link from "next/navigation";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import {
  Code2,
  Terminal,
  Trophy,
  ShieldAlert,
  User as UserIcon,
  LogOut,
  LogIn,
  UserPlus,
  Compass,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAdmin, logout, loading } = useAuth();

  const navLinks = [
    { href: "/", label: "Dashboard", icon: Compass },
    { href: "/problems", label: "Problems", icon: Code2 },
    { href: "/submissions", label: "Submissions", icon: Terminal },
  ];

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="max-w-7xl mx-auto flex h-14 items-center justify-between px-4 sm:px-6">
        {/* Brand & Left Nav */}
        <div className="flex items-center gap-6">
          <NextLink href="/" className="flex items-center gap-2 font-bold tracking-tight text-foreground">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-foreground text-background font-mono text-sm font-black">
              CA
            </div>
            <span className="text-base tracking-tight font-semibold">CodeArena</span>
          </NextLink>

          <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href || (link.href !== "/" && pathname.startsWith(link.href));
              return (
                <NextLink
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors",
                    isActive
                      ? "bg-secondary text-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </NextLink>
              );
            })}

            {isAdmin && (
              <NextLink
                href="/admin"
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                  pathname.startsWith("/admin")
                    ? "bg-amber-500/10 text-amber-500 font-semibold border border-amber-500/20"
                    : "text-amber-500/80 hover:text-amber-500 hover:bg-amber-500/10"
                )}
              >
                <ShieldAlert className="h-4 w-4" />
                Admin Panel
              </NextLink>
            )}
          </nav>
        </div>

        {/* Right Auth / Profile Controls */}
        <div className="flex items-center gap-3">
          {loading ? (
            <div className="h-8 w-20 animate-pulse bg-muted rounded-md" />
          ) : user ? (
            <div className="flex items-center gap-3">
              <NextLink
                href={`/profile/${user.username}`}
                className={cn(
                  "flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm transition-colors border border-border/50",
                  pathname === `/profile/${user.username}`
                    ? "bg-secondary text-foreground font-semibold"
                    : "text-foreground hover:bg-secondary/50"
                )}
              >
                <div className="h-5 w-5 rounded-full bg-foreground/10 flex items-center justify-center text-xs font-mono font-bold">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <span className="font-mono text-xs">{user.username}</span>
                {isAdmin && (
                  <span className="text-[10px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-500 font-mono font-semibold">
                    ADMIN
                  </span>
                )}
              </NextLink>

              <button
                onClick={handleLogout}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary rounded-md transition-colors"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <NextLink
                href="/login"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </NextLink>
              <NextLink
                href="/register"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors shadow-sm"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Register
              </NextLink>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
