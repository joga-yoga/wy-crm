import {
  Bell,
  LayoutDashboard,
  MapPinned,
  Monitor,
  Building2,
  Palette,
  Settings,
  UserCog,
  Users,
  Wrench,
} from 'lucide-react'
import { type SidebarData } from '../types'

export const sidebarData: SidebarData = {
  user: {
    name: 'CRM Staff',
    email: 'staff@yoga.marketplace',
    avatar: '/avatars/shadcn.jpg',
  },
  teams: [
    {
      name: 'WY CRM',
      logo: Users,
      plan: 'Internal Staff Management',
    },
  ],
  navGroups: [
    {
      title: 'General',
      items: [
        {
          title: 'Dashboard',
          url: '/',
          icon: LayoutDashboard,
        },
        {
          title: 'CRM Users',
          url: '/crm-users',
          icon: UserCog,
          superadminOnly: true,
        },
        {
          title: 'App Users',
          url: '/admin-users',
          icon: Users,
          superadminOnly: true,
        },
        {
          title: 'Partners',
          url: '/partners',
          icon: Building2,
          superadminOnly: true,
        },
        {
          title: 'Retreats',
          url: '/retreats',
          icon: Building2,
          superadminOnly: true,
        },
        {
          title: 'Workshops',
          url: '/workshops',
          icon: Building2,
          superadminOnly: true,
        },
        {
          title: 'Courses',
          url: '/courses',
          icon: Building2,
          superadminOnly: true,
        },
        {
          title: 'Instructors',
          url: '/instructors',
          icon: Building2,
          superadminOnly: true,
        },
        {
          title: 'Studios',
          url: '/studios',
          icon: Building2,
          superadminOnly: true,
        },
        {
          title: 'Studio directory',
          icon: MapPinned,
          superadminOnly: true,
          items: [
            { title: 'Listings', url: '/directory' },
            { title: 'Cities', url: '/directory/cities' },
            { title: 'Removal requests', url: '/directory/removal-requests' },
          ],
        },
        {
          title: 'Locations',
          url: '/locations',
          icon: Building2,
          superadminOnly: true,
        },
        {
          title: 'Orders',
          url: '/orders',
          icon: Building2,
          superadminOnly: true,
        },
      ],
    },
    {
      title: 'Settings',
      items: [
        {
          title: 'Settings',
          icon: Settings,
          items: [
            {
              title: 'Profile',
              url: '/settings',
              icon: UserCog,
            },
            {
              title: 'Account',
              url: '/settings/account',
              icon: Wrench,
            },
            {
              title: 'Appearance',
              url: '/settings/appearance',
              icon: Palette,
            },
            {
              title: 'Notifications',
              url: '/settings/notifications',
              icon: Bell,
            },
            {
              title: 'Display',
              url: '/settings/display',
              icon: Monitor,
            },
          ],
        },
      ],
    },
  ],
}

export function visibleGroups(isSuperadmin: boolean) {
  return sidebarData.navGroups
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => !item.superadminOnly || isSuperadmin)
        .map((item) => {
          if (!('items' in item) || !item.items) return item
          return {
            ...item,
            items: item.items.filter(
              (subItem) => !subItem.superadminOnly || isSuperadmin
            ),
          }
        }),
    }))
    .filter((group) => group.items.length > 0)
}
