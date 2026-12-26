package dev.dsh.phone;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.graphics.drawable.StateListDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.widget.*;
import static android.view.ViewGroup.LayoutParams.*;

final class Ui {
    final int paper, surface, ink, muted, line, onPrimary, error;
    final Typeface medium = Typeface.create("sans-serif-medium", Typeface.NORMAL);
    final Activity activity;
    final LinearLayout root;
    LinearLayout page;

    Ui(Activity activity) {
        this.activity = activity;
        boolean dark = (activity.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        // Match the light/dark label and border tokens of the DSH web shell.
        paper = dark ? 0xff18191b : 0xffffffff;
        surface = dark ? 0xff252629 : 0xfff5f6f8;
        ink = dark ? 0xfff9fafb : 0xff0f1115;
        muted = dark ? 0xffcfd3d6 : 0xff61666b;
        line = dark ? 0x1fffffff : 0x1a000000;
        onPrimary = dark ? 0xff18191b : 0xffffffff;
        error = dark ? 0xffffaaa4 : 0xffb52628;
        root = column();
        root.setBackgroundColor(paper);
        root.setImportantForContentCapture(View.IMPORTANT_FOR_CONTENT_CAPTURE_NO_EXCLUDE_DESCENDANTS);
        root.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        activity.getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            Insets safe = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                    | WindowInsets.Type.ime());
            v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return WindowInsets.CONSUMED;
        });
        activity.setContentView(root);
        int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        activity.getWindow().setStatusBarColor(paper);
        activity.getWindow().setNavigationBarColor(paper);
        root.post(() -> activity.getWindow().getInsetsController().setSystemBarsAppearance(dark ? 0 : light, light));
    }

    int dp(int n) { return Math.round(n * activity.getResources().getDisplayMetrics().density); }

    private LinearLayout column() {
        LinearLayout box = new LinearLayout(activity);
        box.setOrientation(LinearLayout.VERTICAL);
        return box;
    }

    void screen(String title, String detail) {
        root.removeAllViews();
        ScrollView scroll = new ScrollView(activity);
        root.addView(scroll, MATCH_PARENT, MATCH_PARENT);
        page = column();
        page.setPadding(dp(24), dp(24), dp(24), dp(28));
        scroll.addView(page, MATCH_PARENT, WRAP_CONTENT);
        TextView brand = text("DeepSeek Harness", 17, ink, 0);
        brand.setTypeface(medium);
        brand.setGravity(Gravity.CENTER_VERTICAL);
        android.graphics.drawable.Drawable mark = activity.getDrawable(R.drawable.phone);
        mark.mutate().setTint(ink);
        mark.setBounds(0, 0, dp(34), dp(34));
        brand.setCompoundDrawables(mark, null, null, null);
        brand.setCompoundDrawablePadding(dp(10));
        View divider = new View(activity);
        divider.setBackgroundColor(line);
        add(divider, dp(1), 18);
        TextView heading = text(title, 26, ink, 28);
        heading.setTypeface(medium);
        heading.setAccessibilityHeading(true);
        if (detail != null) text(detail, 16, muted, 8);
        page.setAccessibilityPaneTitle(title);
    }

    void add(View v, int height, int margin) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(MATCH_PARENT, height);
        lp.topMargin = dp(margin);
        page.addView(v, lp);
    }

    TextView text(String value, int size, int color, int margin) {
        TextView label = new TextView(activity);
        label.setText(value);
        label.setTextColor(color);
        label.setTextSize(size);
        label.setLineSpacing(0, 1.08f);
        add(label, WRAP_CONTENT, margin);
        return label;
    }

    GradientDrawable shape(int color, int stroke) {
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(12));
        bg.setColor(color);
        if (stroke != 0) bg.setStroke(dp(2), stroke);
        return bg;
    }

    private void interactive(View button, int color, Runnable listener) {
        button.setStateListAnimator(null);
        int fill = color == onPrimary ? ink : surface;
        StateListDrawable bg = new StateListDrawable();
        bg.addState(new int[]{android.R.attr.state_focused}, shape(fill, color));
        bg.addState(new int[]{}, shape(fill, 0));
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(line), bg, null));
        button.setOnClickListener(v -> listener.run());
    }

    private Button button(String title, int color, Runnable listener) {
        Button button = new Button(activity);
        button.setAllCaps(false);
        button.setText(title);
        button.setTextSize(16);
        button.setTypeface(medium);
        button.setLetterSpacing(0);
        button.setTextColor(color);
        button.setMinHeight(dp(50));
        button.setPadding(dp(14), dp(12), dp(14), dp(12));
        interactive(button, color, listener);
        return button;
    }

    void computer(String name, Runnable open, Runnable remove) {
        LinearLayout row = new LinearLayout(activity);
        row.setBackground(shape(surface, 0));
        row.setGravity(Gravity.CENTER_VERTICAL);
        Button label = button(name, ink, open);
        label.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        label.setMinHeight(dp(68));
        label.setCompoundDrawablesWithIntrinsicBounds(R.drawable.computer, 0, 0, 0);
        label.setCompoundDrawableTintList(ColorStateList.valueOf(ink));
        label.setCompoundDrawablePadding(dp(12));
        label.setContentDescription("Открыть ПК: " + name);
        row.addView(label, new LinearLayout.LayoutParams(0, WRAP_CONTENT, 1));
        ImageButton trash = new ImageButton(activity);
        trash.setImageResource(R.drawable.remove);
        trash.setImageTintList(ColorStateList.valueOf(muted));
        trash.setContentDescription("Удалить с телефона: " + name);
        interactive(trash, muted, remove);
        row.addView(trash, dp(54), dp(54));
        add(row, WRAP_CONTENT, 12);
    }

    Button action(String title, int color, Runnable listener) {
        Button button = button(title, color, listener);
        add(button, WRAP_CONTENT, color == onPrimary ? 22 : 12);
        return button;
    }

    void busy(String message) {
        screen(message, null);
        ProgressBar bar = new ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal);
        bar.setIndeterminate(true);
        bar.setIndeterminateTintList(ColorStateList.valueOf(ink));
        add(bar, dp(12), 22);
    }

    void chat(String name, View chat, Runnable back) {
        root.removeAllViews();
        page = new LinearLayout(activity);
        page.setGravity(Gravity.CENTER_VERTICAL);
        page.setPadding(dp(8), dp(5), dp(12), dp(5));
        root.addView(page, MATCH_PARENT, WRAP_CONTENT);
        Button button = action("Все ПК", ink, back);
        button.setCompoundDrawablesWithIntrinsicBounds(R.drawable.back, 0, 0, 0);
        button.setCompoundDrawableTintList(ColorStateList.valueOf(ink));
        button.setCompoundDrawablePadding(dp(4));
        button.setContentDescription("К списку ПК");
        button.setMinHeight(dp(48));
        button.setLayoutParams(new LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT));
        TextView label = text(name, 16, ink, 0);
        label.setAccessibilityHeading(true);
        label.setTypeface(medium);
        label.setPadding(dp(14), 0, 0, 0);
        label.setMaxLines(2);
        label.setEllipsize(android.text.TextUtils.TruncateAt.END);
        root.addView(chat, MATCH_PARENT, 0);
        chat.setLayoutParams(new LinearLayout.LayoutParams(MATCH_PARENT, 0, 1));
    }
}
