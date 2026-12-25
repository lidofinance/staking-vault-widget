import { useMemo } from 'react';
import Link from 'next/link';
import { External } from '@lidofinance/lido-ui';
import { useWatch } from 'react-hook-form';

import { useDappStatus } from 'modules/web3';
import { getEtherscanAddressLink } from 'utils/etherscan';

import { MainSettingsFormValidatedValues } from 'features/settings/main/types';

export const RecipientEtherscan = () => {
  // the dApp chain: the vault lives there, whatever network the wallet is on
  const { chainId } = useDappStatus();
  const nodeOperatorFeeRecipient = useWatch<MainSettingsFormValidatedValues>({
    name: 'feeRecipient',
  }) as string;
  const link = useMemo(
    () => getEtherscanAddressLink(chainId, nodeOperatorFeeRecipient ?? ''),
    [chainId, nodeOperatorFeeRecipient],
  );

  return (
    <Link target="_blank" href={link}>
      <External />
    </Link>
  );
};
