"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Input, Button, Separator, cn } from "@ecommerce/ui"
import { Search, Bell, User } from "lucide-react"

export function Topbar() {
  const pathname = usePathname() || "/"
  const segments = pathname.split("/").filter(Boolean)

  const breadcrumbItems = [
    { name: "Home", href: "/" },
    ...segments.map((seg, idx) => ({
      name: seg.charAt(0).toUpperCase() + seg.slice(1),
      href: "/" + segments.slice(0, idx + 1).join("/"),
    })),
  ]

  return (
    <header className="sticky top-0 z-20 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
      <div className="px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="hidden md:block">
          <ol className="flex items-center gap-2 text-sm text-muted-foreground">
            {breadcrumbItems.map((item, idx) => (
              <li key={item.href} className="flex items-center gap-2">
                {idx > 0 && <span className="text-border">/</span>}
                <Link href={item.href} className={cn("hover:text-foreground", idx === breadcrumbItems.length - 1 && "text-foreground font-medium")}>{item.name}</Link>
              </li>
            ))}
          </ol>
        </nav>

        <div className="flex-1 md:max-w-md">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search..." aria-label="Search" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="Notifications">
            <Bell className="h-5 w-5" />
          </Button>
          <Separator orientation="vertical" className="h-6" />
          <Button variant="ghost" className="gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary/10">
              <User className="h-4 w-4 text-primary" />
            </span>
            <span className="hidden sm:inline">Account</span>
          </Button>
        </div>
      </div>
    </header>
  )
}