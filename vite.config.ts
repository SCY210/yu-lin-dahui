import vinext from "vinext";
import { defineConfig } from "vite";
import hostingConfig from "./.openai/hosting.json";
import cloudflareDeployment from "./wrangler.cloudflare.json";
import { usesStandaloneCloudflare } from "./build/deployment-target";
import { readExecutionProfile } from "./scripts/execution-profile.mjs";
import { sites } from "./build/sites-vite-plugin";
import { connectorPreview } from "./build/connector-preview-plugin.mjs";
import { localTestConfiguration, localTestEnabled, localTestOrigin } from "./scripts/local-test-config.mjs";
import { localTestLogin } from "./build/local-test-login.mjs";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";

const localBindingConfig = {
  main: "./build/sites-worker.ts",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: "site-creator-d1",
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async ({ command }) => {
  const standaloneCloudflare = usesStandaloneCloudflare(command);
  const localTest = localTestEnabled(command, process.env.YULIN_LOCAL_TEST)
    ? localTestConfiguration(process.cwd(), process.env.YULIN_LOCAL_TEST_BRANCH) : null;
  // Use Miniflare's local Request.cf placeholder unless fetching is requested.
  process.env.CLOUDFLARE_CF_FETCH_ENABLED ??= "false";
  process.env.WRANGLER_SEND_METRICS ??= "false";

  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.WRANGLER_REGISTRY_PATH ??= ".wrangler/dev-registry";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      ...(managedLinux
        ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] }
        : {}),
      ...(localTest ? { host: "127.0.0.1", port: 5190, strictPort: true } : {}),
      // Test output, local test databases and build output are not source: watching them cost one watcher per
      // folder (8,000+ once old test runs piled up) and slowed or stalled the local test server's start.
      watch: {
        ignored: ["**/.test-output/**", "**/.sites-runtime/**", "**/dist/**", "**/.wrangler/**"],
        ...(isCodexSeatbeltSandbox ? { useFsEvents: false, usePolling: true } : {}),
      },
    },
    plugins: [
      ...(localTest ? [localTestLogin(localTestOrigin)] : []),
      vinext(),
      sites({ mockAuth: !standaloneCloudflare && (!!localTest || !managedLinux) }),
      connectorPreview(),
      cloudflare({
        ...(localTest ? { persistState: { path: localTest.state } } : {}),
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: {
          ...(standaloneCloudflare ? cloudflareDeployment : localBindingConfig),
          ...(localTest ? localTest.bindings : {}),
          ...(command === "serve"
            ? {
                // 灵宠约战的对战房间 (lib/pet-duel-room.ts); the Cloudflare build has it in wrangler.cloudflare.json.
                ...(standaloneCloudflare ? {} : {
                  durable_objects: {bindings: [{name: "PET_DUEL", class_name: "PetDuelRoom"}, {name: "PET_DUEL_LOBBY", class_name: "PetDuelLobby"}, {name: "CLUB_READER", class_name: "ClubReader"}, {name: "LINGYUAN", class_name: "LingyuanRoom"}]},
                  migrations: [{tag: "pet-duel-v1", new_sqlite_classes: ["PetDuelRoom"]}, {tag: "pet-duel-v2", new_sqlite_classes: ["PetDuelLobby"]}, {tag: "club-reader-v1", new_sqlite_classes: ["ClubReader"]}, {tag: "lingyuan-v1", new_sqlite_classes: ["LingyuanRoom"]}],
                }),
                services: [
                  {
                    binding: "CONNECTORS",
                    service: "sites-connector-preview",
                    entrypoint: "ConnectorPreview",
                  },
                ],
              }
            : {}),
        },
        ...(command === "serve"
          ? {
              auxiliaryWorkers: [
                {
                  config: {
                    name: "sites-connector-preview",
                    main: "./build/connector-preview-worker.mjs",
                    compatibility_date: "2026-05-15",
                  },
                },
              ],
            }
          : {}),
      }),
    ],
  };
});
