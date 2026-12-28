from pathlib import Path
import shutil
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PACKAGE_DIR = ROOT / "android/app/src/main/java/com/personal/hornysazuremanager"
PACKAGE_DIR.mkdir(parents=True, exist_ok=True)

shutil.copyfile(
    ROOT / "scripts/android/BackupExportPlugin.java",
    PACKAGE_DIR / "BackupExportPlugin.java",
)
shutil.copyfile(
    ROOT / "scripts/android/WidgetSnapshotPlugin.java",
    PACKAGE_DIR / "WidgetSnapshotPlugin.java",
)
shutil.copyfile(
    ROOT / "scripts/android/ProjectDashboardWidgetProvider.java",
    PACKAGE_DIR / "ProjectDashboardWidgetProvider.java",
)

ANDROID_RES = ROOT / "android/app/src/main/res"
for source, destination in [
    ("layout/project_dashboard_widget.xml", "layout/project_dashboard_widget.xml"),
    ("drawable/project_dashboard_widget_bg.xml", "drawable/project_dashboard_widget_bg.xml"),
    ("values/widget_styles.xml", "values/widget_styles.xml"),
    ("values/widget_strings.xml", "values/widget_strings.xml"),
    ("xml/project_dashboard_widget_info.xml", "xml/project_dashboard_widget_info.xml"),
]:
    target = ANDROID_RES / destination
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / "scripts/android/res" / source, target)

manifest = ROOT / "android/app/src/main/AndroidManifest.xml"
android_ns = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", android_ns)
tree = ET.parse(manifest)
application = tree.getroot().find("application")
if application is None:
    raise RuntimeError("AndroidManifest.xml has no application element")
receiver_name = "com.personal.hornysazuremanager.ProjectDashboardWidgetProvider"
receiver = next((node for node in application.findall("receiver")
                 if node.get(f"{{{android_ns}}}name") == receiver_name), None)
if receiver is None:
    receiver = ET.SubElement(application, "receiver")
    receiver.set(f"{{{android_ns}}}name", receiver_name)
receiver.set(f"{{{android_ns}}}label", "Hornys Azure · Обзор")
receiver.set(f"{{{android_ns}}}exported", "true")
meta = next((node for node in receiver.findall("meta-data")
             if node.get(f"{{{android_ns}}}name") == "android.appwidget.provider"), None)
if meta is None:
    meta = ET.SubElement(receiver, "meta-data")
meta.set(f"{{{android_ns}}}name", "android.appwidget.provider")
meta.set(f"{{{android_ns}}}resource", "@xml/project_dashboard_widget_info")
intent_filter = next((node for node in receiver.findall("intent-filter")
                      if any(action.get(f"{{{android_ns}}}name") == "android.appwidget.action.APPWIDGET_UPDATE"
                             for action in node.findall("action"))), None)
if intent_filter is None:
    intent_filter = ET.SubElement(receiver, "intent-filter")
action = ET.SubElement(intent_filter, "action")
action.set(f"{{{android_ns}}}name", "android.appwidget.action.APPWIDGET_UPDATE")
ET.indent(tree, space="    ")
tree.write(manifest, encoding="utf-8", xml_declaration=True)

main_activity = """package com.personal.hornysazuremanager;

import android.os.Bundle;\nimport java.io.PrintWriter;\nimport java.io.StringWriter;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BackupExportPlugin.class);
        registerPlugin(WidgetSnapshotPlugin.class);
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
print("Installed Android backup and read-only dashboard widget plugins, resources, receiver and MainActivity registrations.")
