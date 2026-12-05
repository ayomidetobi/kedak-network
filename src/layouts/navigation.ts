/**
 * The workspace navigation: one source for the sidebar, the mobile menu and the dashboard
 * shortcuts. Every `name` here is a route defined in a module's routes.ts.
 */
export interface NavItem {
  name: string
  label: string
  icon: string
}

/** Items shown after the sections: account-level pages. */
export const NAV_FOOTER: NavItem[] = [
  { name: 'plans', label: 'Plan & billing', icon: 'pi pi-star' },
  { name: 'settings', label: 'Settings', icon: 'pi pi-cog' },
]

export interface NavSection {
  title: string
  items: NavItem[]
}

export const NAV_SECTIONS: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { name: 'dashboard', label: 'Home', icon: 'pi pi-home' },
      { name: 'discover', label: 'Discover people', icon: 'pi pi-search' },
    ],
  },
  {
    title: 'Profile',
    items: [
      { name: 'profiles', label: 'My profiles', icon: 'pi pi-id-card' },
      { name: 'privacy', label: 'Privacy & discovery', icon: 'pi pi-eye' },
    ],
  },
  {
    title: 'Connections',
    items: [
      { name: 'contacts', label: 'Contacts', icon: 'pi pi-users' },
      { name: 'contact-scan', label: 'Scan a card', icon: 'pi pi-camera' },
      { name: 'leads', label: 'Leads', icon: 'pi pi-inbox' },
      { name: 'tags', label: 'Tags', icon: 'pi pi-tags' },
      { name: 'analytics', label: 'Analytics', icon: 'pi pi-chart-bar' },
      { name: 'integrations', label: 'Integrations', icon: 'pi pi-link' },
    ],
  },
  {
    title: 'Share',
    items: [
      { name: 'share', label: 'QR code & link', icon: 'pi pi-qrcode' },
      { name: 'wallet', label: 'Wallet pass', icon: 'pi pi-wallet' },
      { name: 'nfc-cards', label: 'Smart cards', icon: 'pi pi-credit-card' },
      { name: 'email-signature', label: 'Email signature', icon: 'pi pi-envelope' },
      { name: 'backgrounds', label: 'Virtual backgrounds', icon: 'pi pi-desktop' },
      { name: 'print-card', label: 'Business card designer', icon: 'pi pi-print' },
    ],
  },
  {
    title: 'Team',
    items: [
      { name: 'team', label: 'Team overview', icon: 'pi pi-briefcase' },
      { name: 'team-members', label: 'Members', icon: 'pi pi-user-plus' },
      { name: 'team-roles', label: 'Roles & permissions', icon: 'pi pi-shield' },
      { name: 'team-contacts', label: 'Team contacts', icon: 'pi pi-address-book' },
      { name: 'team-analytics', label: 'Team analytics', icon: 'pi pi-chart-line' },
      { name: 'team-cards', label: 'Team cards', icon: 'pi pi-th-large' },
    ],
  },
]
