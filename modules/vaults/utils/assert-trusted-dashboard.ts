import invariant from 'tiny-invariant';

import type { DashboardOrigin } from './dashboard-origin';

/** Guard for actions that put funds into a stVault */
export const assertTrustedDashboard = (vault: {
  dashboardOrigin: DashboardOrigin;
}) => {
  invariant(
    vault.dashboardOrigin === 'factory',
    '[assertTrustedDashboard] Dashboard origin is not verified',
  );
};
