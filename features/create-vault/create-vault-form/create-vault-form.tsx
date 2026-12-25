import { FC, PropsWithChildren, useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';

import { type TransactionResponse, useDappStatus } from 'modules/web3';
import { FormController } from 'shared/hook-form/form-controller';

import {
  CreateVaultFormValues,
  CreateVaultSchema,
} from 'features/create-vault/types';
import {
  CREATE_VAULT_FORM_STEPS,
  CREATE_VAULT_STEPS,
  SECTION_NAMES_BY_STEP,
} from 'features/create-vault/consts';

import { createVaultSchema } from './validation';
import { useCreateVault } from './use-create-vault';

import { Addresses } from './stages/addresses';
import { Settings } from './stages/settings';
import { Confirmation } from './stages/confirmation';
import { ResultOverview } from './stages/result-overview';

import { FormTitle, FormBlock, FormSubtitle } from './styles';
import { vaultListQueryKeys } from 'modules/vaults';

const AFTER_SUBMIT_RESET_OPTIONS = {
  keepValues: true,
};

type CreatedVault = {
  result: TransactionResponse;
  values: CreateVaultFormValues;
};

export const CreateVaultForm: FC<PropsWithChildren> = () => {
  const { isDappActive } = useDappStatus();
  const queryClient = useQueryClient();
  const formObject = useForm<CreateVaultFormValues, unknown, CreateVaultSchema>(
    {
      defaultValues: {
        nodeOperator: '',
        vaultOwner: [{ value: '' }],
        nodeOperatorManager: '',
        feeRate: undefined,
        confirmExpiry: '36',
        acceptTerms: false,
        roles: {},
        step: CREATE_VAULT_FORM_STEPS.addresses,
      },
      disabled: !isDappActive,
      mode: 'all',
      shouldUnregister: false,
      resolver: zodResolver<CreateVaultFormValues, unknown, CreateVaultSchema>(
        createVaultSchema,
        { async: false },
        { raw: false },
      ),
    },
  );

  const { createVault, retryEvent } = useCreateVault();
  const { getValues } = formObject;
  // The result screen keeps its own copy: the form is reset on account or chain
  // change, and the mutation is reset when the wallet's AA support changes.
  const [createdVault, setCreatedVault] = useState<CreatedVault>();

  const onSubmit = useCallback(
    async (data: CreateVaultSchema): Promise<boolean> => {
      // copied before sending: the form can be reset or edited while pending
      const values = structuredClone(getValues());
      const { success, result } = await createVault(data);
      if (success) setCreatedVault({ result, values });
      await queryClient.refetchQueries(
        { queryKey: vaultListQueryKeys().vaultsListBase },
        { cancelRefetch: true, throwOnError: false },
      );
      return success;
    },
    [createVault, getValues, queryClient],
  );

  const step = formObject.watch('step');

  return (
    <FormController
      formObject={formObject}
      onSubmit={onSubmit}
      retryEvent={retryEvent}
      afterSubmitResetOptions={AFTER_SUBMIT_RESET_OPTIONS}
    >
      <FormBlock>
        {createdVault ? (
          <ResultOverview
            transactionResult={createdVault.result}
            values={createdVault.values}
          />
        ) : (
          <>
            <FormSubtitle data-testid="createVault-formSubtitle">
              Step {step} of {CREATE_VAULT_STEPS}
            </FormSubtitle>
            <FormTitle data-testid="createVault-formTitle">
              {SECTION_NAMES_BY_STEP[step]}
            </FormTitle>
            <Addresses isShown={step === CREATE_VAULT_FORM_STEPS.addresses} />
            <Settings isShown={step === CREATE_VAULT_FORM_STEPS.settings} />
            <Confirmation isShown={step === CREATE_VAULT_FORM_STEPS.confirm} />
          </>
        )}
      </FormBlock>
    </FormController>
  );
};
