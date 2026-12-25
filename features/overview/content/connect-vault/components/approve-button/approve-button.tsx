import { useCallback } from 'react';

import { useVault, useVaultConfirmingRoles, vaultTexts } from 'modules/vaults';
import { useDappStatus } from 'modules/web3';

import { useConnectVault } from 'features/overview/hooks';

import { ButtonStyled } from './styles';

const { action } = vaultTexts.metrics.connectVault;

export const ApproveButton = () => {
  const { address } = useDappStatus();
  const { activeVault } = useVault();
  const { connectVault } = useConnectVault();
  const { hasAdmin } = useVaultConfirmingRoles();

  const onClick = useCallback(async () => {
    await connectVault();
  }, [connectVault]);

  if (!address || !hasAdmin) {
    return null;
  }

  return (
    <ButtonStyled
      size="xs"
      onClick={onClick}
      disabled={activeVault?.dashboardOrigin !== 'factory'}
    >
      {action}
    </ButtonStyled>
  );
};
