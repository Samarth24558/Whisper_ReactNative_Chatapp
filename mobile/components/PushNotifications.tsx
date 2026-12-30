import { useApi } from "@/lib/axios";
import { useAuth } from "@clerk/expo";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const PushNotifications = () => {
  const { isSignedIn } = useAuth();
  const { apiWithAuth } = useApi();
  const router = useRouter();
  const registeredToken = useRef<string | null>(null);

  useEffect(() => {
    if (!isSignedIn) return;

    const register = async () => {
      if (!Device.isDevice) return;

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== "granted") return;

      if (Device.osName === "Android") {
        await Notifications.setNotificationChannelAsync("messages", {
          name: "Messages",
          importance: AndroidImportance.HIGH,
          sound: "default",
          vibrationPattern: [0, 250, 250, 250],
        });
      }

      const projectId =
        Constants.easConfig?.projectId ??
        Constants.expoConfig?.extra?.eas?.projectId;
      const token = (
        await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)
      ).data;

      await apiWithAuth({
        method: "POST",
        url: "/auth/push-token",
        data: { token },
      });
      registeredToken.current = token;
    };

    register().catch((error) => {
      console.error("Failed to register push notifications:", error);
    });
  }, [apiWithAuth, isSignedIn]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const chatId = response.notification.request.content.data?.chatId;
      if (typeof chatId === "string") router.push(`/chat/${chatId}`);
    });

    return () => subscription.remove();
  }, [router]);

  return null;
};

export default PushNotifications;
