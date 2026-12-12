export const partnerServices = {
  CATALOG: 'Catalogue and photography',
  LOGISTICS: 'Shipping and fulfilment',
  ACCOUNTING: 'Accounting and tax support',
  ONBOARDING: 'Seller onboarding and training',
} as const;

export function serviceLabel(service: string) {
  return partnerServices[service as keyof typeof partnerServices] ?? service;
}

export function readableStatus(status: string) {
  return status.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase());
}
