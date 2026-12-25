import { useVault } from 'modules/vaults';
import { vaultTexts } from 'modules/vaults/consts/texts';

import { NoticeContainer } from '../../notice-container';

const texts = vaultTexts.metrics.banners.dashboardOrigin;

export const DashboardOriginBanner = () => {
  const { activeVault } = useVault();

  if (
    !activeVault ||
    activeVault.isVaultFullDisconnected ||
    activeVault.dashboardOrigin === 'factory'
  ) {
    return null;
  }

  const { title, description } = texts[activeVault.dashboardOrigin];

  return (
    <NoticeContainer
      type="error"
      title={title}
      description={description}
      dataTestId="dashboardOrigin-error-banner"
    />
  );
};
