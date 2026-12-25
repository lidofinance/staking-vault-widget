import {
  encodeAbiParameters,
  encodeEventTopics,
  encodeFunctionData,
  parseAbiParameters,
  zeroAddress,
  type Address,
  type Hex,
} from 'viem';
import {
  entryPoint06Address,
  entryPoint07Abi,
  entryPoint07Address,
  entryPoint08Address,
  entryPoint09Address,
} from 'viem/account-abstraction';
import { VaultFactoryAbi } from '@lidofinance/lido-ethereum-sdk/stvault';

import type { TransactionResponse } from 'modules/web3';
import { parseVaultTx, type VaultFactoryResolver } from '../parse-vault-tx';

const FACTORY: Address = '0x1111111111111111111111111111111111111111';
const OTHER_EMITTER: Address = '0x2222222222222222222222222222222222222222';
const OUR_VAULT: Address = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const FOREIGN_VAULT: Address = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const ACCOUNT: Address = '0xcccccccccccccccccccccccccccccccccccccccc';
const OTHER_ACCOUNT: Address = '0xdddddddddddddddddddddddddddddddddddddddd';
const OWNER: Address = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';
const DASHBOARD: Address = '0xffffffffffffffffffffffffffffffffffffffff';
const TX_HASH: Hex = `0x${'ab'.repeat(32)}`;
const USER_OP_HASH: Hex = `0x${'cd'.repeat(32)}`;

const MAINNET = 1;
const HOODI = 560048;
const HOODI_FACTORY: Address = '0x3333333333333333333333333333333333333333';

const FACTORIES: Record<number, Address> = {
  [MAINNET]: FACTORY,
  [HOODI]: HOODI_FACTORY,
};
const resolveFactory: VaultFactoryResolver = (chainId) => FACTORIES[chainId];
const noFactory: VaultFactoryResolver = () => undefined;

type TestLog = { address: Address; data: Hex; topics: [Hex, ...Hex[]] };

// the two events the factory emits for a new vault
const creationLogs = (
  vault: Address,
  { emitter = FACTORY, owner = OWNER } = {},
): TestLog[] => [
  {
    address: emitter,
    data: '0x',
    topics: encodeEventTopics({
      abi: VaultFactoryAbi,
      eventName: 'VaultCreated',
      args: { vault },
    }) as [Hex, ...Hex[]],
  },
  {
    address: emitter,
    data: '0x',
    topics: encodeEventTopics({
      abi: VaultFactoryAbi,
      eventName: 'DashboardCreated',
      args: { dashboard: DASHBOARD, vault, admin: owner },
    }) as [Hex, ...Hex[]],
  },
];

const createVaultCall = (owner: Address) => ({
  to: FACTORY,
  data: encodeFunctionData({
    abi: VaultFactoryAbi,
    functionName: 'createVaultWithDashboard',
    args: [owner, OTHER_EMITTER, OTHER_EMITTER, 100n, 3600n, []],
  }),
});

const beforeExecutionLog = (
  entryPoint: Address = entryPoint07Address,
): TestLog => ({
  address: entryPoint,
  data: '0x',
  topics: encodeEventTopics({
    abi: entryPoint07Abi,
    eventName: 'BeforeExecution',
  }) as [Hex, ...Hex[]],
});

const userOperationLog = (
  sender: Address,
  entryPoint: Address = entryPoint07Address,
  success = true,
): TestLog => ({
  address: entryPoint,
  data: encodeAbiParameters(
    parseAbiParameters('uint256, bool, uint256, uint256'),
    [0n, success, 0n, 0n],
  ),
  topics: encodeEventTopics({
    abi: entryPoint07Abi,
    eventName: 'UserOperationEvent',
    args: { userOpHash: USER_OP_HASH, sender, paymaster: zeroAddress },
  }) as [Hex, ...Hex[]],
});

const txResult = (logs: TestLog[], chainId: number = MAINNET) =>
  ({
    chainId,
    account: ACCOUNT,
    transactions: [createVaultCall(OWNER)],
    isAA: false,
    lastTxBlock: 1n,
    receipts: [{ transactionHash: TX_HASH, blockNumber: 1n, logs }],
  }) as unknown as TransactionResponse;

const lower = (value: string | null) => value?.toLowerCase() ?? null;

const parseVault = (logs: TestLog[]) =>
  lower(parseVaultTx(txResult(logs), resolveFactory).vaultAddress);

describe('parseVaultTx', () => {
  it('returns the single VaultCreated emitted by the factory', () => {
    const result = parseVaultTx(
      txResult([...creationLogs(OUR_VAULT)]),
      resolveFactory,
    );
    expect(lower(result.vaultAddress)).toBe(OUR_VAULT);
    expect(result.txHash).toBe(TX_HASH);
  });

  it('ignores VaultCreated events from a non-factory emitter', () => {
    expect(
      parseVault([...creationLogs(FOREIGN_VAULT, { emitter: OTHER_EMITTER })]),
    ).toBeNull();
  });

  it('ignores a vault requested with another owner (a foreign tx hash)', () => {
    expect(
      parseVault(creationLogs(FOREIGN_VAULT, { owner: OTHER_ACCOUNT })),
    ).toBeNull();
  });

  it('picks the vault with the requested owner', () => {
    expect(
      parseVault([
        ...creationLogs(FOREIGN_VAULT, { owner: OTHER_ACCOUNT }),
        ...creationLogs(OUR_VAULT),
      ]),
    ).toBe(OUR_VAULT);
  });

  it('returns null when two vaults have the requested owner', () => {
    expect(
      parseVault([...creationLogs(OUR_VAULT), ...creationLogs(FOREIGN_VAULT)]),
    ).toBeNull();
  });

  it('returns null vault but keeps txHash when there are no events', () => {
    const result = parseVaultTx(txResult([]), resolveFactory);
    expect(result.vaultAddress).toBeNull();
    expect(result.txHash).toBe(TX_HASH);
  });

  it('returns null vault when the factory address is unknown', () => {
    const result = parseVaultTx(
      txResult([...creationLogs(OUR_VAULT)]),
      noFactory,
    );
    expect(result.vaultAddress).toBeNull();
    expect(result.txHash).toBe(TX_HASH);
  });

  describe('ERC-4337 bundle', () => {
    it.each([
      ['0.6', entryPoint06Address],
      ['0.7', entryPoint07Address],
      ['0.8', entryPoint08Address],
      ['0.9', entryPoint09Address],
    ])(
      'takes only the vault of the account operation (v%s)',
      (_, entryPoint) => {
        const own = [
          ...creationLogs(OUR_VAULT),
          userOperationLog(ACCOUNT, entryPoint),
        ];
        const foreign = [
          ...creationLogs(FOREIGN_VAULT),
          userOperationLog(OTHER_ACCOUNT, entryPoint),
        ];
        const start = beforeExecutionLog(entryPoint);

        expect(parseVault([start, ...own, ...foreign])).toBe(OUR_VAULT);
        expect(parseVault([start, ...foreign, ...own])).toBe(OUR_VAULT);
      },
    );

    it('returns null when only another operation created a vault', () => {
      expect(
        parseVault([
          beforeExecutionLog(),
          userOperationLog(ACCOUNT, entryPoint07Address, false),
          ...creationLogs(FOREIGN_VAULT),
          userOperationLog(OTHER_ACCOUNT),
        ]),
      ).toBeNull();
    });

    it('returns null when the account has no operation in the bundle', () => {
      expect(
        parseVault([
          beforeExecutionLog(),
          ...creationLogs(FOREIGN_VAULT),
          userOperationLog(OTHER_ACCOUNT),
        ]),
      ).toBeNull();
    });

    it('takes nothing from a reverted operation (paymaster postOp)', () => {
      expect(
        parseVault([
          beforeExecutionLog(),
          ...creationLogs(FOREIGN_VAULT),
          userOperationLog(ACCOUNT, entryPoint07Address, false),
        ]),
      ).toBeNull();
    });

    it('does not count logs emitted before the execution', () => {
      expect(
        parseVault([
          ...creationLogs(FOREIGN_VAULT),
          beforeExecutionLog(),
          userOperationLog(ACCOUNT),
        ]),
      ).toBeNull();
    });

    it('does not trust a UserOperationEvent forged by another contract', () => {
      expect(
        parseVault([
          beforeExecutionLog(),
          userOperationLog(ACCOUNT, entryPoint07Address, false),
          ...creationLogs(FOREIGN_VAULT),
          userOperationLog(ACCOUNT, OTHER_EMITTER),
          userOperationLog(OTHER_ACCOUNT),
        ]),
      ).toBeNull();
    });

    it('returns null for a bundle of an unknown EntryPoint', () => {
      expect(
        parseVault([
          beforeExecutionLog(OTHER_EMITTER),
          ...creationLogs(OUR_VAULT),
          userOperationLog(ACCOUNT, OTHER_EMITTER),
        ]),
      ).toBeNull();
    });
  });

  describe('wallet call status', () => {
    const aaResult = (chainLogs: TestLog[], walletLogs: TestLog[]) =>
      ({
        ...txResult(chainLogs),
        isAA: true,
        callStatus: {
          status: 'success',
          receipts: [
            { status: 'success', transactionHash: TX_HASH, logs: walletLogs },
          ],
        },
      }) as unknown as TransactionResponse;

    it('is not needed to find the vault (Ambire returns no logs)', () => {
      const result = parseVaultTx(
        aaResult([...creationLogs(OUR_VAULT)], []),
        resolveFactory,
      );
      expect(lower(result.vaultAddress)).toBe(OUR_VAULT);
    });

    it('cannot bring in a vault the account did not create', () => {
      const result = parseVaultTx(
        aaResult(
          [
            beforeExecutionLog(),
            userOperationLog(ACCOUNT, entryPoint07Address, false),
            ...creationLogs(FOREIGN_VAULT),
            userOperationLog(OTHER_ACCOUNT),
          ],
          [...creationLogs(FOREIGN_VAULT)],
        ),
        resolveFactory,
      );
      expect(result.vaultAddress).toBeNull();
    });
  });

  describe('network switch after submission', () => {
    it('resolves the factory for the submission chain, not the current one', () => {
      const calls: number[] = [];
      const tracking: VaultFactoryResolver = (chainId) => {
        calls.push(chainId);
        return resolveFactory(chainId);
      };

      // submitted on Hoodi; the UI may since have switched to Mainnet,
      // but the parser must only consult the chain stored in the result
      const result = parseVaultTx(
        txResult(
          [...creationLogs(OUR_VAULT, { emitter: HOODI_FACTORY })],
          HOODI,
        ),
        tracking,
      );

      expect(calls).toEqual([HOODI]);
      expect(lower(result.vaultAddress)).toBe(OUR_VAULT);
    });

    it('rejects events from another chain factory', () => {
      const result = parseVaultTx(
        txResult(
          [...creationLogs(OUR_VAULT, { emitter: HOODI_FACTORY })],
          MAINNET,
        ),
        resolveFactory,
      );
      expect(result.vaultAddress).toBeNull();
      expect(result.txHash).toBe(TX_HASH);
    });
  });
});
