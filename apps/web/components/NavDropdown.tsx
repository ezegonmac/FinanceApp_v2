'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";

type Props = {
  label: string;
  links: { href: string; label: string }[];
  /** Highlights the trigger, like the active top-level links. */
  active?: boolean;
  /** Extra content shown after the label (for example a status indicator). */
  trailing?: React.ReactNode;
};

// Dropdown in the navbar: same height and styling as the nav links.
export default function NavDropdown({ label, links, active = false, trailing }: Props) {
  const pathname = usePathname();
  return (
    <NavigationMenu viewport={false}>
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger
            className={cn(
              "group relative h-14 px-5 text-sm whitespace-nowrap rounded-none",
              "transition-colors",
              "!bg-transparent hover:!bg-transparent focus:!bg-transparent",
              "data-[state=open]:!bg-transparent data-[state=open]:hover:!bg-transparent data-[state=open]:focus:!bg-transparent",
              active
                ? "font-semibold text-foreground"
                : "font-normal text-muted-foreground hover:text-foreground data-[state=open]:text-foreground",
            )}
          >
            {label}
            {trailing}
            <span
              className={cn(
                "absolute inset-x-0 -bottom-px h-[3px] transition-opacity",
                active
                  ? "bg-primary opacity-100"
                  : "bg-muted-foreground/30 opacity-0 group-hover:opacity-100 group-data-[state=open]:bg-primary group-data-[state=open]:opacity-100",
              )}
            />
          </NavigationMenuTrigger>
          <NavigationMenuContent className="flex flex-col p-1 min-w-[8rem]">
            {links.map(({ href, label: linkLabel }) => (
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
                {linkLabel}
              </Link>
            ))}
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
