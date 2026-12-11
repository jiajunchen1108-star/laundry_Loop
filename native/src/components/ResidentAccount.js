// Provides the resident sign-in and account controls.
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useLaundry } from "../context/LaundryContext";
import { theme } from "../theme";

export function ResidentAccount() {
  const { t, appState, residentDialog, residentBusy, residentError, openResidentDialog,
    closeResidentDialog, signIn, signOut, reserveWasher, syncStatus } = useLaundry();
  const navigation = useNavigation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { kind, washerId } = residentDialog;
  const login = !appState.username;
  const booking = !login && kind === "reserve";
  const washer = appState.washers.find(item => item.washerId === washerId);
  const cancel = !login && kind === "cancel";
  const title = login ? t.resident.signIn : booking ? t.resident.confirmTitle(washerId) : cancel ? t.resident.cancelHold : t.resident.account;
  const available = washer?.online && washer.status === "Available";
  const disabled = residentBusy || (login && (!username.trim() || !password)) || (booking && (!syncStatus.ok || !available));

  async function submit() {
    if (disabled) return;
    if (login) {
      if (!await signIn(username.trim(), password)) return;
      setPassword("");
      if (washerId) openResidentDialog("reserve", washerId);
      else closeResidentDialog();
    } else if (booking) {
      if (!await reserveWasher(washerId)) return;
      closeResidentDialog();
      navigation.navigate("MyLaundryTab", { screen: "MyLaundry", params: { washerId } });
    } else if (cancel) {
      if (await reserveWasher(washerId, true)) closeResidentDialog();
    } else if (await signOut()) closeResidentDialog();
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => !residentBusy && closeResidentDialog()}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.head}>
            <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t.demo.close} disabled={residentBusy}
              onPress={closeResidentDialog} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {login ? <>
              <Text style={styles.text}>{t.resident.signInPrompt}</Text>
              <Text style={styles.label}>{t.resident.username}</Text>
              <TextInput accessibilityLabel={t.resident.username} value={username} maxLength={32} autoCapitalize="none"
                autoCorrect={false} autoComplete="username" onChangeText={setUsername} style={styles.input} />
              <Text style={styles.label}>{t.resident.password}</Text>
              <TextInput accessibilityLabel={t.resident.password} value={password} maxLength={128} secureTextEntry
                autoComplete="current-password" onChangeText={setPassword} onSubmitEditing={submit} style={styles.input} />
            </> : booking ? <Text style={styles.text}>{available ? t.resident.hold : t.resident.washerUnavailable}</Text>
              : <Text style={styles.text}>{cancel ? t.room.washer + " " + washerId : appState.username}</Text>}
            {Boolean(residentError) && <Text accessibilityRole="alert" style={styles.error}>
              {Object.hasOwn(t.resident, residentError) ? t.resident[residentError] : t.resident.failed}
            </Text>}
            <Pressable accessibilityRole="button" disabled={disabled} onPress={submit} style={[styles.button, disabled && styles.disabled]}>
              <Text style={styles.action}>{login ? t.resident.signIn : booking ? t.resident.confirm : cancel ? t.resident.cancelHold : t.resident.signOut}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, padding: 20, backgroundColor: "rgba(35,49,63,.44)", justifyContent: "center", alignItems: "center" },
  sheet: { width: "100%", maxWidth: 420, maxHeight: "90%", borderWidth: 1, borderColor: "#F4F9FF", borderRadius: 14,
    backgroundColor: "#EAF0F6", paddingHorizontal: 18, paddingBottom: 16 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 56 },
  heading: { fontSize: 21, fontWeight: "700", color: theme.colors.inkStrong },
  close: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  closeText: { fontSize: 24, color: theme.colors.ink },
  body: { gap: 8 }, text: { fontSize: 15, lineHeight: 22, color: theme.colors.ink },
  label: { fontSize: 14, fontWeight: "600", color: theme.colors.ink },
  input: { minHeight: 44, paddingHorizontal: 12, fontSize: 16, color: theme.colors.inkStrong, backgroundColor: "#F8FAFD",
    borderWidth: 1, borderColor: "#9FAFC2", borderRadius: 8 },
  button: { minHeight: 44, alignSelf: "flex-end", justifyContent: "center", paddingHorizontal: 16,
    marginTop: 6, backgroundColor: theme.colors.brand, borderRadius: 12 },
  action: { color: theme.colors.white, fontWeight: "700" }, disabled: { opacity: 0.55 },
  error: { color: theme.colors.badgeOverdueText },
});
