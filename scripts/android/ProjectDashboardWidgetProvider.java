package com.personal.hornysazuremanager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.*;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.util.Base64;
import android.widget.RemoteViews;
import org.json.*;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class ProjectDashboardWidgetProvider extends AppWidgetProvider {
 private static final String PREFS="project_hq_widget", SNAPSHOT="snapshot";
 private static final String PREV="com.personal.hornysazuremanager.WIDGET_PREV", NEXT="com.personal.hornysazuremanager.WIDGET_NEXT";
 @Override public void onReceive(Context c, Intent i){super.onReceive(c,i);String a=i.getAction();if(PREV.equals(a)||NEXT.equals(a)){SharedPreferences p=c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);int n=p.getInt("showcase_index",0)+(NEXT.equals(a)?1:-1);p.edit().putInt("showcase_index",Math.max(0,n)).apply();AppWidgetManager m=AppWidgetManager.getInstance(c);onUpdate(c,m,m.getAppWidgetIds(new ComponentName(c,ProjectDashboardWidgetProvider.class)));}}
 @Override public void onUpdate(Context c,AppWidgetManager m,int[] ids){JSONObject d;try{d=new JSONObject(c.getSharedPreferences(PREFS,Context.MODE_PRIVATE).getString(SNAPSHOT,"{}"));}catch(Exception e){d=new JSONObject();}for(int id:ids)render(c,m,id,d);}
 private PendingIntent broadcast(Context c,int id,String action){Intent i=new Intent(c,ProjectDashboardWidgetProvider.class).setAction(action).setData(Uri.parse("widget://"+id+"/"+action));return PendingIntent.getBroadcast(c,action.hashCode()+id,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 private PendingIntent launch(Context c,int id,String target){Intent i=c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());if(i==null)return null;i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP);i.putExtra("widget_target",target);i.setData(Uri.parse("projecthq://widget/"+target+"/"+id));return PendingIntent.getActivity(c,("launch:"+target).hashCode()+id,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 private void setLaunch(RemoteViews v,Context c,int id,int view,String target){PendingIntent p=launch(c,id,target);if(p!=null)v.setOnClickPendingIntent(view,p);}
 private void render(Context c,AppWidgetManager m,int id,JSONObject d){
  RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.project_dashboard_widget);
  JSONArray showcase=d.optJSONArray("showcase");int count=showcase==null?0:showcase.length();SharedPreferences prefs=c.getSharedPreferences(PREFS,Context.MODE_PRIVATE);int index=count==0?0:Math.floorMod(prefs.getInt("showcase_index",0),count);if(count>0){JSONObject item=showcase.optJSONObject(index);v.setTextViewText(R.id.widget_showcase_name,item.optString("name","Изображение"));String encoded=item.optString("image","");try{int comma=encoded.indexOf(',');byte[] bytes=Base64.decode(comma>=0?encoded.substring(comma+1):encoded,Base64.DEFAULT);Bitmap bmp=BitmapFactory.decodeByteArray(bytes,0,bytes.length);if(bmp!=null)v.setImageViewBitmap(R.id.widget_showcase_image,bmp);}catch(Exception ignored){}}else v.setTextViewText(R.id.widget_showcase_name,"Добавь изображения в витрину");
  v.setOnClickPendingIntent(R.id.widget_showcase_prev,broadcast(c,id,PREV));v.setOnClickPendingIntent(R.id.widget_showcase_next,broadcast(c,id,NEXT));
  JSONArray contacts=d.optJSONArray("contacts");int[] contactViews={R.id.widget_contact_1,R.id.widget_contact_2,R.id.widget_contact_3};for(int x=0;x<3;x++){if(contacts!=null&&x<contacts.length()){JSONObject o=contacts.optJSONObject(x);String name=o.optString("name","Контакт");String role=o.optString("role","");String url=o.optString("url","");v.setTextViewText(contactViews[x],name+(role.isEmpty()?"":" · "+role));if(!url.isEmpty()){Intent open=new Intent(Intent.ACTION_VIEW,Uri.parse(url));PendingIntent p=PendingIntent.getActivity(c,8000+id*10+x,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);v.setOnClickPendingIntent(contactViews[x],p);}else setLaunch(v,c,id,contactViews[x],"contacts");}else v.setTextViewText(contactViews[x],x==0?"Контакты пока не добавлены":"");}
  v.setTextViewText(R.id.widget_budget_monthly,"Месяц · "+d.optString("monthly","—"));v.setTextViewText(R.id.widget_budget_total,"Общий остаток · "+d.optString("total","—"));v.setTextViewText(R.id.widget_budget_collection,"Коллекция · "+d.optString("collection","—"));
  JSONArray days=d.optJSONArray("calendar");StringBuilder cal=new StringBuilder(d.optString("calendar_month","Календарь задач"));if(days!=null)for(int x=0;x<Math.min(7,days.length());x++){JSONObject day=days.optJSONObject(x);if(day!=null)cal.append("\n").append(day.optString("date","")).append("  ·  ").append(day.optString("tasks","Нет задач"));}v.setTextViewText(R.id.widget_calendar,cal.toString());setLaunch(v,c,id,R.id.widget_calendar,"calendar");
  String[] keys={"shopping","creative","comfort"};int[] ids={R.id.widget_projects_shopping,R.id.widget_projects_creative,R.id.widget_projects_comfort};String[] labels={"Покупки","Творчество","Комфорт"};for(int x=0;x<3;x++){JSONArray rows=d.optJSONArray(keys[x]);int n=rows==null?0:rows.length();String first=n>0?rows.optJSONObject(0).optString("title",""):"";v.setTextViewText(ids[x],labels[x]+" · "+n+(first.isEmpty()?"":"  —  "+first));setLaunch(v,c,id,ids[x],"projects:"+keys[x]);}
  v.setTextViewText(R.id.widget_updated,"Обновлено · "+new SimpleDateFormat("HH:mm",Locale.getDefault()).format(new Date()));setLaunch(v,c,id,R.id.widget_root,"home");m.updateAppWidget(id,v);
 }
}