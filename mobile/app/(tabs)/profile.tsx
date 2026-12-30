import { useAuth, useUser } from "@clerk/expo";
import { useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { useApi } from "@/lib/axios";

const ProfileTab = () => {
  const { signOut } = useAuth();
  const { user } = useUser();
  const { apiWithAuth } = useApi();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [darkModeEnabled, setDarkModeEnabled] = useState(true);
  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");

  const saveProfile = async () => {
    const trimmedFirstName = firstName.trim();
    const trimmedLastName = lastName.trim();

    if (!trimmedFirstName || !trimmedLastName) {
      Alert.alert("Profile", "First name and last name are required.");
      return;
    }

    try {
      await user?.update({ firstName: trimmedFirstName, lastName: trimmedLastName });
      setEditProfileVisible(false);
      Alert.alert("Profile updated", "Your profile information has been saved.");
    } catch {
      Alert.alert("Update failed", "Unable to update your profile. Please try again.");
    }
  };

  const openSupportLink = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Unable to open", "Please try again later.");
    }
  };

  const handleMenuItem = async (label: string) => {
    switch (label) {
      case "Edit Profile":
        setFirstName(user?.firstName ?? "");
        setLastName(user?.lastName ?? "");
        setEditProfileVisible(true);
        break;
      case "Privacy & Security":
        Alert.alert(
          "Privacy & Security",
          "Your authentication and account security are managed by Clerk."
        );
        break;
      case "Notifications":
        if (notificationsEnabled) {
          try {
            const token = (await Notifications.getExpoPushTokenAsync()).data;
            await apiWithAuth({
              method: "DELETE",
              url: "/auth/push-token",
              data: { token },
            });
          } catch {
            Alert.alert("Notification setting", "Unable to update the server setting.");
          }
        } else {
          try {
            const token = (await Notifications.getExpoPushTokenAsync()).data;
            await apiWithAuth({
              method: "POST",
              url: "/auth/push-token",
              data: { token },
            });
          } catch {
            Alert.alert("Notification setting", "Unable to enable notifications.");
          }
        }
        setNotificationsEnabled((enabled) => !enabled);
        break;
      case "Dark Mode":
        setDarkModeEnabled((enabled) => !enabled);
        break;
      case "Language":
        Alert.alert("Language", "English is currently the selected app language.");
        break;
      case "Data & Storage":
        Alert.alert("Data & Storage", "Chat data is stored securely on the backend.");
        break;
      case "Help Center":
        openSupportLink("https://github.com/Samarth24558/Whisper_ReactNative_Chatapp");
        break;
      case "Contact Us":
        openSupportLink("mailto:support@whisper.app");
        break;
      case "Rate the App":
        Alert.alert("Rate the App", "Thank you for using Whisper!");
        break;
    }
  };

  const menuSections = [
    {
      title: "Account",
      items: [
        { icon: "person-outline", label: "Edit Profile", color: "#F4A261" },
        { icon: "shield-checkmark-outline", label: "Privacy & Security", color: "#10B981" },
        {
          icon: "notifications-outline",
          label: "Notifications",
          value: notificationsEnabled ? "On" : "Off",
          color: "#8B5CF6",
        },
      ],
    },
    {
      title: "Preferences",
      items: [
        {
          icon: "moon-outline",
          label: "Dark Mode",
          value: darkModeEnabled ? "On" : "Off",
          color: "#6366F1",
        },
        { icon: "language-outline", label: "Language", value: "English", color: "#EC4899" },
        { icon: "cloud-outline", label: "Data & Storage", value: "Cloud", color: "#14B8A6" },
      ],
    },
    {
      title: "Support",
      items: [
        { icon: "help-circle-outline", label: "Help Center", color: "#F59E0B" },
        { icon: "chatbubble-outline", label: "Contact Us", color: "#3B82F6" },
        { icon: "star-outline", label: "Rate the App", color: "#F4A261" },
      ],
    },
  ];

  return (
    <>
      <ScrollView
        className="bg-surface-dark"
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
      {/* HEADER  */}
      <View className="relative">
        <View className="items-center mt-10">
          <View className="relative">
            <View className="rounded-full border-2 border-primary">
              <Image
                source={user?.imageUrl}
                style={{ width: 100, height: 100, borderRadius: 999 }}
              />
            </View>

            <Pressable
              className="absolute bottom-1 right-1 w-8 h-8 bg-primary rounded-full items-center justify-center border-2 border-surface-dark"
              onPress={() =>
                Alert.alert("Profile photo", "Your profile photo is managed by your account.")
              }
            >
              <Ionicons name="camera" size={16} color="#0D0D0F" />
            </Pressable>
          </View>

          {/* NAME & EMAIL */}
          <Text className="text-2xl font-bold text-foreground mt-4">
            {user?.firstName} {user?.lastName}
          </Text>

          <Text className="text-muted-foreground mt-1">
            {user?.emailAddresses[0]?.emailAddress}
          </Text>

          <View className="flex-row items-center mt-3 bg-green-500/20 px-3 py-1.5 rounded-full">
            <View className="w-2 h-2 bg-green-500 rounded-full mr-2" />
            <Text className="text-green-500 text-sm font-medium">Online</Text>
          </View>
        </View>
      </View>

      {/* MENU SECTIONS */}
      {menuSections.map((section) => (
        <View key={section.title} className="mt-6 mx-5">
          <Text className="text-subtle-foreground text-xs font-semibold uppercase tracking-wider mb-2 ml-1">
            {section.title}
          </Text>
          <View className="bg-surface-card rounded-2xl overflow-hidden">
            {section.items.map((item, index) => (
              <Pressable
                key={item.label}
                className={`flex-row items-center px-4 py-3.5 active:bg-surface-light ${
                  index < section.items.length - 1 ? "border-b border-surface-light" : ""
                }`}
                onPress={() => handleMenuItem(item.label)}
              >
                <View
                  className="w-9 h-9 rounded-xl items-center justify-center"
                  style={{ backgroundColor: `${item.color}20` }}
                >
                  <Ionicons name={item.icon as any} size={20} color={item.color} />
                </View>
                <Text className="flex-1 ml-3 text-foreground font-medium">{item.label}</Text>
                {item.value && (
                  <Text className="text-subtle-foreground text-sm mr-1">{item.value}</Text>
                )}
                <Ionicons name="chevron-forward" size={18} color="#6B6B70" />
              </Pressable>
            ))}
          </View>
        </View>
      ))}

      {/* Logout Button */}
      <Pressable
        className="mx-5 mt-8 bg-red-500/10 rounded-2xl py-4 items-center active:opacity-70 border border-red-500/20"
        onPress={() =>
          Alert.alert("Log Out", "Are you sure you want to log out?", [
            { text: "Cancel", style: "cancel" },
            { text: "Log Out", style: "destructive", onPress: () => signOut() },
          ])
        }
      >
        <View className="flex-row items-center">
          <Ionicons name="log-out-outline" size={20} color="#EF4444" />
          <Text className="ml-2 text-red-500 font-semibold">Log Out</Text>
        </View>
      </Pressable>
      </ScrollView>

      <Modal
        visible={editProfileVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditProfileVisible(false)}
      >
        <View className="flex-1 bg-black/70 justify-center px-6">
          <View className="bg-surface-card rounded-2xl p-5">
            <Text className="text-xl font-bold text-foreground mb-5">Edit Profile</Text>
            <Text className="text-subtle-foreground mb-2">First name</Text>
            <TextInput
              value={firstName}
              onChangeText={setFirstName}
              autoCapitalize="words"
              className="bg-surface-dark text-foreground rounded-xl px-4 py-3 mb-4"
            />
            <Text className="text-subtle-foreground mb-2">Last name</Text>
            <TextInput
              value={lastName}
              onChangeText={setLastName}
              autoCapitalize="words"
              className="bg-surface-dark text-foreground rounded-xl px-4 py-3"
            />
            <View className="flex-row justify-end mt-6">
              <Pressable
                className="px-4 py-2"
                onPress={() => setEditProfileVisible(false)}
              >
                <Text className="text-subtle-foreground">Cancel</Text>
              </Pressable>
              <Pressable className="bg-primary rounded-xl px-5 py-2 ml-3" onPress={saveProfile}>
                <Text className="text-surface-dark font-semibold">Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

export default ProfileTab;
