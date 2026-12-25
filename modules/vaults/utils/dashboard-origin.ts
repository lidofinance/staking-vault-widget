import {
  type Address,
  getContractAddress,
  isAddressEqual,
  zeroAddress,
} from 'viem';

export type DashboardOrigin = 'factory' | 'foreign' | 'unknown';

type FactoryReader = (factory: Address) => Promise<{
  nonce: number;
  previousFactory: Address;
}>;

/**
 * VaultFactory creates a StakingVault and its Dashboard one right after another,
 * so a vault deployed at factory nonce `n` has its Dashboard at nonce `n + 1`.
 */
export const isFactoryPair = (
  factory: Address,
  factoryNonce: number,
  vault: Address,
  dashboard: Address,
): boolean => {
  const addressAt = (nonce: number) =>
    getContractAddress({ from: factory, nonce: BigInt(nonce) });

  // contract nonces start at 1, `factoryNonce` is the next unused one
  for (let nonce = 1; nonce < factoryNonce - 1; nonce++) {
    if (isAddressEqual(addressAt(nonce), vault)) {
      return isAddressEqual(addressAt(nonce + 1), dashboard);
    }
  }
  return false;
};

export const getDashboardOrigin = async (
  factory: Address,
  vault: Address,
  dashboard: Address,
  readFactory: FactoryReader,
): Promise<DashboardOrigin> => {
  try {
    let current = factory;
    while (current !== zeroAddress) {
      const { nonce, previousFactory } = await readFactory(current);
      if (isFactoryPair(current, nonce, vault, dashboard)) return 'factory';
      current = previousFactory;
    }
    return 'foreign';
  } catch (error) {
    console.warn('[getDashboardOrigin] check failed', error);
    return 'unknown';
  }
};
