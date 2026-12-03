import { loadEnvConfig } from "@next/env";
import { initializeGoogleSheets } from "../src/lib/init-sheets";

async function main() {
  loadEnvConfig(process.cwd());
  console.log("Memeriksa dan menginisialisasi Google Sheets...");

  const result = await initializeGoogleSheets(true);

  if (result.alreadyReady) {
    console.log("Semua 5 sheet dan header sudah siap.");
  } else {
    if (result.createdSheets.length > 0) {
      console.log("Sheet baru dibuat:", result.createdSheets.join(", "));
    }
    if (result.updatedHeaders.length > 0) {
      console.log("Header diperbarui:", result.updatedHeaders.join(", "));
    }
    if (result.seededDefaults.length > 0) {
      console.log("Data default diisi:", result.seededDefaults.join(", "));
    }
    console.log("Inisialisasi Google Sheets selesai!");
  }
}

main().catch((err) => {
  console.error("Gagal menginisialisasi Google Sheets:", err.message);
  process.exit(1);
});
