import fs from "fs";
import path from "path";

const activeFile = path.resolve("data/dukkan.json");
const backupDir = "/sdcard/Download/dokkan-backups";

function ensureDirs() {
  fs.mkdirSync(path.dirname(activeFile), { recursive: true });
  fs.mkdirSync(backupDir, { recursive: true });
}

function timestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function backupNow() {
  ensureDirs();
  if (!fs.existsSync(activeFile)) {
    throw new Error("ملف البيانات النشط غير موجود: " + activeFile);
  }
  const raw = fs.readFileSync(activeFile, "utf8");
  JSON.parse(raw);
  const target = path.join(backupDir, `dukkan-${timestamp()}.json`);
  fs.writeFileSync(target, raw, "utf8");
  console.log("تم حفظ نسخة احتياطية:", target);
}

function restoreLatest() {
  ensureDirs();
  const files = fs
    .readdirSync(backupDir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  if (files.length === 0) {
    throw new Error("لا توجد ملفات نسخ احتياطية في: " + backupDir);
  }
  const latest = path.join(backupDir, files[files.length - 1]);
  const restoredContent = fs.readFileSync(latest, "utf8");
  JSON.parse(restoredContent);

  if (fs.existsSync(activeFile)) {
    const safetyCopy = path.join(backupDir, `pre-restore-${timestamp()}.json`);
    fs.copyFileSync(activeFile, safetyCopy);
    console.log("تم حفظ نسخة أمان قبل الاستعادة:", safetyCopy);
  }

  fs.writeFileSync(activeFile, restoredContent, "utf8");
  console.log("تمت الاستعادة بنجاح من:", latest);
}

const cmd = process.argv[2];
if (cmd === "backup") {
  backupNow();
} else if (cmd === "restore") {
  restoreLatest();
} else {
  console.log("الاستخدام: node scripts/backup-tool.js [backup|restore]");
  process.exit(1);
}
