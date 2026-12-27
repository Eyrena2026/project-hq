package com.personal.hornysazuremanager;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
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
    @PluginMethod
    public void saveBackup(PluginCall call) {
        String filename = call.getString("filename");
        String content = call.getString("content");
        if (filename == null || filename.trim().isEmpty() || content == null) {
            call.reject("Не удалось подготовить резервную копию");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, filename);
        startActivityForResult(call, intent, "saveBackupResult");
    }

    @ActivityCallback
    private void saveBackupResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.reject("Сохранение отменено");
            return;
        }

        Intent data = result.getData();
        Uri destination = data == null ? null : data.getData();
        if (destination == null) {
            call.reject("Android не вернул место сохранения файла");
            return;
        }

        String content = call.getString("content");
        if (content == null) {
            call.reject("Содержимое резервной копии потеряно");
            return;
        }

        try (OutputStream output = getContext().getContentResolver().openOutputStream(destination, "w")) {
            if (output == null) {
                call.reject("Не удалось открыть файл для записи");
                return;
            }
            output.write(content.getBytes(StandardCharsets.UTF_8));
            output.flush();

            JSObject response = new JSObject();
            response.put("uri", destination.toString());
            response.put("fileName", call.getString("filename"));
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Не удалось записать резервную копию: " + error.getMessage(), error);
        }
    }
}
