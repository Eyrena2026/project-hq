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

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BackupExportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
"""
(PACKAGE_DIR / "MainActivity.java").write_text(main_activity, encoding="utf-8")
print("Installed native Android backup export plugin and registered it in MainActivity.")
