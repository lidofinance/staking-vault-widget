import {
  encodeAbiParameters,
  encodeEventTopics,
  parseAbiParameters,
  zeroAddress,
  type Address,
  type Hex,
} from 'viem';
import { entryPoint07Abi, entryPoint07Address } from 'viem/account-abstraction';

import { getAccountLogs, isRevertedForAccount } from '../user-operations';

const ACCOUNT: Address = '0xcccccccccccccccccccccccccccccccccccccccc';
const OTHER_ACCOUNT: Address = '0xdddddddddddddddddddddddddddddddddddddddd';
const UNKNOWN_ENTRY_POINT: Address =
  '0x2222222222222222222222222222222222222222';

type TestLog = { address: Address; data: Hex; topics: [Hex, ...Hex[]] };

const postOpLog: TestLog = {
  address: '0x9999999999999999999999999999999999999999',
  data: '0x',
  topics: [`0x${'12'.repeat(32)}`],
};

const userOperationLog = (
  sender: Address,
  success: boolean,
  entryPoint: Address = entryPoint07Address,
): TestLog => ({
  address: entryPoint,
  data: encodeAbiParameters(
    parseAbiParameters('uint256, bool, uint256, uint256'),
    [0n, success, 0n, 0n],
  ),
  topics: encodeEventTopics({
    abi: entryPoint07Abi,
    eventName: 'UserOperationEvent',
    args: {
      userOpHash: `0x${'cd'.repeat(32)}`,
      sender,
      paymaster: zeroAddress,
    },
  }) as [Hex, ...Hex[]],
});

const isReverted = (
  logs: TestLog[],
  status: 'success' | 'reverted' = 'success',
) => isRevertedForAccount({ status, logs: logs as never }, ACCOUNT);

describe('isRevertedForAccount', () => {
  it('is true for a reverted tx', () => {
    expect(isReverted([], 'reverted')).toBe(true);
  });

  it('is false for a successful tx that is not a bundle', () => {
    expect(isReverted([postOpLog])).toBe(false);
  });

  it('is true when the account operation failed in a successful bundle', () => {
    expect(
      isReverted([
        userOperationLog(ACCOUNT, false),
        userOperationLog(OTHER_ACCOUNT, true),
      ]),
    ).toBe(true);
  });

  it('is false when only someone else failed in the bundle', () => {
    expect(
      isReverted([
        userOperationLog(OTHER_ACCOUNT, false),
        userOperationLog(ACCOUNT, true),
      ]),
    ).toBe(false);
  });

  it('is false when one of the account operations succeeded', () => {
    expect(
      isReverted([
        userOperationLog(ACCOUNT, false),
        userOperationLog(ACCOUNT, true),
      ]),
    ).toBe(false);
  });

  it('does not guess when the account has no operation in the bundle', () => {
    expect(isReverted([userOperationLog(OTHER_ACCOUNT, false)])).toBe(false);
  });

  it('does not guess for an unknown EntryPoint', () => {
    expect(
      isReverted([userOperationLog(ACCOUNT, false, UNKNOWN_ENTRY_POINT)]),
    ).toBe(false);
  });
});

describe('getAccountLogs', () => {
  it('leaves out a reverted operation together with its paymaster logs', () => {
    expect(
      getAccountLogs([postOpLog, userOperationLog(ACCOUNT, false)], ACCOUNT),
    ).toEqual([]);
  });
});
