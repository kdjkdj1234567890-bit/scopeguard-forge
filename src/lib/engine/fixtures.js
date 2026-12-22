'use strict';

/**
 * Demo fixtures: a realistic fixed-price SOW for a retail commerce platform,
 * plus requests that a delivery team actually receives. Used by the test suite
 * and by the "Load demo project" button so judges can see the dashboard with
 * data in one click.
 */

const DEMO_SOW = {
  projectKey: 'ACME',
  client: 'Acme Retail Group',
  currency: 'USD',
  version: 3,
  rateCard: {
    defaultHourlyRate: 85,
    roles: { engineering: 85, design: 75, qa: 65, pm: 95, devops: 95, security: 110, content: 60 },
    teamCapacityHoursPerWeek: 80
  },
  deliverables: [
    {
      id: 'D1',
      title: 'Storefront redesign (desktop + responsive web)',
      description:
        'Redesign and implement the customer-facing storefront: home page, hero area, category pages, product detail page and footer. Includes two rounds of design revisions.',
      keywords: ['storefront', 'homepage', 'home page', 'hero', 'category', 'product', 'footer', 'redesign', 'responsive'],
      estimatedHours: 160,
      includedRevisions: 2,
      revisionsUsed: 1,
      role: 'design'
    },
    {
      id: 'D2',
      title: 'Checkout flow with Stripe payments',
      description:
        'Implement the web checkout flow: cart review, address, Stripe card payment, order confirmation email. Two revision rounds.',
      keywords: ['checkout', 'cart', 'stripe', 'payment', 'order', 'confirmation'],
      estimatedHours: 120,
      includedRevisions: 2,
      revisionsUsed: 0,
      role: 'engineering'
    },
    {
      id: 'D3',
      title: 'Reporting module: 4 standard sales reports',
      description:
        'Build four standard sales reports (daily revenue, top products, conversion funnel, refunds) with CSV export, visible in the admin dashboard.',
      keywords: ['report', 'sales', 'revenue', 'conversion', 'refund', 'csv', 'dashboard'],
      estimatedHours: 80,
      includedRevisions: 2,
      revisionsUsed: 2,
      role: 'engineering'
    },
    {
      id: 'D4',
      title: 'Admin panel: roles and permissions',
      description:
        'Admin panel with three roles (admin, merchandiser, support), per-role permissions and an audit log of admin actions.',
      keywords: ['admin', 'roles', 'permissions', 'audit', 'log', 'users'],
      estimatedHours: 64,
      includedRevisions: 2,
      revisionsUsed: 0,
      role: 'engineering'
    },
    {
      id: 'D5',
      title: 'Product search and faceted filters',
      description:
        'Keyword search across products with faceted filters (category, price, size, colour) and relevance ranking.',
      keywords: ['search', 'filter', 'facet', 'ranking', 'price', 'size', 'colour'],
      estimatedHours: 96,
      includedRevisions: 2,
      revisionsUsed: 0,
      role: 'engineering'
    },
    {
      id: 'D6',
      title: 'Content migration of 1,200 product pages',
      description:
        'Migrate 1,200 existing product pages including images and descriptions into the new platform with URL redirects.',
      keywords: ['migration', 'product pages', 'images', 'redirect', 'content'],
      estimatedHours: 72,
      includedRevisions: 1,
      revisionsUsed: 0,
      role: 'engineering'
    },
    {
      id: 'D7',
      title: 'QA, launch and 30 days of warranty support',
      description:
        'Regression testing, launch runbook, production cutover and 30 days of defect warranty after go-live.',
      keywords: ['qa', 'testing', 'launch', 'cutover', 'warranty', 'defect'],
      estimatedHours: 40,
      includedRevisions: 1,
      revisionsUsed: 0,
      role: 'qa'
    }
  ],
  exclusions: [
    { id: 'X1', text: 'Native mobile applications for iOS or Android are out of scope.', keywords: ['native', 'mobile', 'ios', 'android', 'app', 'tablet'] },
    { id: 'X2', text: 'ERP integration (SAP, NetSuite, Oracle) is out of scope.', keywords: ['erp', 'sap', 'netsuite', 'oracle', 'inventory sync'] },
    { id: 'X3', text: 'Localization and translation beyond English is out of scope.', keywords: ['translation', 'localization', 'language', 'korean', 'japanese', 'multilingual'] },
    { id: 'X4', text: 'Custom AI, machine learning and recommendation models are out of scope.', keywords: ['ai', 'ml', 'recommendation', 'model', 'chatbot'] },
    { id: 'X5', text: 'GDPR, SOC 2 and any formal compliance certification or legal audit are out of scope.', keywords: ['gdpr', 'soc2', 'compliance', 'audit', 'certification', 'wcag', 'accessibility'] },
    { id: 'X6', text: 'Training beyond two workshops and ongoing content copywriting are out of scope.', keywords: ['training', 'workshop', 'copywriting', 'content writing'] }
  ],
  assumptions: [
    'Client supplies brand assets and product imagery within 5 business days of kickoff.',
    'Stripe account is verified and merchant onboarding is completed by the client.',
    'Single region deployment (EU) with up to 20,000 monthly orders.',
    'Client provides access to the legacy product database before the migration sprint.'
  ],
  support: { included: true, includedHoursPerMonth: 0, warrantyDays: 30 },
  changeControl: {
    noticeDays: 5,
    escalationContact: 'Project manager',
    notes: 'Any work outside the deliverables above requires a signed change request before it starts.'
  }
};

const DEMO_REQUESTS = [
  {
    key: 'ACME-142',
    summary: 'Add a wishlist feature to the storefront',
    description:
      'Customers keep asking to save products for later. Add a wishlist button on the product page and a wishlist page in the account area.',
    requester: 'Acme marketing',
    decision: 'approved_change',
    daysAgo: 21
  },
  {
    key: 'ACME-147',
    summary: 'We also need a native iOS and Android app for loyalty members',
    description:
      'The board wants a mobile app this quarter so members can browse and pay from their phone.',
    requester: 'Acme CEO',
    decision: 'declined',
    daysAgo: 19
  },
  {
    key: 'ACME-151',
    summary: 'Integrate SAP ERP to sync inventory and orders every 15 minutes',
    description:
      'Please connect the shop to our SAP ERP so stock levels and orders stay in sync in near real time.',
    requester: 'Acme operations',
    decision: 'open',
    daysAgo: 17
  },
  {
    key: 'ACME-158',
    summary: 'Add 3 more regional sales reports to the dashboard',
    description:
      'We need separate revenue reports for Korea, Japan and Germany in addition to the standard four reports.',
    requester: 'Acme finance',
    decision: 'open',
    daysAgo: 14
  },
  {
    key: 'ACME-160',
    summary: 'Translate the checkout into Korean and Japanese',
    description:
      'Launch markets include Korea and Japan, so the whole checkout flow needs Korean and Japanese translations.',
    requester: 'Acme expansion team',
    decision: 'open',
    daysAgo: 12
  },
  {
    key: 'ACME-163',
    summary: 'Another round of design changes on the homepage hero',
    description:
      'The hero feels flat. Please redo the hero section with a new layout and a second design iteration, one more round after this one.',
    requester: 'Acme brand',
    decision: 'free_concession',
    daysAgo: 11
  },
  {
    key: 'ACME-165',
    summary: 'Checkout throws an error when a card is declined',
    description:
      'When a test card is declined the checkout page shows a stack trace and the cart is lost. This is a defect in the checkout flow we already delivered.',
    requester: 'Acme support',
    decision: 'open',
    daysAgo: 9
  },
  {
    key: 'ACME-168',
    summary: 'Build a customer loyalty points system',
    description:
      'Add points for every purchase, tier levels and redemption at checkout. This is a new feature for the loyalty programme.',
    requester: 'Acme marketing',
    decision: 'open',
    daysAgo: 8
  },
  {
    key: 'ACME-171',
    summary: 'Add SSO login with Okta for the admin panel',
    description:
      'Our staff should sign in to the admin panel through Okta single sign-on instead of email and password.',
    requester: 'Acme IT',
    decision: 'open',
    daysAgo: 6
  },
  {
    key: 'ACME-174',
    summary: 'Bulk import 50,000 historical orders from our old platform',
    description:
      'Import all historical orders and customer records from the legacy platform, including line items and refunds, and backfill the reporting data.',
    requester: 'Acme finance',
    decision: 'open',
    daysAgo: 5
  },
  {
    key: 'ACME-176',
    summary: 'Make the product listing page load in under one second',
    description:
      'Page speed is too slow on mobile networks. Optimise the listing page performance, image loading and caching.',
    requester: 'Acme marketing',
    decision: 'open',
    daysAgo: 3
  },
  {
    key: 'ACME-178',
    summary: 'Prepare a WCAG 2.2 accessibility audit report',
    description:
      'We need a formal accessibility audit against WCAG 2.2 AA with a written report for our public tender.',
    requester: 'Acme legal',
    decision: 'open',
    daysAgo: 2
  },
  {
    key: 'ACME-180',
    summary: 'Update the footer copyright year and support phone number',
    description: 'Small content update in the storefront footer: change the year to 2026 and the phone number.',
    requester: 'Acme marketing',
    decision: 'open',
    daysAgo: 1
  },
  {
    key: 'ACME-181',
    summary: 'Implement the checkout flow with Stripe card payments',
    description:
      'Build the checkout flow we agreed: cart review, delivery address, Stripe card payment and order confirmation email.',
    requester: 'Acme PM',
    decision: 'open',
    daysAgo: 0
  }
];

module.exports = { DEMO_SOW, DEMO_REQUESTS };
