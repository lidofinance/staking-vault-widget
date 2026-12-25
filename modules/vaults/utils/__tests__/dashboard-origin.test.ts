import { jest } from '@jest/globals';
import { type Address, getContractAddress, zeroAddress } from 'viem';

import { getDashboardOrigin, isFactoryPair } from '../dashboard-origin';

const FACTORY: Address = '0x1111111111111111111111111111111111111111';
const OLD_FACTORY: Address = '0x2222222222222222222222222222222222222222';
const OTHER: Address = '0x3333333333333333333333333333333333333333';

const at = (nonce: number, from = FACTORY) =>
  getContractAddress({ from, nonce: BigInt(nonce) });

// two vaults created: nonces 1-4 are used, the next one is 5
const NONCE = 5;

const reader =
  (previousFactory: Address = zeroAddress) =>
  async (factory: Address) => ({
    nonce: NONCE,
    previousFactory: factory === FACTORY ? previousFactory : zeroAddress,
  });

describe('isFactoryPair', () => {
  it('accepts the Dashboard created right after the vault', () => {
    expect(isFactoryPair(FACTORY, NONCE, at(1), at(2))).toBe(true);
    expect(isFactoryPair(FACTORY, NONCE, at(3), at(4))).toBe(true);
  });

  it('refuses a contract the factory did not create', () => {
    expect(isFactoryPair(FACTORY, NONCE, at(1), OTHER)).toBe(false);
  });

  it('refuses the Dashboard of another vault', () => {
    expect(isFactoryPair(FACTORY, NONCE, at(1), at(4))).toBe(false);
  });

  it('refuses a vault the factory did not create', () => {
    expect(isFactoryPair(FACTORY, NONCE, OTHER, at(2))).toBe(false);
  });

  it('does not look past the used nonces', () => {
    expect(isFactoryPair(FACTORY, NONCE, at(4), at(5))).toBe(false);
  });
});

describe('getDashboardOrigin', () => {
  it('returns factory for a factory pair', async () => {
    await expect(
      getDashboardOrigin(FACTORY, at(1), at(2), reader()),
    ).resolves.toBe('factory');
  });

  it('returns foreign for a Dashboard from elsewhere', async () => {
    await expect(
      getDashboardOrigin(FACTORY, at(1), OTHER, reader(OLD_FACTORY)),
    ).resolves.toBe('foreign');
  });

  it('finds a pair created by the previous factory', async () => {
    await expect(
      getDashboardOrigin(
        FACTORY,
        at(1, OLD_FACTORY),
        at(2, OLD_FACTORY),
        reader(OLD_FACTORY),
      ),
    ).resolves.toBe('factory');
  });

  it('returns unknown when the factory cannot be read', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(
      getDashboardOrigin(FACTORY, at(1), at(2), async () => {
        throw new Error('rpc');
      }),
    ).resolves.toBe('unknown');
  });
});
