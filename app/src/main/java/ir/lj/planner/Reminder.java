package ir.lj.planner;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import org.json.*;
import java.time.*;

public class Reminder extends BroadcastReceiver {
    static final String FIRE = "ir.lj.planner.FIRE";
    static final String CHANNEL = "schedule";
    static String data(Context c) {
        return c.getSharedPreferences("planner", 0).getString("data", "{\"events\":[],\"tasks\":[]}");
    }
    static JSONArray events(Context c) throws JSONException { return new JSONObject(data(c)).getJSONArray("events"); }
    static PendingIntent alarm(Context c, String id, long time) {
        Intent i = new Intent(c, Reminder.class).setAction(FIRE).setData(Uri.parse("planner:event/" + id)).putExtra("time", time);
        return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    static void plan(Context c, JSONObject e) throws JSONException {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        String id = e.getString("id");
        am.cancel(alarm(c, id, 0));
        if (!e.optBoolean("alarm")) return;
        ZonedDateTime now = ZonedDateTime.now();
        LocalDate day = now.toLocalDate();
        int week = e.getInt("week");
        if (week < 0) day = LocalDate.parse(e.getString("date"));
        else day = day.plusDays(Math.floorMod(week - (day.getDayOfWeek().getValue()+1)%7, 7));
        JSONArray skipped = e.optJSONArray("skip");
        java.util.HashSet<String> exceptions = new java.util.HashSet<>();
        if (skipped != null) for (int i=0;i<skipped.length();i++) exceptions.add(skipped.getString(i));
        while (true) {
            ZonedDateTime start = day.atStartOfDay().plusMinutes(e.getInt("start")).atZone(now.getZone());
            if (start.isAfter(now) && !exceptions.contains(day.toString())) {
                long time = start.toInstant().toEpochMilli();
                PendingIntent pi = alarm(c, id, time);
                try {
                    if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
                        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, pi);
                        return;
                    }
                } catch (SecurityException ignored) {}
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, pi);
                return;
            }
            if (week < 0) return;
            day = day.plusWeeks(1);
        }
    }
    static synchronized boolean save(Context c,String value) {
        try {
            JSONArray old = events(c), updated = new JSONObject(value).getJSONArray("events");
            if (!c.getSharedPreferences("planner",0).edit().putString("data",value).commit()) return false;
            AlarmManager am=c.getSystemService(AlarmManager.class);
            for(int i=0;i<old.length();i++) am.cancel(alarm(c,old.getJSONObject(i).getString("id"),0));
            for(int i=0;i<updated.length();i++) plan(c,updated.getJSONObject(i));
            return true;
        } catch(Exception ex) { android.util.Log.e("Planner","Save failed",ex); return false; }
    }
    @Override public void onReceive(Context c,Intent intent) {
        synchronized(Reminder.class) {
            try {
                JSONArray all=events(c);
                for(int i=0;i<all.length();i++) {
                    JSONObject e=all.getJSONObject(i);
                    if(FIRE.equals(intent.getAction())) {
                        if(!intent.getData().equals(Uri.parse("planner:event/"+e.getString("id")))) continue;
                        if(e.optBoolean("alarm")) {
                            PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
                            Notification n=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.leaf)
                                .setContentTitle(e.getString("title")).setContentText("زمان شروع این برنامه رسیده است")
                                .setContentIntent(open).setAutoCancel(true).build();
                            c.getSystemService(NotificationManager.class).notify(e.getString("id"),1,n);
                        }
                    }
                    plan(c,e);
                }
            } catch(Exception ex) { android.util.Log.e("Planner","Reminder failed",ex); }
        }
    }
}