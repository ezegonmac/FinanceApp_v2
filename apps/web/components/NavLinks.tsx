'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import TodoNavBadge from "@/components/todos/TodoNavBadge";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import DebugIndicator from "@/components/debug/DebugIndicator";
import NavDropdown from "@/components/NavDropdown";

const navLinks: { href: string; label: string }[] = [
  { href: "/",               label: "Home"          },
  { href: "/accounts",       label: "Accounts"      },
  { href: "/todos",          label: "Todos"         },
  { href: "/recurrent",      label: "Recurrent"     },
  { href: "/months/current", label: "Current Month" },
  { href: "/metrics",        label: "Metrics"       },
];

const investmentsLinks = [
  { href: "/investments",             label: "Portfolio"    },
  { href: "/investments/performance", label: "Performance"  },
  { href: "/investments/compare",     label: "Compare"      },
  { href: "/investments/exposure",    label: "Exposure"     },
];

// ADM-005 Shown only to administrators.
const adminLinks = [
  { href: "/admin",       label: "Admin" },
  { href: "/admin/users", label: "Users" },
];
const devLinks = [
  { href: "/playground", label: "Playground" },
  { href: "/months",     label: "Months"     },
];

export default function NavLinks({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();

  return (
    <div className="flex items-center">
      {/* Main links */}
      {navLinks.map(({ href, label }) => {
        const isActive =
          href === "/"
            ? pathname === "/"
            : href === "/months/current"
              ? pathname.startsWith("/months/current") || /^\/months\/\d{4}\/\d{1,2}$/.test(pathname)
              : pathname.startsWith(href);

        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "group relative inline-flex items-center h-14 px-5 text-sm whitespace-nowrap transition-colors",
              isActive
                ? "font-semibold text-foreground"
                : "font-normal text-muted-foreground hover:text-foreground",
            )}
          >
            <span className="relative inline-flex h-full items-center gap-1">
              {label}
              {href === "/todos" && <TodoNavBadge />}
              <span
                className={cn(
                  "absolute inset-x-0 -bottom-px h-[3px] transition-opacity",
                  isActive
                    ? "bg-primary"
                    : "bg-muted-foreground/30 opacity-0 group-hover:opacity-100",
                )}
              />
            </span>
          </Link>
        );
      })}

      {/* Investments dropdown */}
      <NavigationMenu viewport={false}>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger
              className={cn(
                "group relative h-14 px-5 text-sm whitespace-nowrap rounded-none",
                "transition-colors",
                "!bg-transparent hover:!bg-transparent focus:!bg-transparent",
                "data-[state=open]:!bg-transparent data-[state=open]:hover:!bg-transparent data-[state=open]:focus:!bg-transparent",
                pathname.startsWith("/investments")
                  ? "font-semibold text-foreground"
                  : "font-normal text-muted-foreground hover:text-foreground data-[state=open]:text-foreground",
              )}
            >
              Investments
              <span
                className={cn(
                  "absolute inset-x-0 -bottom-px h-[3px] transition-opacity",
                  pathname.startsWith("/investments")
                    ? "bg-primary opacity-100"
                    : "bg-muted-foreground/30 opacity-0 group-hover:opacity-100 group-data-[state=open]:bg-primary group-data-[state=open]:opacity-100",
                )}
              />
            </NavigationMenuTrigger>
            <NavigationMenuContent className="flex flex-col p-1 min-w-[8rem]">
              {investmentsLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "block rounded-sm px-3 py-1.5 text-sm transition-colors",
                    pathname === href
                      ? "bg-accent text-accent-foreground font-medium"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  {label}
                </Link>
              ))}
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>

      {/* Admin dropdown, administrators only (ADM-005) */}
      {isAdmin && (
        <NavDropdown
          label="Admin"
          links={adminLinks}
          active={pathname.startsWith("/admin")}
        />
      )}
      {/* Dev dropdown */}
      <NavDropdown label="Dev" links={devLinks} trailing={<DebugIndicator />} />
    </div>
  );
}
