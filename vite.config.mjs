import { cpSync, existsSync, readdirSync, readFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { defineConfig } from "vite";

const projectRoot = process.cwd();
import { validateCatalog } from "./catalogo-local.mjs";
const classicScripts = ["catalogo-config.js", "catalog-search.js", "script.js"];

export default defineConfig(({ mode }) => ({
  appType: "mpa",
  base: "./",
  server: {
    host: "127.0.0.1",
    watch: { ignored: ["**/data/catalogo-local/**", "**/output/**"] }
  },
  preview: {
    host: "127.0.0.1"
  },
  build: {
    reportCompressedSize: false,
    rollupOptions: {
      input: {
        store: resolve(projectRoot, "index.html"),
        ...(mode !== "storefront" && existsSync(resolve(projectRoot, "admin.html")) ? { admin: resolve(projectRoot, "admin.html") } : {})
      }
    }
  },
  plugins: [{
    name: "copy-local-catalog-images",
    writeBundle(outputOptions) {
      const outputDirectory = outputOptions.dir || resolve(projectRoot, "dist");

      const products = validateCatalog(JSON.parse(readFileSync(resolve(projectRoot, "catalogo.json"), "utf8")));
      const photos = new Set(products.flatMap(product => [product.capa, ...product.galeria]));
      for (const photo of photos) {
        const target = resolve(outputDirectory, photo);
        mkdirSync(dirname(target), { recursive: true });
        cpSync(resolve(projectRoot, photo), target);
      }
      const banners = readdirSync(projectRoot).filter(file => /^hero-[a-z0-9]+\.jpg$/.test(file));
      for (const file of ["catalogo.json", ...classicScripts, ...banners]) {
        const source = resolve(projectRoot, file);
        if (existsSync(source)) {
          cpSync(source, resolve(outputDirectory, file));
        }
      }
    }
  }]
}));
