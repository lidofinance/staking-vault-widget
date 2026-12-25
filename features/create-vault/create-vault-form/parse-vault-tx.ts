import {
  type Address,
  type Hash,
  decodeFunctionData,
  isAddressEqual,
  parseEventLogs,
} from 'viem';

import { VaultFactoryAbi } from '@lidofinance/lido-ethereum-sdk/stvault';

import type { TransactionResponse } from 'modules/web3';
import { getAccountLogs } from 'modules/web3/utils/user-operations';

export type VaultFactoryResolver = (
  chainId: TransactionResponse['chainId'],
) => Address | undefined;

type ParsedVaultTx = {
  vaultAddress: Address | null;
  txHash: Hash | null;
};

/** The default admin the sent tx asked the factory for. */
const getRequestedOwner = ({ transactions }: TransactionResponse) => {
  const call = decodeFunctionData({
    abi: VaultFactoryAbi,
    data: transactions[0].data,
  });
  return call.functionName === 'createVaultWithDashboard'
    ? call.args[0]
    : undefined;
};

/**
 * Extracts the created vault address from the user's own create-vault tx.
 *
 * Only the on-chain receipt is read. A wallet's `callStatus` may lack the logs or
 * report success for a reverted operation, so nothing but the tx hash is taken
 * from it. In a shared 4337 bundle only the logs of the sender's operations are
 * considered. A vault counts if the factory reports it with the owner the sent tx
 * asked for, which rules out the hash of someone else's tx. Anything but exactly
 * one such vault yields `null`.
 *
 * The factory is resolved for the chain the tx was submitted on
 * (`result.chainId`), not the currently connected one, so the result survives
 * a network switch after submission.
 */
export const parseVaultTx = (
  result: TransactionResponse,
  resolveFactory: VaultFactoryResolver,
): ParsedVaultTx => {
  const receipt = result.receipts?.at(-1);
  const factoryAddress = resolveFactory(result.chainId);
  const txHash = receipt?.transactionHash ?? null;

  if (!factoryAddress || !receipt) return { vaultAddress: null, txHash };

  const factoryLogs = getAccountLogs(receipt.logs, result.account).filter(
    (log) => isAddressEqual(log.address, factoryAddress),
  );

  const requestedOwner = getRequestedOwner(result);

  const created = parseEventLogs({
    abi: VaultFactoryAbi,
    logs: factoryLogs,
    strict: true,
    eventName: 'DashboardCreated',
  }).filter(
    ({ args }) =>
      !!requestedOwner && isAddressEqual(args.admin, requestedOwner),
  );

  if (created.length !== 1) return { vaultAddress: null, txHash };

  return { vaultAddress: created[0].args.vault, txHash };
};
