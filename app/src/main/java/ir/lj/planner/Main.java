package ir.lj.planner;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.webkit.*;
import android.view.*;
import android.icu.util.Calendar;
import android.icu.util.ULocale;
import java.time.*;
import org.json.*;

public class Main extends Activity {
    WebView web;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(Reminder.CHANNEL,"یادآور برنامه",NotificationManager.IMPORTANCE_HIGH));
        web=new WebView(this);
        web.setBackgroundColor(0xfff7f8f2);
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.setBackgroundColor(0xfff7f8f2);
        int gutter = Math.round(8 * getResources().getDisplayMetrics().density);
        frame.setPadding(0, gutter, 0, gutter);
        frame.addView(web);
        if(Build.VERSION.SDK_INT>=30){
            frame.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top + gutter,bars.right,bars.bottom + gutter);return WindowInsets.CONSUMED;
            });
            getWindow().setDecorFitsSystemWindows(false);
        }
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
        });
        web.addJavascriptInterface(new Bridge(),"Phone");
        setContentView(frame);
        web.loadUrl("file:///android_asset/index.html");
    }
    @Override public void onBackPressed(){web.evaluateJavascript("back()", result->{if("false".equals(result)) super.onBackPressed();});}
    @Override public void onResume(){super.onResume();if(web!=null)web.evaluateJavascript("window.render && render()",null);}
    @Override public void onRequestPermissionsResult(int r,String[] p,int[] g){super.onRequestPermissionsResult(r,p,g);web.evaluateJavascript("render()",null);}
    public class Bridge {
        @JavascriptInterface public void weekDisplay(boolean landscape, boolean fullscreen) {
            runOnUiThread(() -> {
                setRequestedOrientation(landscape
                    ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
                if (Build.VERSION.SDK_INT >= 30) {
                    WindowInsetsController controller = getWindow().getInsetsController();
                    if (controller != null) {
                        controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                        if (fullscreen) controller.hide(WindowInsets.Type.systemBars());
                        else controller.show(WindowInsets.Type.systemBars());
                    }
                } else {
                    int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    if (fullscreen) flags |= View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
                    getWindow().getDecorView().setSystemUiVisibility(flags);
                }
            });
        }
        @JavascriptInterface public String read(){return Reminder.data(Main.this);}
        @JavascriptInterface public boolean save(String json){return Reminder.save(Main.this,json);}
        @JavascriptInterface public boolean notifications(){return getSystemService(NotificationManager.class).areNotificationsEnabled() && getSystemService(NotificationManager.class).getNotificationChannel(Reminder.CHANNEL).getImportance()!=NotificationManager.IMPORTANCE_NONE;}
        @JavascriptInterface public boolean exact(){return Build.VERSION.SDK_INT<31 || getSystemService(AlarmManager.class).canScheduleExactAlarms();}
        @JavascriptInterface public void allow(){runOnUiThread(()->{
            if(!notifications()){
                if(Build.VERSION.SDK_INT>=33 && !getPreferences(0).getBoolean("asked",false)){
                    getPreferences(0).edit().putBoolean("asked",true).apply();
                    requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},1);
                } else startActivity(new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()).putExtra(Settings.EXTRA_CHANNEL_ID,Reminder.CHANNEL));
            } else if(!exact() && Build.VERSION.SDK_INT>=31)startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));
        });}
        @JavascriptInterface public String month(String iso,int delta) throws JSONException {
            ZoneId zone=ZoneId.systemDefault();
            Calendar cal=Calendar.getInstance(new ULocale("fa_IR@calendar=persian"));
            cal.setTimeInMillis(LocalDate.parse(iso).atTime(12,0).atZone(zone).toInstant().toEpochMilli());
            cal.set(Calendar.DAY_OF_MONTH,1);
            cal.add(Calendar.MONTH,delta);
            LocalDate first=Instant.ofEpochMilli(cal.getTimeInMillis()).atZone(zone).toLocalDate();
            return new JSONObject().put("first",first.toString()).put("length",cal.getActualMaximum(Calendar.DAY_OF_MONTH))
                .put("index",cal.get(Calendar.MONTH)).put("year",cal.get(Calendar.YEAR)).toString();
        }
    }
}