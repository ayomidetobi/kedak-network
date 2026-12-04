import type { NavSection } from '../../layouts/navigation'

/**
 * The ops sidebar. Every `name` is a route in ./routes.ts; OpsLayout hides the items the
 * signed-in role can't open (route `meta.staffRoles`), and sections left empty.
 */
export const OPS_NAV_SECTIONS: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { name: 'ops-overview', label: 'Overview', icon: 'pi pi-chart-bar' },
      { name: 'ops-audience', label: 'Audience', icon: 'pi pi-globe' },
    ],
  },
  {
    title: 'Customers',
    items: [
      { name: 'ops-accounts', label: 'Accounts', icon: 'pi pi-users' },
      { name: 'ops-teams', label: 'Teams', icon: 'pi pi-briefcase' },
      { name: 'ops-subscriptions', label: 'Subscriptions', icon: 'pi pi-wallet' },
      { name: 'ops-demo-requests', label: 'Demo requests', icon: 'pi pi-inbox' },
    ],
  },
  {
    title: 'Shop',
    items: [
      { name: 'ops-shop-orders', label: 'Shop orders', icon: 'pi pi-shopping-bag' },
      { name: 'ops-shop-products', label: 'Products', icon: 'pi pi-box' },
      { name: 'ops-shop-coupons', label: 'Coupons', icon: 'pi pi-ticket' },
      { name: 'ops-shop-gifting', label: 'Gifting', icon: 'pi pi-gift' },
    ],
  },
  {
    title: 'Inventory',
    items: [{ name: 'ops-cards', label: 'NFC cards', icon: 'pi pi-credit-card' }],
  },
  {
    title: 'Admin',
    items: [
      { name: 'ops-plans', label: 'Plans & features', icon: 'pi pi-sliders-h' },
      { name: 'ops-legal', label: 'Legal pages', icon: 'pi pi-book' },
      { name: 'ops-audit', label: 'Audit log', icon: 'pi pi-history' },
    ],
  },
  {
    title: 'Help',
    items: [{ name: 'ops-guide', label: 'Staff guide', icon: 'pi pi-question-circle' }],
  },
]
