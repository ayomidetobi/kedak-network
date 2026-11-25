/** Display labels for the team module (roles, permissions, statuses, sources, ranges). */
import type {
  AnalyticsRange,
  CardStatus,
  ContactSource,
  MemberStatus,
  TeamPermission,
  TeamRoleKey,
} from '../../types/network'

export const ROLE_META: Record<TeamRoleKey, { label: string; icon: string }> = {
  owner: { label: 'Owner', icon: 'pi pi-crown' },
  admin: { label: 'Admin', icon: 'pi pi-shield' },
  manager: { label: 'Manager', icon: 'pi pi-briefcase' },
  member: { label: 'Member', icon: 'pi pi-user' },
}

export const ROLE_KEYS: TeamRoleKey[] = ['owner', 'admin', 'manager', 'member']

export const PERMISSION_META: Record<TeamPermission, { label: string; description: string }> = {
  'team.manage': {
    label: 'Manage the team',
    description: 'Rename the team, change the plan and seats, and delete the team. Owner only.',
  },
  'members.invite': {
    label: 'Invite members',
    description: 'Send invitations and resend pending ones.',
  },
  'members.remove': {
    label: 'Suspend and remove members',
    description: 'Block access or take people off the team.',
  },
  'roles.assign': {
    label: 'Assign roles',
    description: 'Change members’ roles and edit what each role can do.',
  },
  'contacts.view-all': {
    label: 'See all team contacts',
    description: 'View and reassign contacts collected by anyone on the team.',
  },
  'contacts.export': {
    label: 'Export contacts',
    description: 'Download team contacts as a CSV file.',
  },
  'analytics.view-team': {
    label: 'See team analytics',
    description: 'Compare views, exchanges and leads across members.',
  },
  'cards.manage': {
    label: 'Manage smart cards',
    description: 'Assign cards to members and mark them lost.',
  },
  'profiles.edit-team': {
    label: 'Edit team profiles',
    description: 'Update members’ profiles and the shared company details.',
  },
}

export const STATUS_META: Record<
  MemberStatus,
  { label: string; icon: string; tone: 'ok' | 'warn' | 'off' }
> = {
  active: { label: 'Active', icon: 'pi pi-check-circle', tone: 'ok' },
  invited: { label: 'Invited', icon: 'pi pi-envelope', tone: 'warn' },
  suspended: { label: 'Suspended', icon: 'pi pi-ban', tone: 'off' },
}

export const SOURCE_LABELS: Record<ContactSource, string> = {
  exchange: 'Contact exchange',
  'lead-form': 'Lead form',
  manual: 'Added by hand',
  scan: 'Card scan',
  import: 'Import',
}

export const CARD_STATUS_META: Record<
  CardStatus,
  { label: string; tone: 'ok' | 'warn' | 'off' | 'neutral' }
> = {
  active: { label: 'Active', tone: 'ok' },
  unassigned: { label: 'Unassigned', tone: 'neutral' },
  lost: { label: 'Lost', tone: 'warn' },
  deactivated: { label: 'Deactivated', tone: 'off' },
}

export const RANGE_OPTIONS: { value: AnalyticsRange; label: string; long: string }[] = [
  { value: '7d', label: '7 days', long: 'previous 7 days' },
  { value: '30d', label: '30 days', long: 'previous 30 days' },
  { value: '90d', label: '90 days', long: 'previous 90 days' },
  { value: '12m', label: '12 months', long: 'previous 12 months' },
]

export const PLAN_LABELS: Record<'starter' | 'business' | 'enterprise', string> = {
  starter: 'Starter',
  business: 'Business',
  enterprise: 'Enterprise',
}
