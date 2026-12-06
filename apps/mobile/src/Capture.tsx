import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { randomUUID } from "expo-crypto";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import {
  nativeAnalysisReply,
  nativeCaptureLimit,
  type NativeAnalysisResult,
  type NativeAnalysisResponse,
} from "../../../src/lib/skin/mobile-analysis-contract";
import { saveNativeScan, site, type ScanRow } from "./backend";
import { choosePictureSize, prepareNativeStill } from "./camera";
import { Action, Card, styles, theme } from "./ui";

function analysisAddress() {
  const url = new URL(process.env.EXPO_PUBLIC_ANALYSER_URL || `${site}/mobile-analysis`);
  if (
    (url.protocol !== "https:" && !(__DEV__ && url.hostname === "127.0.0.1")) ||
    url.username ||
    url.password ||
    url.pathname !== "/mobile-analysis" ||
    url.search ||
    url.hash
  ) {
    throw new Error("Invalid analyser address.");
  }
  return url.href;
}

type Review = Extract<NativeAnalysisResponse, { kind: "retake" | "result" }>;

export function Capture({
  userId,
  onSaved,
  onExit,
}: {
  userId: string;
  onSaved: (scan: ScanRow) => void;
  onExit: () => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [consent, setConsent] = useState(false);
  const [showInCrm, setShowInCrm] = useState(false);
  const [facing, setFacing] = useState<"front" | "back">("front");
  const [foreground, setForeground] = useState(
    !AppState.currentState || AppState.currentState === "active",
  );
  const [attempt, setAttempt] = useState(1);
  const [working, setWorking] = useState<"capture" | "save" | null>(null);
  const [ready, setReady] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [size, setSize] = useState<string>();
  const [review, setReview] = useState<Review>();
  const [error, setError] = useState("");
  const [reopen, setReopen] = useState(0);
  const source = useMemo(() => {
    try {
      return { uri: analysisAddress() };
    } catch {
      return undefined;
    }
  }, []);
  const camera = useRef<CameraView>(null);
  const bridge = useRef<WebView<object>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const current = useRef<{ id: string; attempt: number } | undefined>(undefined);
  const alive = useRef(true);
  const saving = useRef(false);
  const captureLock = useRef(false);

  useEffect(() => {
    alive.current = true;
    const listener = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state !== "active") setCameraReady(false);
    });
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
      listener.remove();
    };
  }, []);

  function receive(event: WebViewMessageEvent) {
    if (event.nativeEvent.url !== source?.uri) return;
    let raw: unknown;
    try {
      raw = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    const parsed = nativeAnalysisReply.safeParse(raw);
    if (!parsed.success) return;
    const result = parsed.data;
    if (result.kind === "ready") {
      setReady(true);
      return;
    }
    if (result.id !== current.current?.id) return;
    clearTimeout(timer.current);
    current.current = undefined;
    captureLock.current = false;
    setWorking(null);
    if (result.kind === "unavailable") {
      setError("Could not check this photo. Try again in soft, even light.");
      return;
    }
    setReview(result);
  }

  async function capture() {
    if (captureLock.current || !camera.current || !bridge.current || !cameraReady || !ready) return;
    captureLock.current = true;
    setReview(undefined);
    setError("");
    setWorking("capture");
    const id = randomUUID();
    current.current = { id, attempt };
    try {
      const picture = await camera.current.takePictureAsync({
        quality: 1,
        exif: false,
        skipProcessing: false,
      });
      const image = await prepareNativeStill(picture);
      if (!alive.current || !bridge.current || current.current?.id !== id) return;
      bridge.current.injectJavaScript(
        `window.skinGradAnalyse?.(${JSON.stringify({ id, image, attempt })}); true;`,
      );
      timer.current = setTimeout(() => {
        current.current = undefined;
        captureLock.current = false;
        setWorking(null);
        setError("Photo analysis timed out. Check your connection and try again.");
      }, 48_000);
    } catch (error) {
      if (!alive.current) return;
      current.current = undefined;
      captureLock.current = false;
      setWorking(null);
      setError(error instanceof Error ? error.message : "Could not take the photo. Try again.");
    }
  }

  async function save() {
    if (review?.kind !== "result" || saving.current) return;
    saving.current = true;
    setWorking("save");
    setError("");
    try {
      const scan = await saveNativeScan(review, userId, showInCrm);
      if (alive.current) onSaved(scan);
    } catch (error) {
      if (alive.current)
        setError(error instanceof Error ? error.message : "Could not save your report.");
    } finally {
      saving.current = false;
      if (alive.current) setWorking(null);
    }
  }

  function analyserError() {
    clearTimeout(timer.current);
    current.current = undefined;
    captureLock.current = false;
    setWorking(null);
    setReady(false);
    setError("The local analysis engine could not load. Check your internet connection.");
  }

  function editFacing() {
    setCameraReady(false);
    setSize(undefined);
    setFacing(facing === "front" ? "back" : "front");
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.spread}>
        <Text style={styles.wordmark}>SkinGrad</Text>
        <Action title="Close" onPress={onExit} quiet />
      </View>
      <Text style={styles.title}>
        {review?.kind === "result" ? "Photo ready" : "Scan your skin"}
      </Text>
      {!consent ? (
        <>
          <Card>
            <Text style={styles.heading}>Your scan, your choice</Text>
            <Text style={styles.text}>
              The full photo is checked on this device. Your cropped face preview and report are
              saved to your SkinGrad account when you submit.
            </Text>
            <View style={styles.spread}>
              <Text style={[styles.text, { flex: 1 }]}>
                Include this cropped preview in authorised CRM reports
              </Text>
              <Switch
                accessibilityLabel="Share cropped photo with authorised CRM staff"
                value={showInCrm}
                onValueChange={setShowInCrm}
              />
            </View>
          </Card>
          <Action title="Agree and continue" onPress={() => setConsent(true)} />
        </>
      ) : !permission?.granted ? (
        <Card>
          <Text style={styles.heading}>Camera permission</Text>
          <Text style={styles.text}>Allow camera access to take a front-facing still photo.</Text>
          {permission?.canAskAgain === false ? (
            <Text style={styles.error}>
              Open your device settings and allow camera access for SkinGrad.
            </Text>
          ) : (
            <Action title="Allow camera access" onPress={() => void requestPermission()} />
          )}
        </Card>
      ) : (
        <>
          {source && (
            <WebView<object>
              key={reopen}
              ref={bridge}
              source={source}
              onMessage={receive}
              onError={analyserError}
              onHttpError={analyserError}
              onContentProcessDidTerminate={analyserError}
              onRenderProcessGone={analyserError}
              onShouldStartLoadWithRequest={(request) =>
                request.url === source.uri || request.url === "about:blank"
              }
              originWhitelist={[new URL(source.uri).origin]}
              javaScriptEnabled
              domStorageEnabled={false}
              sharedCookiesEnabled={false}
              thirdPartyCookiesEnabled={false}
              allowFileAccess={false}
              cacheEnabled={false}
              style={captureStyles.engine}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          )}
          {review?.kind === "result" ? (
            <Card>
              <Image
                source={{ uri: review.photo }}
                style={captureStyles.result}
                accessibilityLabel="Cropped scan preview"
              />
              <Text style={styles.text}>All available scores will be saved with this report.</Text>
              <Action
                title={working === "save" ? "Saving report…" : "Save and view report"}
                onPress={() => void save()}
                disabled={working === "save"}
              />
            </Card>
          ) : (
            <>
              <View style={captureStyles.preview}>
                {foreground && (
                  <CameraView
                    key={facing}
                    ref={camera}
                    style={StyleSheet.absoluteFill}
                    facing={facing}
                    pictureSize={size}
                    mode="picture"
                    mirror={false}
                    onMountError={() =>
                      setError(
                        "The camera could not start. Try switching cameras or reopen SkinGrad.",
                      )
                    }
                    onCameraReady={() => {
                      setCameraReady(true);
                      if (!size)
                        void camera.current
                          ?.getAvailablePictureSizesAsync()
                          .then((sizes) => setSize(choosePictureSize(sizes)))
                          .catch(() => {});
                    }}
                  />
                )}
                <View pointerEvents="none" style={captureStyles.guide} />
                <View style={captureStyles.badge}>
                  <Text style={captureStyles.badgeText}>
                    Photo {attempt} of up to {nativeCaptureLimit}
                  </Text>
                </View>
              </View>
              {review?.kind === "retake" ? (
                <Card>
                  <Text style={styles.heading}>
                    {review.restart ? "Start a new set" : "Adjust the photo and retake"}
                  </Text>
                  {[
                    review.quality.lighting,
                    review.quality.focus,
                    review.quality.position,
                    review.quality.angle,
                  ]
                    .filter(({ status }) => status !== "pass")
                    .map(({ note }, index) => (
                      <Text key={index} style={styles.text}>
                        {note}
                      </Text>
                    ))}
                  <Action
                    title={review.restart ? "Start again" : `Continue to photo ${attempt + 1}`}
                    onPress={() => {
                      setAttempt(review.restart ? 1 : attempt + 1);
                      setReview(undefined);
                    }}
                  />
                </Card>
              ) : (
                <>
                  <Text style={styles.text}>
                    Centre your face in the oval. Use soft, even light and hold still.
                  </Text>
                  {working === "capture" && (
                    <ActivityIndicator
                      color={theme.teal}
                      accessibilityLabel="Checking photo quality"
                    />
                  )}
                  <Action
                    title={working === "capture" ? "Checking photo…" : "Take photo"}
                    onPress={() => void capture()}
                    disabled={!cameraReady || !ready || working !== null}
                  />
                  <Action
                    title={facing === "front" ? "Use rear camera" : "Use front camera"}
                    quiet
                    onPress={editFacing}
                    disabled={working !== null}
                  />
                </>
              )}
            </>
          )}
          {!ready && !error && <Text style={styles.text}>Preparing the on-device analyser…</Text>}
          {!source && <Text style={styles.error}>The configured analyser address is invalid.</Text>}
          {!!error && (
            <Card>
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
              {!ready && (
                <Action
                  title="Reload analyser"
                  quiet
                  onPress={() => {
                    setError("");
                    setReopen(reopen + 1);
                  }}
                />
              )}
            </Card>
          )}
        </>
      )}
    </ScrollView>
  );
}

const captureStyles = StyleSheet.create({
  engine: { position: "absolute", width: 2, height: 2, opacity: 0.01, top: 0, left: 0 },
  preview: {
    width: "100%",
    aspectRatio: 0.83,
    maxHeight: 510,
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: "#132222",
    alignItems: "center",
    justifyContent: "center",
  },
  guide: {
    width: "63%",
    height: "69%",
    borderWidth: 2,
    borderColor: "#7ce1c8",
    borderRadius: 160,
    borderStyle: "dashed",
  },
  badge: {
    position: "absolute",
    top: 12,
    left: 12,
    borderRadius: 20,
    backgroundColor: "#133630",
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  result: { width: "100%", height: 220, resizeMode: "contain", borderRadius: 12 },
});
