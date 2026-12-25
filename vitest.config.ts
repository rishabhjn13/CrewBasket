import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    env: {
      NEXT_PUBLIC_COGNITO_USER_POOL_ID: "ap-southeast-2_testPool",
      NEXT_PUBLIC_COGNITO_CLIENT_ID: "testClientId123",
      NEXT_PUBLIC_FIREBASE_API_KEY: "test-firebase-api-key",
    },
    setupFiles: ["./vitest.setup.ts"],
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: [
            "src/lib/**/*.test.ts",
            "src/services/**/*.test.ts",
            "src/store/**/*.test.ts",
            "src/utils/**/*.test.ts",
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "jsdom",
          environment: "jsdom",
          include: [
            "src/hooks/**/*.test.{ts,tsx}",
            "src/app/**/*.test.{ts,tsx}",
            "src/components/**/*.test.{ts,tsx}",
            "src/dashboard/**/*.test.{ts,tsx}",
            "src/context/**/*.test.{ts,tsx}",
          ],
        },
      },
    ],
  },
});
