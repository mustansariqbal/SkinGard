import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import type { Session } from "@supabase/supabase-js";
import { accountScans, getBackend, site, type ScanRow } from "./src/backend";
import { Capture } from "./src/Capture";
import { Report } from "./src/Report";
import { Action, Card, styles, theme } from "./src/ui";

function AppContent() {
  const [session, setSession] = useState<Session | null>();
  const [setupError, setSetupError] = useState("");
  const [initialise, setInitialise] = useState(0);
  const [screen, setScreen] = useState<"history" | "scan">("history");
  const [current, setCurrent] = useState<ScanRow>();
  const [updated, setUpdated] = useState(0);
  const owner = useRef<string | undefined>(undefined);
  const deepLink = useRef(false);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    let appSubscription: ReturnType<typeof AppState.addEventListener> | undefined;
    let linkSubscription: ReturnType<typeof Linking.addEventListener> | undefined;
    setSetupError("");
    void getBackend()
      .then(async (backend) => {
        if (!active) return;
        const change = (value: Session | null) => {
          if (!active) return;
          const actual = value && !value.user.is_anonymous ? value : null;
          if (owner.current !== actual?.user.id) {
            setCurrent(undefined);
            setScreen("history");
            owner.current = actual?.user.id;
          }
          setSession(actual);
        };
        const { data } = backend.auth.onAuthStateChange((_event, value) => change(value));
        unsubscribe = () => data.subscription.unsubscribe();
        function refresh(state: string) {
          if (state === "active") backend.auth.startAutoRefresh();
          else backend.auth.stopAutoRefresh();
        }
        refresh(AppState.currentState ?? "active");
        appSubscription = AppState.addEventListener("change", refresh);
        const finishLogin = async (uri: string) => {
          const url = new URL(uri);
          const code = url.searchParams.get("code");
          if (
            !active ||
            url.protocol !== "skingrad:" ||
            url.host !== "auth" ||
            !code ||
            deepLink.current
          )
            return;
          deepLink.current = true;
          try {
            const { error } = await backend.auth.exchangeCodeForSession(code);
            if (error && active)
              setSetupError("The sign-in link could not be used. Request a new one.");
          } catch {
            if (active) setSetupError("Could not complete email sign-in.");
          } finally {
            deepLink.current = false;
          }
        };
        linkSubscription = Linking.addEventListener(
          "url",
          ({ url }) => void finishLogin(url).catch(() => {}),
        );
        const [first, launched] = await Promise.all([
          backend.auth.getSession(),
          Linking.getInitialURL(),
        ]);
        if (active) change(first.data.session);
        if (launched) await finishLogin(launched);
      })
      .catch((error: unknown) => {
        if (active)
          setSetupError(error instanceof Error ? error.message : "Could not connect to SkinGrad.");
      });
    return () => {
      active = false;
      unsubscribe?.();
      appSubscription?.remove();
      linkSubscription?.remove();
      void getBackend().then(
        (backend) => backend.auth.stopAutoRefresh(),
        () => {},
      );
    };
  }, [initialise]);

  if (session === undefined)
    return (
      <View style={styles.content}>
        <Text style={styles.wordmark}>SkinGrad</Text>
        {setupError ? (
          <Card>
            <Text style={styles.error}>{setupError}</Text>
            <Action title="Try again" onPress={() => setInitialise(initialise + 1)} />
          </Card>
        ) : (
          <ActivityIndicator color={theme.teal} accessibilityLabel="Connecting to SkinGrad" />
        )}
      </View>
    );

  if (!session)
    return <SignIn key={initialise} setupError={setupError} dismiss={() => setSetupError("")} />;
  if (current)
    return <Report key={current.id} scan={current} onBack={() => setCurrent(undefined)} />;
  if (screen === "scan")
    return (
      <Capture
        key={session.user.id}
        userId={session.user.id}
        onExit={() => setScreen("history")}
        onSaved={(scan) => {
          setCurrent(scan);
          setScreen("history");
          setUpdated((value) => value + 1);
        }}
      />
    );
  return (
    <History
      key={`${session.user.id}:${updated}`}
      userId={session.user.id}
      start={() => setScreen("scan")}
      open={setCurrent}
    />
  );
}

function SignIn({ setupError, dismiss }: { setupError: string; dismiss: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const submitLock = useRef(false);
  async function signIn(emailLink: boolean) {
    if (submitLock.current || !email.trim()) return;
    submitLock.current = true;
    dismiss();
    setBusy(true);
    setMessage("");
    try {
      const backend = await getBackend();
      const reply = emailLink
        ? await backend.auth.signInWithOtp({
            email: email.trim(),
            options: { emailRedirectTo: "skingrad://auth", shouldCreateUser: false },
          })
        : await backend.auth.signInWithPassword({ email: email.trim(), password });
      if (reply.error)
        throw new Error(
          emailLink ? "Could not send the sign-in link." : "Check your email and password.",
        );
      if (emailLink) setMessage("Check your email and open the sign-in link on this device.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  }
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.wordmark}>SkinGrad</Text>
      <Text style={styles.label}>Skin analysis and ingredient matches</Text>
      <Text style={styles.title}>Sign in</Text>
      <Text style={styles.text}>
        Use your existing SkinGrad account to see reports from this app and the website.
      </Text>
      <Card>
        <Text style={styles.strong}>Email</Text>
        <TextInput
          accessibilityLabel="Email"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <Text style={styles.strong}>Password</Text>
        <TextInput
          accessibilityLabel="Password"
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
        />
        <Action
          title={busy ? "Please wait…" : "Sign in"}
          disabled={busy || !email.trim() || !password}
          onPress={() => void signIn(false)}
        />
        <Action
          title="Email me a sign-in link"
          quiet
          disabled={busy || !email.trim()}
          onPress={() => void signIn(true)}
        />
        {!!(message || setupError) && (
          <Text style={styles.text} accessibilityLiveRegion="polite">
            {message || setupError}
          </Text>
        )}
      </Card>
      <Text
        accessibilityRole="link"
        onPress={() => void Linking.openURL(`${site}/auth`)}
        style={{ color: theme.teal, textDecorationLine: "underline" }}
      >
        Manage your account on skingrad.com
      </Text>
    </ScrollView>
  );
}

function History({
  userId,
  start,
  open,
}: {
  userId: string;
  start: () => void;
  open: (scan: ScanRow) => void;
}) {
  const [rows, setRows] = useState<ScanRow[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const generation = useRef(0);
  const ongoing = useRef(false);
  async function load(reset: boolean) {
    if (!reset && ongoing.current) return;
    ongoing.current = true;
    const ticket = ++generation.current;
    setLoading(true);
    setMessage("");
    try {
      const page = await accountScans(userId, reset ? 0 : rows.length);
      if (ticket !== generation.current) return;
      setRows((current) =>
        reset
          ? page
          : [...current, ...page.filter((item) => !current.some(({ id }) => id === item.id))],
      );
      setMore(page.length === 20);
    } catch (error) {
      if (ticket === generation.current)
        setMessage(error instanceof Error ? error.message : "Could not load scans.");
    } finally {
      if (ticket === generation.current) {
        ongoing.current = false;
        setLoading(false);
      }
    }
  }
  useEffect(() => {
    void load(true);
    return () => {
      generation.current++;
    };
    // The account component is remounted whenever its signed-in owner changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  return (
    <FlatList
      contentContainerStyle={styles.content}
      data={rows}
      keyExtractor={({ id }) => id}
      refreshing={loading && rows.length > 0}
      onRefresh={() => void load(true)}
      ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      ListHeaderComponent={
        <View style={{ gap: 13, marginBottom: 18 }}>
          <Text style={styles.wordmark}>SkinGrad</Text>
          <Text style={styles.title}>My scans</Text>
          <Text style={styles.text}>Your saved scan reports sync with your account.</Text>
          <Action title="Start a new scan" onPress={start} />
          {!!message && (
            <Text style={styles.error} accessibilityRole="alert">
              {message}
            </Text>
          )}
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color={theme.teal} />
        ) : (
          <Text style={styles.text}>Your scan reports will appear here.</Text>
        )
      }
      ListFooterComponent={
        <View style={{ marginTop: 16, gap: 10 }}>
          {more && (
            <Action
              title="Load older scans"
              quiet
              disabled={loading}
              onPress={() => void load(false)}
            />
          )}
          <Action
            title="Sign out"
            onPress={() =>
              void getBackend()
                .then(async (backend) => {
                  const { error } = await backend.auth.signOut({ scope: "local" });
                  if (error) setMessage("Could not sign out. Try again.");
                })
                .catch(() => setMessage("Could not sign out. Try again."))
            }
            quiet
          />
        </View>
      }
      renderItem={({ item }) => (
        <Pressable onPress={() => open(item)} accessibilityRole="button" style={styles.card}>
          <View style={styles.spread}>
            <View style={{ flex: 1 }}>
              <Text style={styles.strong}>Skin scan report</Text>
              <Text style={styles.text}>{new Date(item.created_at).toLocaleString()}</Text>
            </View>
            <Text style={{ color: theme.teal, fontSize: 26, fontWeight: "700" }}>
              {item.overall}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <AppContent />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
