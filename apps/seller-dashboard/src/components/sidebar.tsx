'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn, Button, ScrollArea, Separator } from '@ecommerce/ui'
import {
  Home,
  Package,
  Users,
  ShoppingCart,
  BarChart3,
  Settings,
  Store,
  Bell,
  CreditCard,
  Tag,
  Truck,
  FileText,
  HelpCircle,
} from 'lucide-react'

const navigation = [
  {
    name: 'Dashboard',
    href: '/dashboard',
    icon: Home,
  },
  {
    name: 'Products',
    href: '/products',
    icon: Package,
    children: [
      { name: 'All Products', href: '/products' },
      { name: 'Add Product', href: '/products/create' },
      { name: 'Categories', href: '/products/categories' },
      { name: 'Inventory', href: '/products/inventory' },
    ],
  },
  {
    name: 'Orders',
    href: '/orders',
    icon: ShoppingCart,
    children: [
      { name: 'All Orders', href: '/orders' },
      { name: 'Pending', href: '/orders?status=pending' },
      { name: 'Processing', href: '/orders?status=processing' },
      { name: 'Shipped', href: '/orders?status=shipped' },
    ],
  },
  {
    name: 'Customers',
    href: '/customers',
    icon: Users,
  },
  {
    name: 'Team',
    href: '/users',
    icon: Users,
    children: [
      { name: 'All Users', href: '/users' },
      { name: 'Roles & Permissions', href: '/users/roles' },
    ],
  },
  {
    name: 'Analytics',
    href: '/analytics',
    icon: BarChart3,
    children: [
      { name: 'Overview', href: '/analytics' },
      { name: 'Sales', href: '/analytics/sales' },
      { name: 'Products', href: '/analytics/products' },
      { name: 'Customers', href: '/analytics/customers' },
    ],
  },
  {
    name: 'Marketing',
    href: '/marketing',
    icon: Tag,
    children: [
      { name: 'Campaigns', href: '/marketing/campaigns' },
      { name: 'Promotions', href: '/promotions' },
      { name: 'Discounts', href: '/marketing/discounts' },
      { name: 'Banners', href: '/marketing/banners' },
    ],
  },
  {
    name: 'Storefront',
    href: '/storefront',
    icon: Store,
    children: [
      { name: 'Theme', href: '/storefront/theme' },
      { name: 'Pages', href: '/storefront/pages' },
      { name: 'Navigation', href: '/storefront/navigation' },
    ],
  },
  {
    name: 'Shipping',
    href: '/shipping',
    icon: Truck,
  },
  {
    name: 'Payments',
    href: '/payments',
    icon: CreditCard,
  },
  {
    name: 'Reports',
    href: '/reports',
    icon: FileText,
  },
  {
    name: 'Settings',
    href: '/settings',
    icon: Settings,
    children: [
      { name: 'General', href: '/settings' },
      { name: 'Store', href: '/settings/store' },
      { name: 'Notifications', href: '/settings/notifications' },
      { name: 'Integrations', href: '/settings/integrations' },
    ],
  },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <div className="flex h-full w-64 flex-col bg-card text-card-foreground border-r border-border">
      {/* Logo */}
      <div className="flex h-16 items-center px-6 border-b border-border/60">
        <Link href="/" className="flex items-center space-x-2">
          <Store className="h-8 w-8 text-primary" />
          <span className="text-xl font-bold text-gray-900">Sellaro</span>
        </Link>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {navigation.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
            const Icon = item.icon

            return (
              <div key={item.name}>
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-2 px-3 py-2 text-sm rounded-md transition-colors',
                    isActive
                      ? 'bg-accent text-accent-foreground font-medium'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon className={cn('mr-3 h-5 w-5', isActive ? 'text-primary' : 'text-muted-foreground')} />
                  {item.name}
                </Link>
                
                {/* Sub-navigation */}
                {item.children && isActive && (
                  <div className="ml-6 mt-1 space-y-1">
                    {item.children.map((child) => {
                      const isChildActive = pathname === child.href
                      return (
                        <Link
                          key={child.name}
                          href={child.href}
                          className={cn(
                            'block px-3 py-1 text-sm rounded-md transition-colors',
                            isChildActive
                              ? 'bg-accent text-accent-foreground font-medium'
                              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                          )}
                        >
                          {child.name}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
      </ScrollArea>

      {/* Bottom section */}
      <div className="border-t border-border/60 p-4">
        <div className="flex items-center space-x-3">
          <div className="flex-shrink-0">
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-sm font-medium text-primary">U</span>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">User</p>
            <p className="text-xs text-gray-500 truncate">user@example.com</p>
          </div>
        </div>
        
        <Separator className="my-3" />
        
        <div className="space-y-1">
          <Button variant="ghost" size="sm" className="w-full justify-start">
            <Bell className="mr-2 h-4 w-4" />
            Notifications
          </Button>
          <Button variant="ghost" size="sm" className="w-full justify-start">
            <HelpCircle className="mr-2 h-4 w-4" />
            Help & Support
          </Button>
        </div>
      </div>
    </div>
  )
}