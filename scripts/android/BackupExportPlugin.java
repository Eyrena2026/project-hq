package com.personal.hornysazuremanager;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract;

import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "BackupExport")
public class BackupExportPlugin extends Plugin {
    private static final String PREFS = "backup_export_state";
    private static final String PENDING_FILE = "pending_file";
    private static final String PENDING_FILENAME = "pending_filename";
    private static final String LAST_STATUS = "last_status";
    private static final String LAST_FILENAME = "last_filename";
    private static final String LAST_BYTES = "last_bytes";
    private static final String LAST_MESSAGE = "last_message";
    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void prepareBackup(PluginCall call) {
        String content = call.getString("content");
        if (content == null || content.trim().isEmpty()) {
            call.reject("Не удалось подготовить резервную копию: данные пусты");
            return;
        }

        final byte[] payload;
        try {
            Object parsed = new JSONTokener(content).nextValue();
            if (!(parsed instanceof JSONObject)) {
                call.reject("Не удалось подготовить резервную копию: корень JSON должен быть объектом");
                return;
            }
            JSONObject backup = (JSONObject) parsed;
            if (!"project-hq-backup".equals(backup.optString("format")) ||
                (backup.optInt("version") < 1 || backup.optInt("version") > 3) ||
                !(backup.opt("data") instanceof JSONObject)) {
                call.reject("Не удалось подготовить резервную копию: неверный формат данных");
                return;
            }
            payload = content.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        } catch (Exception error) {
            call.reject("Не удалось подготовить резервную копию: JSON повреждён", error);
            return;
        }

        if (payload.length == 0) {
            call.reject("Резервная копия пуста");
            return;
        }

        File tempFile = null;
        try {
            clearPendingFile();
            tempFile = File.createTempFile("project-hq-backup-", ".json", getContext().getCacheDir());
            try (FileOutputStream output = new FileOutputStream(tempFile)) {
                output.write(payload);
                output.flush();
                output.getFD().sync();
            }
            boolean saved = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putString(PENDING_FILE, tempFile.getName())
                .putString(LAST_STATUS, "prepared")
                .putLong(LAST_BYTES, payload.length)
                .remove(LAST_MESSAGE).commit();
            if (!saved) throw new IllegalStateException("Не удалось сохранить подготовленную резервную копию");

            JSObject response = new JSObject();
            response.put("bytes", payload.length);
            call.resolve(response);
        } catch (Exception error) {
            if (tempFile != null) tempFile.delete();
            clearPendingFile();
            call.reject("Не удалось подготовить резервную копию: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void saveBackup(PluginCall call) {
        String filename = call.getString("filename");
        if (filename == null || filename.trim().isEmpty()) {
            call.reject("Не задано имя файла резервной копии");
            return;
        }
        android.content.SharedPreferences preferences = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String pendingName = preferences.getString(PENDING_FILE, null);
        File tempFile = pendingName == null ? null : new File(getContext().getCacheDir(), pendingName);
        if (tempFile == null || !tempFile.isFile() || tempFile.length() == 0) {
            call.reject("Подготовленная резервная копия не найдена. Повтори экспорт.");
            return;
        }

        boolean saved = preferences.edit()
            .putString(PENDING_FILENAME, filename)
            .putString(LAST_STATUS, "pending")
            .putString(LAST_FILENAME, filename)
            .remove(LAST_MESSAGE).commit();
        if (!saved) {
            call.reject("Не удалось сохранить состояние резервного копирования");
            return;
        }

        try {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("application/json");
            intent.putExtra(Intent.EXTRA_TITLE, filename);
            // This PluginCall contains only the filename. The large JSON payload was
            // written by prepareBackup in a separate, already completed bridge call.
            startActivityForResult(call, intent, "saveBackupResult");
        } catch (Exception error) {
            clearPendingFile();
            call.reject("Не удалось открыть сохранение резервной копии: " + error.getMessage(), error);
        }
    }

    @ActivityCallback
    private void saveBackupResult(PluginCall call, ActivityResult result) {
        File tempFile = takePendingFile();
        String filename = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(PENDING_FILENAME, "hornys-azure-manager-backup.json");
        if (result.getResultCode() != Activity.RESULT_OK) {
            if (tempFile != null) tempFile.delete();
            recordExportStatus("cancelled", filename, 0, "Сохранение отменено");
            if (call != null) call.reject("Сохранение отменено");
            return;
        }

        recordExportStatus("picker_result_received", filename, 0, "Android вернул результат выбора документа");
        Intent data = result.getData();
        Uri destination = data == null ? null : data.getData();
        if (destination == null) {
            if (tempFile != null) tempFile.delete();
            recordExportStatus("error", filename, 0, "Android не вернул место сохранения файла");
            if (call != null) call.reject("Android не вернул место сохранения файла");
            return;
        }
        if (tempFile == null || !tempFile.isFile() || tempFile.length() == 0) {
            if (tempFile != null) tempFile.delete();
            recordExportStatus("error", filename, 0, "Временная резервная копия не найдена или пуста. Повтори экспорт.");
            if (call != null) call.reject("Временная резервная копия не найдена или пуста. Повтори экспорт.");
            return;
        }

        recordExportStatus("copy_queued", filename, tempFile.length(), "Копирование поставлено в очередь");
        final String selectedFilename = filename;
        ioExecutor.execute(() -> copyAndVerify(call, destination, tempFile, selectedFilename));
    }

    private void copyAndVerify(PluginCall call, Uri destination, File tempFile, String filename) {
        String stage = "подготовка";
        boolean destinationVerified = false;
        try {
            long sourceBytes = tempFile.length();
            if (sourceBytes <= 0) throw new IllegalStateException("временный JSON пуст");
            String sourceHash = sha256(tempFile);
            long copiedBytes = 0;
            MessageDigest copiedDigest = MessageDigest.getInstance("SHA-256");

            stage = "открытие документа Android";
            recordExportStatus("opening_document", filename, sourceBytes, stage);
            try (ParcelFileDescriptor descriptor = getContext().getContentResolver().openFileDescriptor(destination, "w")) {
                if (descriptor == null) throw new IllegalStateException("ContentProvider не открыл дескриптор записи");
                stage = "запись в документ Android";
                recordExportStatus("writing_document", filename, sourceBytes, stage);
                try (InputStream input = new FileInputStream(tempFile);
                     FileOutputStream output = new FileOutputStream(descriptor.getFileDescriptor())) {
                    byte[] buffer = new byte[64 * 1024];
                    int count;
                    while ((count = input.read(buffer)) != -1) {
                        output.write(buffer, 0, count);
                        copiedDigest.update(buffer, 0, count);
                        copiedBytes += count;
                    }
                    output.flush();
                    // Some document providers expose a pipe rather than a seekable file.
                    // In that case fsync is unsupported, but closing the stream still completes the write.
                    try { output.getFD().sync(); } catch (java.io.SyncFailedException ignored) { }
                }
            }

            String copiedHash = toHex(copiedDigest.digest());
            if (copiedBytes != sourceBytes || !sourceHash.equals(copiedHash)) {
                throw new IllegalStateException("число записанных байтов или SHA-256 не совпадает с исходником");
            }

            stage = "повторное чтение сохранённого документа";
            recordExportStatus("verifying_document", filename, copiedBytes, stage);
            long verifiedBytes = 0;
            MessageDigest verifiedDigest = MessageDigest.getInstance("SHA-256");
            try (InputStream input = getContext().getContentResolver().openInputStream(destination)) {
                if (input == null) throw new IllegalStateException("ContentProvider не разрешил повторное чтение документа");
                byte[] buffer = new byte[64 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    verifiedDigest.update(buffer, 0, count);
                    verifiedBytes += count;
                }
            }

            String verifiedHash = toHex(verifiedDigest.digest());
            if (verifiedBytes != sourceBytes || !sourceHash.equals(verifiedHash)) {
                throw new IllegalStateException("проверка файла не пройдена: ожидалось " + sourceBytes +
                    " байт, прочитано " + verifiedBytes + "; SHA-256 не совпадает");
            }
            destinationVerified = true;

            JSObject response = new JSObject();
            response.put("uri", destination.toString());
            response.put("fileName", filename);
            response.put("bytes", verifiedBytes);
            response.put("sha256", verifiedHash);
            recordExportStatus("success", filename, verifiedBytes, "Резервная копия сохранена и проверена");
            if (call != null) mainHandler.post(() -> call.resolve(response));
        } catch (Exception error) {
            if (!destinationVerified) {
                try { DocumentsContract.deleteDocument(getContext().getContentResolver(), destination); }
                catch (Exception ignored) { }
            }
            String message = "Этап: " + stage + ". " + (error.getMessage() == null ? error.getClass().getSimpleName() : error.getMessage());
            recordExportStatus("error", filename, 0, message);
            if (call != null) mainHandler.post(() -> call.reject("Не удалось сохранить резервную копию. " + message, error));
        } finally {
            tempFile.delete();
        }
    }

    @PluginMethod
    public void getLastExportStatus(PluginCall call) {
        android.content.SharedPreferences preferences = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSObject result = new JSObject();
        result.put("status", preferences.getString(LAST_STATUS, "none"));
        result.put("fileName", preferences.getString(LAST_FILENAME, ""));
        result.put("bytes", preferences.getLong(LAST_BYTES, 0));
        result.put("message", preferences.getString(LAST_MESSAGE, ""));
        result.put("crash", preferences.getString("last_crash", ""));
        call.resolve(result);
    }

    private void recordExportStatus(String status, String filename, long bytes, String message) {
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(LAST_STATUS, status)
            .putString(LAST_FILENAME, filename == null ? "" : filename)
            .putLong(LAST_BYTES, bytes)
            .putString(LAST_MESSAGE, message == null ? "" : message)
            .commit();
    }

    private File takePendingFile() {
        android.content.SharedPreferences preferences = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String name = preferences.getString(PENDING_FILE, null);
        String filename = preferences.getString(PENDING_FILENAME, null);
        preferences.edit().remove(PENDING_FILE).commit();
        return name == null ? null : new File(getContext().getCacheDir(), name);
    }

    private void clearPendingFile() {
        android.content.SharedPreferences preferences = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String name = preferences.getString(PENDING_FILE, null);
        preferences.edit().remove(PENDING_FILE).remove(PENDING_FILENAME).commit();
        if (name != null) new File(getContext().getCacheDir(), name).delete();
    }

    private static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream input = new FileInputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            int count;
            while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
        }
        return toHex(digest.digest());
    }

    private static String toHex(byte[] bytes) {
        StringBuilder result = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) result.append(String.format("%02x", value & 0xff));
        return result.toString();
    }
}
