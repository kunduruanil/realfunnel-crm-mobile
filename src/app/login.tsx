/** Login: phone number -> OTP. In development builds the server address can be changed here too. */
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import {
  Button,
  Card,
  Field,
  Header,
  Screen,
  Txt,
  notify,
} from "@/components/ui";
import { SHOW_DEV_TOOLS, api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors } from "@/lib/theme";
import { mobile10, phoneProblem } from "@/lib/validate";

export default function Login() {
  const { apiUrl, saveApiUrl } = useAuth();
  const [phone, setPhone] = useState(SHOW_DEV_TOOLS ? "+919876500000" : "+91");
  const [server, setServer] = useState(apiUrl);
  const [showServer, setShowServer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(false);
  const problem = phoneProblem(phone);

  async function sendOtp() {
    if (problem) {
      setSeen(true);
      notify("Check your number", problem, { tone: "warning" });
      return;
    }
    const e164 = `+91${mobile10(phone)}`;
    setBusy(true);
    try {
      if (server.trim() !== apiUrl) await saveApiUrl(server);
      const r = await api<{ sent: boolean; dev_otp?: string }>(
        "/auth/otp/request",
        { method: "POST", body: { phone: e164 } },
      );
      router.push({
        pathname: "/otp",
        params: { phone: e164, dev: r.dev_otp ?? "" },
      });
    } catch (e) {
      notify("Could not send OTP", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      header={
        <Header
          back={false}
          eyebrow="REALFUNNEL · FRONTLINE SALES"
          title="Sign in"
          subtitle="We'll send a 6-digit code to your phone."
        />
      }
      footer={<Button title="Send OTP" onPress={sendOtp} loading={busy} flex />}
    >
      <Card label="Your phone">
        <Field
          value={phone}
          onChangeText={setPhone}
          onBlur={() => setSeen(true)}
          error={seen ? problem : null}
          keyboardType="phone-pad"
          icon="call-outline"
          placeholder="+91 98765 00000"
        />
        {SHOW_DEV_TOOLS ? (
          <Txt size={12} color={colors.muted}>
            Demo rep: +919876500000 · OTP 123456 (dev mode)
          </Txt>
        ) : null}
      </Card>
      {SHOW_DEV_TOOLS ? (
        <Card
          label="Server"
          onPress={showServer ? undefined : () => setShowServer(true)}
        >
          {showServer ? (
            <View style={{ gap: 8 }}>
              <Field
                value={server}
                onChangeText={setServer}
                autoCapitalize="none"
                keyboardType="url"
                icon="server-outline"
              />
              <Txt size={12} color={colors.muted}>
                Your laptop: http://YOUR-LAPTOP-IP:8000 (same Wi-Fi). Android
                emulator: http://10.0.2.2:8000. Shared dev server:
                https://mobileapi.realfunnel.org
              </Txt>
            </View>
          ) : (
            <Txt size={13} color={colors.blueText} weight="semibold">
              {apiUrl} · tap to change
            </Txt>
          )}
        </Card>
      ) : null}
    </Screen>
  );
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
