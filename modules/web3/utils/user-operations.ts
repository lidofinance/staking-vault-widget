import {
  type Address,
  type Log,
  type TransactionReceipt,
  decodeEventLog,
  encodeEventTopics,
  isAddressEqual,
} from 'viem';
import {
  entryPoint06Address,
  entryPoint07Abi,
  entryPoint07Address,
  entryPoint08Address,
  entryPoint09Address,
} from 'viem/account-abstraction';

const ENTRY_POINTS = [
  entryPoint06Address,
  entryPoint07Address,
  entryPoint08Address,
  entryPoint09Address,
];

// the events used here have the same signature in every EntryPoint version
const [BEFORE_EXECUTION] = encodeEventTopics({
  abi: entryPoint07Abi,
  eventName: 'BeforeExecution',
});

type ReceiptLog = Pick<Log, 'address' | 'topics' | 'data'>;

/**
 * The account's user operations among the logs of a tx, or `null` if the tx is
 * not a bundle (has no `UserOperationEvent`).
 *
 * An ERC-4337 bundle runs the operations of many accounts. The EntryPoint emits
 * `BeforeExecution` ahead of the first one and closes each with a
 * `UserOperationEvent` naming its sender and outcome, so the logs between two of
 * these events belong to a single operation. Only the canonical EntryPoints set
 * these boundaries: a bundle of an unknown one yields no operations.
 */
const getAccountOperations = <TLog extends ReceiptLog>(
  logs: TLog[],
  account: Address,
) => {
  const [userOperation, , accountTopic] = encodeEventTopics({
    abi: entryPoint07Abi,
    eventName: 'UserOperationEvent',
    args: { sender: account },
  });

  const operations: { success: boolean; logs: TLog[] }[] = [];
  let operationLogs: TLog[] = [];
  let isBundle = false;

  for (const log of logs) {
    const [topic, , sender] = log.topics;
    const isOperationEnd = topic === userOperation;
    if (isOperationEnd) isBundle = true;

    const isBoundary =
      (isOperationEnd || topic === BEFORE_EXECUTION) &&
      ENTRY_POINTS.some((entryPoint) =>
        isAddressEqual(entryPoint, log.address),
      );

    if (!isBoundary) {
      operationLogs.push(log);
      continue;
    }
    if (isOperationEnd && sender === accountTopic) {
      const { args } = decodeEventLog({
        abi: entryPoint07Abi,
        eventName: 'UserOperationEvent',
        data: log.data,
        topics: log.topics,
      });
      operations.push({ success: args.success, logs: operationLogs });
    }
    operationLogs = [];
  }

  return isBundle ? operations : null;
};

/**
 * Logs of what the account itself did in a tx: in a bundle, those of its
 * successful operations, otherwise all of them. A reverted operation is left out
 * entirely, as a paymaster's `postOp` still runs, and logs, after the revert.
 */
export const getAccountLogs = <TLog extends ReceiptLog>(
  logs: TLog[],
  account: Address,
): TLog[] => {
  const operations = getAccountOperations(logs, account);
  if (!operations) return logs;

  return operations
    .filter(({ success }) => success)
    .flatMap((operation) => operation.logs);
};

/**
 * Whether a receipt shows that the account's calls did not go through: the tx
 * reverted, or it is a bundle where each operation of the account did.
 */
export const isRevertedForAccount = (
  { status, logs }: Pick<TransactionReceipt, 'status' | 'logs'>,
  account: Address,
) => {
  if (status !== 'success') return true;

  const operations = getAccountOperations(logs, account);
  return !!operations?.length && operations.every(({ success }) => !success);
};
