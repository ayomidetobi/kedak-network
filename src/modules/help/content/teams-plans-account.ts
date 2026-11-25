import type { HelpArticle } from '../types'

const UPDATED = '2026-11-24'

export const teams: HelpArticle[] = [
  {
    slug: 'create-a-team',
    title: 'Set up your team',
    summary: 'What the Team plan adds and where to start.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'The Team plan gives a company one place for shared branding, members, roles, contacts, analytics and cards. It costs €6 per member per month and includes up to 10 seats.',
      },
      {
        type: 'steps',
        items: [
          'Choose the **Team** plan on **Plan & billing**.',
          'Open **Team overview**.',
          'Invite your first members.',
          'Check **Roles & permissions** matches how you want to work.',
        ],
      },
      {
        type: 'note',
        text: 'Changing plan needs the Kedak Connect server and checkout, which launch with the API. See “Checkout and the API”.',
      },
      { type: 'go', to: 'team', label: 'Go to Team overview' },
    ],
    related: [
      'teams/invite-members',
      'teams/roles-and-permissions',
      'plans-billing/checkout-and-the-api',
    ],
  },
  {
    slug: 'invite-members',
    title: 'Invite team members',
    summary: 'Send invitations, watch who has joined and manage seats.',
    updated: UPDATED,
    body: [
      { type: 'h', text: 'Send an invitation' },
      {
        type: 'steps',
        items: [
          'Open **Members** and choose **Invite member**.',
          'Enter their name and email, and choose a role.',
          'Send the invitation. They are listed as **Invited** until they join.',
        ],
      },
      { type: 'h', text: 'Seats and finding people' },
      {
        type: 'p',
        text: 'The invite panel shows how many seats are left. When none are left, remove a member or ask the owner for a bigger plan.',
      },
      {
        type: 'p',
        text: 'Use the status tabs and role filter to find people. Select several members to change their role in one go.',
      },
      {
        type: 'note',
        text: 'Invitation emails are sent once the Kedak Connect API is live. In preview, the member is added as Invited and the page says the email is pending.',
      },
      { type: 'go', to: 'team-members', label: 'Go to Members' },
    ],
    related: ['teams/roles-and-permissions', 'teams/suspend-or-remove-a-member'],
  },
  {
    slug: 'roles-and-permissions',
    title: 'Roles and permissions',
    summary: 'Owner, Admin, Manager and Member, and what each can do.',
    updated: UPDATED,
    popular: true,
    body: [
      { type: 'h', text: 'The four roles' },
      { type: 'p', text: 'Every member has one of four roles.' },
      {
        type: 'list',
        items: [
          '**Owner:** full control, including the team and its plan. Only owners can manage the team itself.',
          '**Admin:** runs the day to day, with most permissions.',
          '**Manager:** looks after a group, usually with contacts and analytics.',
          '**Member:** uses their own profile and card.',
        ],
      },
      { type: 'h', text: 'The permissions' },
      {
        type: 'p',
        text: 'The **Roles & permissions** page shows a matrix of nine permissions: manage the team (owner only), invite members, suspend and remove members, assign roles, see all team contacts, export contacts, see team analytics, manage smart cards and edit team profiles.',
      },
      { type: 'h', text: 'Change what a role can do' },
      {
        type: 'steps',
        items: [
          'Open **Roles & permissions**.',
          'Change the matrix, or use **Edit description** on a role.',
          'Choose **Save changes**. **Reset to defaults** undoes your edits.',
        ],
      },
      { type: 'go', to: 'team-roles', label: 'Go to Roles & permissions' },
    ],
    related: ['teams/invite-members', 'teams/team-contacts'],
  },
  {
    slug: 'team-contacts',
    title: 'Team contacts and analytics',
    summary: 'See what the whole team has collected, and compare results.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'With the right permission, **Team contacts** shows contacts collected by everyone on the team, and lets you reassign them. **Team analytics** compares views, exchanges and leads across members.',
      },
      {
        type: 'note',
        text: 'Members without the “See all team contacts” permission only see their own.',
      },
      { type: 'go', to: 'team-contacts', label: 'Go to Team contacts' },
      { type: 'go', to: 'team-analytics', label: 'Go to Team analytics' },
    ],
    related: ['teams/roles-and-permissions', 'contacts-leads/import-export-csv'],
  },
  {
    slug: 'team-cards',
    title: 'Manage team cards',
    summary: 'Assign cards to members and mark them lost.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'With the “Manage smart cards” permission, **Team cards** shows every card on the team. Assign a card to a member, and mark it lost if it goes missing.',
      },
      {
        type: 'tip',
        text: 'When someone leaves, reassign their card instead of ordering a new one. The card’s link stays the same.',
      },
      { type: 'go', to: 'team-cards', label: 'Go to Team cards' },
    ],
    related: ['smart-cards/lost-or-deactivated', 'smart-cards/choose-what-a-card-opens'],
  },
  {
    slug: 'suspend-or-remove-a-member',
    title: 'Suspend or remove a member',
    summary: 'Block access without losing history, or take someone off the team.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Members have a status: **Active**, **Invited** or **Suspended**. Suspending blocks access and keeps the member on the list. Removing takes them off the team and frees a seat.',
      },
      {
        type: 'steps',
        items: [
          'Open **Members** and choose the person.',
          'Choose to suspend or remove them.',
          'Confirm when asked.',
        ],
      },
      {
        type: 'note',
        text: 'You need the “Suspend and remove members” permission.',
      },
      { type: 'go', to: 'team-members', label: 'Go to Members' },
    ],
    related: ['teams/invite-members', 'teams/team-cards'],
  },
]

export const plansBilling: HelpArticle[] = [
  {
    slug: 'compare-plans',
    title: 'Free, Pro and Team compared',
    summary: 'What each plan includes, in plain terms.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'list',
        items: [
          '**Free, €0:** one profile, contact exchange, tags and notes, people discovery, 7 days of analytics, email signature and smart cards.',
          '**Pro, €8 a month:** everything in Free, plus up to 5 profiles, branding, photo gallery, videos and files, CSV import and export, advanced analytics, QR styling, wallet passes, virtual backgrounds and no Kedak badge.',
          '**Team, €6 per member a month:** Pro features for each member, plus team management, roles, shared contacts, team analytics, team cards and CRM integrations.',
        ],
      },
      { type: 'go', to: 'plans', label: 'Go to Plan & billing' },
      {
        type: 'note',
        text: 'Prices shown here are what the app displays today. Billing itself is not live yet.',
      },
    ],
    related: ['plans-billing/limits-explained', 'plans-billing/checkout-and-the-api'],
  },
  {
    slug: 'limits-explained',
    title: 'Plan limits explained',
    summary: 'Profiles, contacts, gallery images and team seats on each plan.',
    updated: UPDATED,
    body: [
      { type: 'h', text: 'Limits at a glance' },
      {
        type: 'list',
        items: [
          '**Profiles:** Free 1, Pro 5, Team 3 per member.',
          '**Contacts:** Free 250, Pro and Team unlimited.',
          '**Gallery images:** Free 0, Pro and Team 24.',
          '**Team seats:** Team 10.',
        ],
      },
      {
        type: 'p',
        text: 'When you reach a limit, the related button changes to an upgrade prompt. Nothing is deleted.',
      },
    ],
    related: ['plans-billing/compare-plans', 'your-profile/multiple-profiles'],
  },
  {
    slug: 'what-the-lock-means',
    title: 'What the lock icon means',
    summary: 'A lock shows a page your plan does not include yet.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'A lock beside an item in the sidebar means your current plan does not include that feature. Opening it takes you to **Plan & billing** and names the feature, and which plan includes it.',
      },
      {
        type: 'p',
        text: 'Some features are gated inside a page instead, for example CSV import or longer analytics ranges. They show a short upgrade prompt in place.',
      },
      { type: 'go', to: 'plans', label: 'Go to Plan & billing' },
    ],
    related: ['plans-billing/compare-plans', 'getting-started/tour-of-the-workspace'],
  },
  {
    slug: 'checkout-and-the-api',
    title: 'Checkout and the API: what is live today',
    summary: 'An honest note on what works in preview and what arrives with the server.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Kedak Connect is in preview. The screens work, but data is saved in your browser and a few things need the Kedak Connect server, which launches with the API.',
      },
      { type: 'h', text: 'Waiting for the server' },
      {
        type: 'list',
        items: [
          'Paying and changing plan (checkout).',
          'Wallet passes.',
          'Team invitation emails.',
          'CRM and Zapier connections.',
          'Password reset emails and Google sign-in.',
        ],
      },
      {
        type: 'p',
        text: 'Where a feature needs the server, the app says so. It does not pretend to complete the action.',
      },
      { type: 'h', text: 'What this means for you' },
      {
        type: 'note',
        text: 'Your preview data stays in this browser. It will not follow you to another device until accounts are stored on the server.',
      },
    ],
    related: ['plans-billing/compare-plans', 'account-security/your-data-in-preview'],
  },
  {
    slug: 'upgrade-or-downgrade',
    title: 'Upgrade or downgrade',
    summary: 'How plan changes will work once checkout is live.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'On **Plan & billing** you choose the plan you want. Upgrading unlocks features straight away. Downgrading keeps your data but locks features the lower plan does not include.',
      },
      {
        type: 'note',
        text: 'Changing a real plan needs checkout, which launches with the API. Until then, the page cannot take payment.',
      },
      { type: 'go', to: 'plans', label: 'Go to Plan & billing' },
    ],
    related: ['plans-billing/checkout-and-the-api', 'plans-billing/limits-explained'],
  },
]

export const accountSecurity: HelpArticle[] = [
  {
    slug: 'log-in-and-out',
    title: 'Log in and out',
    summary: 'Sign in with your email, and sign out on shared devices.',
    updated: UPDATED,
    body: [
      {
        type: 'steps',
        items: [
          'Choose **Log in** at the top of the site.',
          'Enter your email and password.',
          'To leave, open **Settings** and choose **Sign out** under Session.',
        ],
      },
      {
        type: 'tip',
        text: 'Always sign out on a computer that is not yours.',
      },
      { type: 'go', to: 'settings', label: 'Go to Settings' },
    ],
    related: ['account-security/forgot-password', 'account-security/appearance'],
  },
  {
    slug: 'forgot-password',
    title: 'I forgot my password',
    summary: 'Use the reset link on the log in page.',
    updated: UPDATED,
    body: [
      {
        type: 'steps',
        items: [
          'On the log in page, choose **Forgot password**.',
          'Enter your account email.',
          'Follow the instructions in the email.',
        ],
      },
      {
        type: 'note',
        text: 'Reset emails are sent once the Kedak Connect API is live. If you are in preview, email us at support@kedak.site and we will help.',
      },
    ],
    related: ['account-security/log-in-and-out', 'account-security/contact-support'],
  },
  {
    slug: 'appearance',
    title: 'Light and dark appearance',
    summary: 'Switch the look of the app. Your choice is remembered.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Use the moon or sun button in the header, or open **Settings** and choose a theme under **Appearance**. The choice is saved in your browser.',
      },
      { type: 'go', to: 'settings', label: 'Go to Settings' },
    ],
    related: ['account-security/log-in-and-out'],
  },
  {
    slug: 'your-data-in-preview',
    title: 'Where your data is stored in preview',
    summary: 'In preview, data lives in your browser. Here is what that means.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Until the server launches, the profiles, contacts and settings you create are stored in the browser you used. They do not appear on another device.',
      },
      {
        type: 'list',
        items: [
          'Clearing your browser data removes them.',
          'Images are stored inside the browser and count towards its storage limit.',
          '**Reset preview data** in Settings deletes everything from this browser and starts fresh.',
        ],
      },
      {
        type: 'warning',
        text: 'Reset preview data cannot be undone. You are asked to confirm first.',
      },
      { type: 'go', to: 'settings', label: 'Go to Settings' },
    ],
    related: ['plans-billing/checkout-and-the-api'],
  },
  {
    slug: 'contact-support',
    title: 'Contact support',
    summary: 'How to reach us, and what to include.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Email **support@kedak.site**. We read everything and reply as soon as we can.',
      },
      {
        type: 'list',
        items: [
          'The email you signed up with.',
          'What you were trying to do and what happened instead.',
          'A screenshot, if you can.',
        ],
      },
      {
        type: 'p',
        text: 'Questions about ordering or delivering a Kedak card are handled by the Kedak shop.',
      },
    ],
    related: ['account-security/forgot-password'],
  },
]
