import { useVault } from 'modules/vaults';

import { useVerificationBannerDefender } from './use-verification-banner-state';

import type { AdditionalVerificationAction } from '../types';

export const useDisableFormByVerification = (
  action: AdditionalVerificationAction,
): boolean => {
  const state = useVerificationBannerDefender(action);
  const { activeVault } = useVault();
  return (
    activeVault?.dashboardOrigin !== 'factory' ||
    state.isNotOwnerErrorVisible ||
    state.isMultipleOwnersErrorVisible ||
    state.isUnguaranteedDepositsErrorVisible
  );
};
