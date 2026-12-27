package com.personal.hornysazuremanager;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "BackupExport")
public class BackupExportPlugin extends Plugin {
    // Keep the payload independently of PluginCall while Android's document picker
    // temporarily takes the activity to the background.
    private byte[] pendingBackupBytes;
    private String pendingFilename;

    @PluginMethod
    public void saveBackup(PluginCall call) {
        String filename = call.getString("filename");
        String content = call.getString("content");
        if (filename == null || filename.trim().isEmpty() || content == null || content.isEmpty()) {
            call.reject("Не удалось подготовить резервную копию: данные пусты");
            return;
        }

        byte[] payload = content.getBytes(StandardCharsets.UTF_8);
        if (payload.length == 0) {
            call.reject("Резервная копия пуста");
            return;
        }

        pendingBackupBytes = payload;
        pendingFilename = filename;

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, filename);
        startActivityForResult(call, intent, "saveBackupResult");
    }

    @ActivityCallback
    private void saveBackupResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            clearPendingBackup();
            return;
        }
        if (result.getResultCode() != Activity.RESULT_OK) {
            clearPendingBackup();
            call.reject("Сохранение отменено");
            return;
        }

        Intent data = result.getData();
        Uri destination = data == null ? null : data.getData();
        if (destination == null) {
            clearPendingBackup();
            call.reject("Android не вернул место сохранения файла");
            return;
        }

        byte[] payload = pendingBackupBytes;
        String filename = pendingFilename;
        clearPendingBackup();
        if (payload == null || payload.length == 0) {
            call.reject("Не удалось сохранить резервную копию: содержимое потеряно при открытии окна сохранения");
            return;
        }

        try {
            try (OutputStream output = getContext().getContentResolver().openOutputStream(destination, "wt")) {
                if (output == null) {
                    call.reject("Не удалось открыть файл для записи");
                    return;
                }
                output.write(payload);
                output.flush();
            }

            // Verify what the selected document provider actually stored before
            // reporting success to JavaScript.
            long writtenBytes = 0;
            try (InputStream input = getContext().getContentResolver().openInputStream(destination)) {
                if (input == null) {
                    call.reject("Не удалось проверить сохранённую резервную копию");
                    return;
                }
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) writtenBytes += count;
            }
            if (writtenBytes != payload.length) {
                call.reject("Файл записан не полностью: " + writtenBytes + " из " + payload.length + " байт");
                return;
            }

            JSObject response = new JSObject();
            response.put("uri", destination.toString());
            response.put("fileName", filename);
            response.put("bytes", writtenBytes);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Не удалось записать резервную копию: " + error.getMessage(), error);
        }
    }

    private void clearPendingBackup() {
        pendingBackupBytes = null;
        pendingFilename = null;
    }
}
