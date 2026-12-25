import { useMemo } from 'react';
import Link from 'next/link';

import { Button } from '@lidofinance/lido-ui';

import { appPaths } from 'consts/routing';
import { vaultTexts } from 'modules/vaults';
import { Hint, TxLinkEtherscan } from 'shared/components';
import { parseCreateVaultTx } from 'features/create-vault/create-vault-form/utils';
import { CONFIRM_ENTRIES } from 'features/create-vault/consts';

import {
  SectionContainer,
  FormTitle,
  ConfirmationLabel,
  ConfirmInfoTitle,
  List,
  TextBold,
  ListItemCompact,
  ConfirmAddress,
  ConfirmationEntry,
} from './styles';

import type { TransactionResponse } from 'modules/web3';
import type { CreateVaultFormValues } from 'features/create-vault/types';

const connectionDepositTexts =
  vaultTexts.actions.createVault.fields.connectionDeposit;

type ResultOverviewProps = {
  transactionResult?: TransactionResponse;
  // settings as they were submitted
  values: CreateVaultFormValues;
};

export const ResultOverview = ({
  transactionResult,
  values,
}: ResultOverviewProps) => {
  const { txHash, vaultAddress } = useMemo(() => {
    if (transactionResult) {
      return parseCreateVaultTx(transactionResult);
    }
    return { vaultAddress: null, txHash: null };
  }, [transactionResult]);

  if (!vaultAddress || !txHash) {
    return null;
  }
  return (
    <SectionContainer isShown>
      <FormTitle>New vault has been created</FormTitle>
      <List>
        <ListItemCompact>
          <ConfirmationLabel>Vault address</ConfirmationLabel>
          <ConfirmAddress payload={vaultAddress} />
        </ListItemCompact>
      </List>

      <List>
        <ConfirmInfoTitle>{'Main settings'}</ConfirmInfoTitle>
        {CONFIRM_ENTRIES.map((item) => {
          return (
            <ConfirmationEntry
              {...item}
              key={item.name}
              values={values}
              showHint
            />
          );
        })}
        <ListItemCompact>
          <ConfirmationLabel>
            {connectionDepositTexts.title}
            <Hint text={connectionDepositTexts.description} />
          </ConfirmationLabel>
          <TextBold>1 ETH</TextBold>
        </ListItemCompact>
      </List>

      <Link href={appPaths.vaults.vault(vaultAddress).overview}>
        <Button fullwidth>Go to vault</Button>
      </Link>
      <TxLinkEtherscan txHash={txHash} />
    </SectionContainer>
  );
};
