from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
PACKAGE_DIR = ROOT / "android/app/src/main/java/com/personal/hornysazuremanager"
PACKAGE_DIR.mkdir(parents=True, exist_ok=True)

shutil.copyfile(
    ROOT / "scripts/android/BackupExportPlugin.java",
    PACKAGE_DIR / "BackupExportPlugin.java",
)

main_activity = """package com.personal.hornysazuremanager;

import android.os.Bundle;\nimport java.io.PrintWriter;\nimport java.io.StringWriter;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BackupExportPlugin.class);
        installCrashRecorder();
        super.onCreate(savedInstanceState);
    }

    private void installCrashRecorder() {
        final Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            try {
                StringWriter trace = new StringWriter();
                error.printStackTrace(new PrintWriter(trace));
                getSharedPreferences("backup_export_state", MODE_PRIVATE).edit()
                    .putString("last_crash", trace.toString())
                    .putString("last_status", "app_crash")
                    .putString("last_message", error.toString())
                    .commit();
            } catch (Exception ignored) { }
            if (previous != null) previous.uncaughtException(thread, error);
            else android.os.Process.killProcess(android.os.Process.myPid());
        });
    }
}
"""
(PACKAGE_DIR / "MainActivity.java").write_text(main_activity, encoding="utf-8")
print("Installed native Android backup export plugin and registered it in MainActivity.")
