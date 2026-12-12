export const copy = {
  brand: 'Servoryx',
  auth: {
    company: 'Company',
    customer: 'Customer',
    companyCategory: 'Company workspace',
    customerCategory: 'Plumbing & electrical',
    companyHeadline: 'Run your\nservice business.',
    customerHeadline: 'Local service\nstarts here.',
    signIn: 'Sign in',
    signInDescription: 'Use your email and password to continue.',
    signUp: 'Create your account',
    ownerSignUp: 'Create an Owner account',
    signUpDescription: 'Use your email address to get started.',
    ownerSignUpDescription: 'Create your Owner login to get started.',
    newCustomer: 'New to Servoryx?',
    registered: 'Already registered?',
    createLink: 'Create an account',
    namePlaceholder: 'Your full name',
    emailPlaceholder: 'you@example.com',
  },
  common: {
    close: 'Close',
    retry: 'Try again',
    refreshAccess: 'Refresh access',
    offline: 'You’re offline',
    offlineBody: 'Check your connection and try again.',
    loading: 'Loading',
    showPassword: 'Show',
    hidePassword: 'Hide',
    dismiss: 'Dismiss message',
    choose: 'Choose an option',
  },
  shells: {
    Explore: {
      title: 'Find the right expertise',
      body: 'Explore plumbing and electrical services in your area.',
      icon: 'explore',
    },
    Inquiries: {
      title: 'Your conversations',
      body: 'Keep service discussions and estimates together.',
      icon: 'inquiries',
    },
    Account: {
      title: 'Your account',
      body: 'Your profile and preferences, in one place.',
      icon: 'account',
    },
    Overview: {
      title: 'A clearer working day',
      body: 'A home for your company’s next steps.',
      icon: 'overview',
    },
    Workspace: {
      title: 'Your company workspace',
      body: 'Keep your businesses, branches and services organized.',
      icon: 'workspace',
    },
    Assigned: {
      title: 'Your assigned workspace',
      body: 'Work within the businesses, branches and actions shared with you.',
      icon: 'workspace',
    },
    Verification: {
      title: 'Company verification',
      body: 'Review submitted company information in its authorized context.',
      icon: 'verification',
    },
    Reports: {
      title: 'Reported concerns',
      body: 'Handle concerns with the context needed for each case.',
      icon: 'reports',
    },
    More: {
      title: 'Administration',
      body: 'Authorized account, category and moderation tools.',
      icon: 'more',
    },
  },
  companyOverview: {
    OWNER: {
      title: 'Company overview',
      body: 'Keep your company, branches and services organized.',
    },
    MANAGER: {
      title: 'Manager overview',
      body: 'Open the businesses and branches assigned to you.',
    },
    ADMIN: {
      title: 'Admin overview',
      body: 'Review company verification and reported concerns.',
    },
  },
  shellUnavailable: {
    title: 'Connect your account to continue',
    body: 'Your workspace becomes available after sign-in and access checks.',
  },
} as const;
