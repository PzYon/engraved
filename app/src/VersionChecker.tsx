import React from "react";
import { envSettings } from "./env/envSettings";
import { buildInfo } from "./env/buildInfo";
import { ActionIconButton } from "./components/common/actions/ActionIconButton";
import { useQuery } from "@tanstack/react-query";
import { queryKeysFactory } from "./serverApi/reactQuery/queryKeysFactory";
import { ActionFactory } from "./components/common/actions/ActionFactory";
import { FadeInContainer } from "./components/common/FadeInContainer";
import { isNewVersionAvailable } from "./isNewVersionAvailable";
import { downloadNewVersion } from "./serviceWorkerUpdater";
import { useApplyNewVersion } from "./useApplyNewVersion";

export const VersionChecker: React.FC = () => {
  const isNewVersionAvailable = useIsNewVersionAvailableQuery();
  const { isApplying, apply } = useApplyNewVersion();

  if (!isNewVersionAvailable) {
    return null;
  }

  return (
    <FadeInContainer doPulsate={!isApplying}>
      <ActionIconButton
        action={ActionFactory.updateToNewVersion(isApplying, apply)}
      />
    </FadeInContainer>
  );
};

const useIsNewVersionAvailableQuery = () => {
  const { data: isNewDataAvailable } = useQuery<boolean>({
    queryKey: queryKeysFactory.appVersion(),

    queryFn: async () => {
      const isAvailable =
        !envSettings.isDev && (await isNewVersionAvailable(buildInfo.version));

      if (isAvailable) {
        void downloadNewVersion();
      }

      return isAvailable;
    },

    refetchOnWindowFocus: true,
  });

  return isNewDataAvailable;
};
