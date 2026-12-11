import type { AudiencePreview } from '../app/navigation/types';

// Development-only UI examples. Never use these as API responses or session data.
export const galleryCopy = {
  eyebrow: 'SERVORYX / DESIGN STUDIO',
  title: 'Made for good work.',
  notice:
    'Development gallery · examples only. No account or live data is connected.',
  heroEyebrow: 'A STRONG FOUNDATION',
  heroTitle: 'Thoughtful details. Everyday confidence.',
  heroBody: 'Clear controls, calm colors and room for every conversation.',
  controlsTitle: 'Controls that feel familiar',
  controlsBody:
    'Try focus, validation, password visibility and keyboard behavior.',
  fieldLabel: 'Company name',
  fieldHint: 'A local UI example; nothing is submitted.',
  fieldError: 'Enter a name to continue.',
  fieldPlaceholder: 'Your company name',
  passwordLabel: 'Example password',
  notesLabel: 'Example notes',
  notesPlaceholder: 'Add a few details to see how longer text feels.',
  searchLabel: 'Example search',
  serviceLabel: 'Service type',
  check: 'Check example',
  checking: 'Checking example…',
  disabled: 'Unavailable action',
  sheetButton: 'Reset example',
  confirmTitle: 'Reset the gallery form?',
  confirmBody: 'Only these local example fields will be cleared.',
  confirmAction: 'Reset fields',
  validMessage: 'Example input is valid. Nothing was saved.',
  detailsTitle: 'A little more clarity',
  detailsBody: 'Labels carry meaning, even without color.',
  verified: 'Verified example',
  pending: 'Pending example',
  rejected: 'Needs attention',
  longText:
    'A very long plumbing and electrical company name that should wrap comfortably at larger text sizes',
  statesTitle: 'Every state, considered',
  statesBody:
    'Switch between component states. Retry is a local interaction example.',
  stateLabel: 'Preview state',
  errorTitle: 'We couldn’t load this example',
  errorBody: 'Your entered details stay here while you try again.',
  emptyTitle: 'Room for what comes next',
  emptyBody: 'New conversations will have a clear place to begin.',
  loading: 'Loading example content',
  unavailableTitle: 'This example is unavailable',
  unavailableBody: 'Try another option while access is unavailable.',
  permissionTitle: 'Your access has changed',
  permissionBody: 'Refresh your access before continuing in this workspace.',
  retryTitle: 'Retry interaction received',
  retryBody: 'This is a local gallery example; no network request was sent.',
  navigationTitle: 'One system. Every audience.',
  navigationBody:
    'Layout previews only. These routes do not sign in or grant access.',
  previewNotice: 'Development layout preview · no authenticated session',
  dark: 'Preview dark theme',
  light: 'Return to light theme',
} as const;

export const serviceOptions = [
  { value: 'PLUMBING', label: 'Plumbing' },
  { value: 'ELECTRICAL', label: 'Electrical' },
] as const;
export const stateOptions = [
  { value: 'error', label: 'Error and retry' },
  { value: 'loading', label: 'Loading' },
  { value: 'empty', label: 'Empty' },
  { value: 'offline', label: 'Offline' },
  { value: 'unavailable', label: 'Unavailable' },
  { value: 'permission', label: 'Permission changed' },
] as const;
export type GalleryState = (typeof stateOptions)[number]['value'];
export const rolePreviews: ReadonlyArray<{
  label: string;
  description: string;
  target: AudiencePreview;
}> = [
  {
    label: 'Customer',
    description: 'Explore · Inquiries · Account',
    target: { audience: 'CUSTOMER', role: 'CUSTOMER' },
  },
  {
    label: 'Owner',
    description: 'Overview · Workspace · Inquiries · Account',
    target: { audience: 'COMPANY', role: 'OWNER' },
  },
  {
    label: 'Manager',
    description: 'Overview · Assigned · Inquiries · Account',
    target: { audience: 'COMPANY', role: 'MANAGER' },
  },
  {
    label: 'Admin',
    description: 'Overview · Verification · Reports · More',
    target: { audience: 'COMPANY', role: 'ADMIN' },
  },
];
