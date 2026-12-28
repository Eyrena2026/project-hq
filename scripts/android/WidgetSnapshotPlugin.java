package com.personal.hornysazuremanager;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

@CapacitorPlugin(name = "WidgetSnapshot")
public class WidgetSnapshotPlugin extends Plugin {
    private static final String PREFS = "project_hq_widget";
    private static final String SNAPSHOT = "snapshot";

    @PluginMethod
    public void updateSnapshot(PluginCall call) {
        String raw = call.getString("snapshot");
        if (raw == null || raw.trim().isEmpty()) {
            call.reject("Пустой снимок данных виджета");
            return;
        }
        try {
            JSONObject parsed = new JSONObject(raw);
            boolean saved = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putString(SNAPSHOT, parsed.toString()).commit();
            if (!saved) throw new IllegalStateException("Не удалось сохранить данные виджета");
            Context context = getContext();
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            ComponentName provider = new ComponentName(context, ProjectDashboardWidgetProvider.class);
            int[] ids = manager.getAppWidgetIds(provider);
            if (ids != null && ids.length > 0) {
                new ProjectDashboardWidgetProvider().onUpdate(context, manager, ids);
            }
            JSObject result = new JSObject();
            result.put("updated", true);
            result.put("widgets", ids == null ? 0 : ids.length);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Не удалось обновить виджет: " + error.getMessage(), error);
        }
    }
}
