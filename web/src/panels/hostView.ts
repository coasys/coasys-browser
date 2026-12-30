/**
 * Which tree a rail page mounts. The layer does not draw the page.
 * Settings opens the Node tree: the sheet of the settings is another view, and this branch does not edit it.
 */
const VIEWS: Record<string, string> = {
  dashboard: 'host/dashboard',
  users: 'host/users',
  prices: 'host/prices',
  wallet: 'host/wallet',
  node: 'host/node',
  settings: 'host/node',
  stop: 'host/stop',
};

/** The view name for a rail page. An unknown page is the dashboard. */
export function hostView(page: string): string {
  return VIEWS[page] ?? VIEWS.dashboard;
}

/** Prices and Wallet are not pages of the free rail. */
export function shownPage(free: boolean, page: string): string {
  if (free && (page === 'prices' || page === 'wallet')) return 'dashboard';
  return page;
}
