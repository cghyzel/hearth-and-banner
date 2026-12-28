import { defineConfig } from "vite";
import { offline } from "./scripts/offline";

// Relative base so the build works at https://<user>.github.io/<repo>/ whatever the repo is called.
export default defineConfig({ base: "./", plugins: [offline()] });
