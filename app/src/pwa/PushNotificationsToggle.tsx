import React, { useEffect, useState } from "react";
import { FormControlLabel, Switch } from "@mui/material";
import { useAppContext } from "../AppContext";
import {
  arePushNotificationsEnabled,
  disablePushNotifications,
  enablePushNotifications,
} from "../util/pushNotifications";

export const PushNotificationsToggle: React.FC = () => {
  const { user, setAppAlert } = useAppContext();
  const { globalUniqueId } = user;

  const [isEnabled, setIsEnabled] = useState(false);
  const [isBusy, setIsBusy] = useState(true);

  useEffect(() => {
    let isCurrent = true;

    arePushNotificationsEnabled(globalUniqueId)
      .catch((error: unknown) => {
        console.warn("Could not read the push notification state.", error);
        return false;
      })
      .then((enabled) => {
        if (isCurrent) {
          setIsEnabled(enabled);
          setIsBusy(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [globalUniqueId]);

  return (
    <FormControlLabel
      label="Push notifications on this device"
      control={
        <Switch
          checked={isEnabled}
          disabled={isBusy}
          onChange={(_, checked) => toggle(checked)}
        />
      }
    />
  );

  async function toggle(enable: boolean) {
    setIsBusy(true);

    try {
      await (enable
        ? enablePushNotifications(globalUniqueId)
        : disablePushNotifications());
      setIsEnabled(enable);
    } catch (e) {
      setAppAlert({
        title: `Failed to ${enable ? "enable" : "disable"} push notifications`,
        message: (e as Error)?.message,
        type: "error",
      });
    }

    setIsBusy(false);
  }
};
