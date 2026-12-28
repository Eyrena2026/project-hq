package com.personal.hornysazuremanager;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class ProjectDashboardWidgetProvider extends AppWidgetProvider {
    private static final String PREFS = "project_hq_widget";
    private static final String SNAPSHOT = "snapshot";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        SharedPreferences preferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONObject data;
        try { data = new JSONObject(preferences.getString(SNAPSHOT, "{}")); }
        catch (Exception error) { data = new JSONObject(); }
        for (int id : ids) updateOne(context, manager, id, data);
    }

    private void updateOne(Context context, AppWidgetManager manager, int id, JSONObject data) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.project_dashboard_widget);
        views.setTextViewText(R.id.widget_updated, "Обзор · " +
            new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date()));
        views.setTextViewText(R.id.widget_projects, data.optString("projects", "—"));
        views.setTextViewText(R.id.widget_tasks, data.optString("tasks", "—"));
        views.setTextViewText(R.id.widget_ideas, data.optString("ideas", "—"));
        views.setTextViewText(R.id.widget_waiting, data.optString("waiting", "—"));
        views.setTextViewText(R.id.widget_total, data.optString("total", "—"));
        views.setTextViewText(R.id.widget_monthly, data.optString("monthly", "—"));
        views.setTextViewText(R.id.widget_collection, data.optString("collection", "—"));
        views.setTextViewText(R.id.widget_cushion, data.optString("cushion", "—"));

        JSONArray tasks = data.optJSONArray("upcoming");
        StringBuilder upcoming = new StringBuilder();
        if (tasks != null && tasks.length() > 0) {
            for (int i = 0; i < Math.min(3, tasks.length()); i++) {
                JSONObject task = tasks.optJSONObject(i);
                if (task == null) continue;
                if (upcoming.length() > 0) upcoming.append("\\n");
                upcoming.append("• ").append(task.optString("title", "Задача"));
                String date = task.optString("date", "");
                if (!date.isEmpty()) upcoming.append("  ·  ").append(date);
            }
        } else {
            upcoming.append("Нет ближайших задач");
        }
        views.setTextViewText(R.id.widget_upcoming, upcoming.toString());

        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pending = PendingIntent.getActivity(context, 7000 + id, launch,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_root, pending);
        }
        manager.updateAppWidget(id, views);
    }
}
