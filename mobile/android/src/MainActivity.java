package dev.dsh.phone;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.hardware.biometrics.BiometricManager.Authenticators;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.text.InputFilter;
import android.text.InputType;
import android.view.Gravity;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.TextView;
import java.util.concurrent.Callable;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.function.Consumer;
import org.json.JSONObject;
import org.json.JSONTokener;

public final class MainActivity extends Activity {
    private static final Executor STORAGE = Executors.newSingleThreadExecutor();
    private static final Executor NETWORK = Executors.newCachedThreadPool();
    private static final int CAMERA = 76;
    private Ui ui;
    private volatile long generation;
    private long permissionScreen;
    private boolean autoUnlock = true, resumed, unlocked, home;
    private CancellationSignal prompt;
    private Runnable authenticated;
    private Scanner scanner;
    private Chat chat;
    private PhoneLink active;
    private Tailnet tailnet;
    private boolean waitingForNetwork;
    private String selected, resumePc;

    @Override protected void onCreate(Bundle ignored) {
        if ((getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)
                == android.content.res.Configuration.UI_MODE_NIGHT_YES)
            setTheme(android.R.style.Theme_Material_NoActionBar);
        super.onCreate(null);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        ui = new Ui(this);
        tailnet = new Tailnet(this);
    }

    @Override protected void onResume() {
        super.onResume();
        resumed = true;
        continueWhenReady();
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) continueWhenReady();
    }

    private boolean ready() {
        return resumed && hasWindowFocus() && !isFinishing() && !isDestroyed();
    }

    private void continueWhenReady() {
        if (!ready() || prompt != null) return;
        if (authenticated != null) {
            Runnable next = authenticated;
            authenticated = null;
            next.run();
        } else if (autoUnlock) {
            autoUnlock = false;
            unlock();
        }
    }

    @Override protected void onPause() {
        resumed = false;
        super.onPause();
    }

    @Override protected void onStop() {
        // The system prompt takes focus. A full stop invalidates even a pending success.
        lock();
        autoUnlock = true;
        super.onStop();
    }

    @Override protected void onDestroy() {
        reset();
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (unlocked && !home) computers();
        else finish();
    }

    private void reset() {
        generation++;
        selected = null;
        home = false;
        authenticated = null;
        if (prompt != null) { prompt.cancel(); prompt = null; }
        if (scanner != null) { scanner.close(); scanner = null; }
        if (chat != null) { chat.close(); chat = null; }
        if (active != null) { NETWORK.execute(active::close); active = null; }
        getSystemService(InputMethodManager.class).hideSoftInputFromWindow(ui.root.getWindowToken(), 0);
    }

    private void lock() {
        if (unlocked && selected != null) resumePc = selected;
        unlocked = false;
        reset();
        ui.root.removeAllViews();
        ui.page = null;
    }

    private void unlock() {
        confirm("Вход в харнесс", false, () -> {
            unlocked = true;
            String saved = resumePc;
            resumePc = null;
            if (saved != null) {
                try { check(PhoneLink.restore(saved)); return; } catch (Exception ignored) {}
            }
            computers();
        });
    }

    private void confirm(String title, boolean requireConfirmation, Runnable success) {
        if (!ready() || prompt != null || authenticated != null) return;
        long screen = ++generation;
        prompt = new CancellationSignal();
        try {
            new BiometricPrompt.Builder(this).setTitle(title)
                    .setConfirmationRequired(requireConfirmation)
                    .setAllowedAuthenticators(Authenticators.BIOMETRIC_STRONG | Authenticators.DEVICE_CREDENTIAL)
                    .build().authenticate(prompt, getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            if (generation != screen) return;
                            prompt = null;
                            authenticated = success;
                            continueWhenReady();
                        }
                        @Override public void onAuthenticationError(int code, CharSequence message) {
                            if (generation != screen) return;
                            boolean cancelled = code == BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED
                                    || code == BiometricPrompt.BIOMETRIC_ERROR_CANCELED;
                            authFailed(cancelled || message == null ? null : message.toString());
                        }
                    });
        } catch (RuntimeException unavailable) { authFailed(null); }
    }

    private void authFailed(String detail) {
        prompt = null;
        lock();
        ui.screen("Вход в харнесс", detail);
        ui.action("Разблокировать", ui.onPrimary, this::unlock);
    }

    // Workers never change the screen. A late open must also close its new socket.
    private <T> void run(Executor executor, Callable<T> work, Consumer<T> done, String problem) {
        long screen = generation;
        PhoneLink owner = active;
        executor.execute(() -> {
            if (generation != screen) return;
            try {
                T result = work.call();
                runOnUiThread(() -> {
                    if (screen == generation) done.accept(result);
                    else if (owner != null && owner != active) NETWORK.execute(owner::close);
                });
            } catch (Exception e) {
                runOnUiThread(() -> {
                    if (screen == generation) failure(problem);
                    else if (owner != null && owner != active) NETWORK.execute(owner::close);
                });
            }
        });
    }

    private void failure(String detail) {
        reset();
        ui.screen("Что-то пошло не так", detail);
        ui.action("К списку ПК", ui.onPrimary, this::computers);
    }

    private void cancel() { ui.action("К списку ПК", ui.ink, this::computers); }

    private void computers() {
        reset();
        home = true;
        ui.busy("Мои ПК");
        run(STORAGE, () -> new Computers(this).list(), links -> {
            ui.screen("Мои ПК", links.isEmpty() ? "Откройте QR-код на ПК, затем отсканируйте его с телефона."
                    : "Выберите ПК, чтобы открыть чат.");
            for (PhoneLink link : links) {
                ui.computer(link.name(), () -> check(link), () -> forget(link));
            }
            ui.action("Добавить ПК", ui.onPrimary, this::add);
        }, "Не удалось прочитать список ПК на телефоне.");
    }

    private void add() {
        reset();
        ui.screen("Добавить ПК", "Сканируйте QR-код только с экрана своего ПК.");
        ui.action("Сканировать QR-код", ui.onPrimary, () -> {
            if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) scan();
            else {
                permissionScreen = generation;
                requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA);
            }
        });
        ui.action("Вставить текст QR-кода", ui.ink, () -> manual(false));
        cancel();
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request != CAMERA || permissionScreen != generation || !unlocked) return;
        if (results.length == 1 && results[0] == PackageManager.PERMISSION_GRANTED) scan();
        else manual(true);
    }

    private void scan() {
        reset();
        ui.screen("Сканировать QR-код", "Наведите камеру на QR-код на экране ПК.");
        scanner = new Scanner(this, text -> {
            if (text == null) manual(true);
            else parse(text);
        });
        ui.add(scanner, ui.dp(290), 18);
        ui.action("Вставить текст QR-кода", ui.ink, () -> manual(false));
        cancel();
    }

    private void manual(boolean cameraFailed) {
        reset();
        ui.screen("Текст QR-кода", (cameraFailed ? "Камера недоступна. " : "")
                + "Вставьте весь текст от первой до последней фигурной скобки.");
        EditText input = new EditText(this);
        input.setHint("Полный текст QR-кода");
        input.setTextColor(ui.ink);
        input.setHintTextColor(ui.muted);
        input.setSaveEnabled(false);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD
                | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        input.setImeOptions(EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        input.setFilters(new InputFilter[]{new InputFilter.LengthFilter(1601)});
        input.setMinHeight(ui.dp(60));
        ui.add(input, -2, 20);
        ui.action("Продолжить", ui.onPrimary, () -> {
            String text = input.getText().toString();
            input.setText("");
            parse(text);
        });
        cancel();
    }

    private void parse(String qr) {
        reset();
        ui.busy("Проверяем QR-код");
        cancel();
        run(NETWORK, () -> {
            JSONTokener tokens = new JSONTokener(qr);
            if (!(tokens.nextValue() instanceof JSONObject data) || tokens.nextClean() != 0)
                throw new IllegalArgumentException();
            for (String field : new String[]{"v", "name", "host", "port", "id", "pin", "ticket"})
                if (data.isNull(field)) throw new IllegalArgumentException();
            return PhoneLink.parse(qr);
        }, link -> {
            active = link;
            withNetwork(link, true, 0, () -> run(NETWORK, link::code,
                    code -> pair(link, code), "Не удалось создать ключ на телефоне."));
        }, "Телефон не распознал QR-код. Откройте новый код на ПК и попробуйте ещё раз.");
    }

    private void pair(PhoneLink link, String code) {
        ui.screen("Введите код на ПК", link.name());
        TextView pin = ui.text(code, 32, ui.ink, 24);
        pin.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        pin.setGravity(Gravity.CENTER);
        pin.setBackground(ui.shape(ui.surface, 0));
        pin.setPadding(0, ui.dp(24), 0, ui.dp(24));
        pin.setContentDescription(code.replace("", " ").trim());
        ui.text("Ждём подтверждения на ПК. Это может занять до 90 секунд.", 17, ui.muted, 22);
        cancel();
        long screen = generation;
        // Start on the frame after the code has been laid out and drawn.
        pin.postOnAnimation(() -> pin.postOnAnimation(() -> {
            if (screen != generation) return;
            run(NETWORK, () -> { link.pair(); return link; }, paired -> update(paired, false),
                    "ПК не подтвердил подключение. Запросите новый QR-код на ПК.");
        }));
    }

    private void update(PhoneLink link, boolean remove) {
        ui.busy(remove ? "Удаляем ПК" : "Сохраняем ПК");
        run(STORAGE, () -> { new Computers(this).update(link, remove); return true; },
                saved -> computers(), "Не удалось изменить список ПК на телефоне.");
    }

    private void forget(PhoneLink link) {
        reset();
        ui.screen("Удалить ПК?", link.name() + " исчезнет из списка на телефоне. Чтобы подключиться снова, понадобится новый QR-код.");
        ui.action("Удалить с телефона", ui.error, () -> update(link, true));
        ui.action("Отмена", ui.ink, this::computers);
    }

    // One foreground operation owns the retry loop. Leaving it invalidates every
    // scheduled retry. Only status reads are repeated, never START, PAIR or POST.
    private void later(long delay, Runnable next) {
        long screen = generation;
        ui.root.postDelayed(() -> {
            if (screen != generation) return;
            if (!resumed || prompt != null) { later(1000, next); return; }
            next.run();
        }, delay);
    }

    private void withNetwork(PhoneLink link, boolean pairing, int attempt, Runnable connected) {
        if (!link.privateMode()) { connected.run(); return; }
        link.attach(tailnet);
        Tailnet.State state = tailnet.ensure(this);
        if (state == Tailnet.State.READY) { connected.run(); return; }
        if (state == Tailnet.State.MISSING) {
            failure("Установите Tailscale в том же профиле Android и войдите в свою сеть.");
            return;
        }
        if (pairing && attempt >= 25) {
            failure("Проверьте вход в Tailscale на телефоне и запросите новый QR-код.");
            return;
        }
        waitingForNetwork = true;
        if (attempt == 0 || attempt == 5 || attempt == 15) {
            ui.screen(link.name(), state == Tailnet.State.OTHER_VPN
                ? "Сейчас активен другой VPN. Когда он отключится, подключим Tailscale."
                : attempt < 5 ? "Подключаем Tailscale…" : "Ждём сеть. Если Tailscale запрашивает вход, подтвердите его. Подключение продолжится автоматически.");
            cancel();
        }
        later(attempt < 15 ? 1000 : 3000, () -> withNetwork(link, pairing, attempt + 1, connected));
    }

    private void check(PhoneLink link) {
        reset();
        active = link;
        selected = link.save();
        ui.busy(link.name());
        cancel();
        probe(link, 0, "");
    }

    private void probe(PhoneLink link, int attempt, String previous) {
        withNetwork(link, false, 0, () -> run(NETWORK, () -> {
            try { return link.status(); }
            catch (Exception offline) { return "offline"; }
        }, state -> {
            if (state.equals("running")) { open(link); return; }
            if (state.equals("DENIED")) { failure("ПК отозвал доступ. Добавьте его заново."); return; }
            if (waitingForNetwork || !state.equals(previous)) {
                waitingForNetwork = false;
                if (state.equals("stopped")) {
                    ui.screen(link.name(), "Харнесс остановлен. Ждём автоматического запуска.");
                    ui.action("Запустить харнесс", ui.onPrimary,
                            () -> confirm("Запустить харнесс", true, () -> start(link)));
                } else {
                    ui.screen(link.name(), state.equals("unmanaged")
                        ? "ПК на связи. Ждём харнесс. Если он не запустится, проверьте плагин на ПК."
                        : "Ждём подключения к ПК. Проверяем связь автоматически.");
                }
                cancel();
            }
            later(Math.min(15000, 1000L << Math.min(attempt, 4)), () -> probe(link, attempt + 1, state));
        }, "Не удалось проверить состояние ПК."));
    }

    private void start(PhoneLink link) {
        ui.busy("Запускаем харнесс");
        cancel();
        run(NETWORK, () -> {
            try { link.start(); } catch (Exception uncertain) { /* Check state instead of resending. */ }
            return true;
        }, sent -> later(2000, () -> probe(link, 0, "")), "Не удалось проверить запуск.");
    }

    private void monitor(PhoneLink link, int misses) {
        later(misses == 0 ? 20000 : 4000, () -> {
            if (link.privateMode()) tailnet.ensure(this);
            run(NETWORK, () -> {
                try { return link.status(); } catch (Exception offline) { return "offline"; }
            }, state -> {
                if (state.equals("running")) {
                    if (link.chatStalled()) restartConnection(link);
                    else monitor(link, 0);
                    return;
                }
                if (state.equals("DENIED")) { failure("ПК отозвал доступ. Добавьте его заново."); return; }
                if (misses < 2) { monitor(link, misses + 1); return; }
                // Leave short disruptions to the embedded DSH reconnect logic.
                // A prolonged outage needs fresh sockets and a new authenticated GET.
                restartConnection(link);
            }, "Не удалось восстановить связь.");
        });
    }

    private void restartConnection(PhoneLink link) {
        generation++;
        if (chat != null) { chat.close(); chat = null; }
        ui.busy("Восстанавливаем связь");
        cancel();
        run(NETWORK, () -> { link.close(); return true; },
                closed -> later(2000, () -> probe(link, 0, "")), "Не удалось восстановить связь.");
    }

    private void open(PhoneLink link) { open(link, 0); }

    private void open(PhoneLink link, int retries) {
        ui.busy("Открываем чат");
        cancel();
        run(NETWORK, link::open, url -> {
            long screen = generation;
            Runnable error = () -> {
                if (screen != generation) return;
                if (retries >= 3) { restartConnection(link); return; }
                generation++;
                long retryScreen = generation;
                if (chat != null) { chat.close(); chat = null; }
                ui.busy("Восстанавливаем связь");
                cancel();
                ui.root.postDelayed(() -> {
                    if (retryScreen == generation) open(link, retries + 1);
                }, 1000L << retries);
            };
            try {
                chat = new Chat(this, url, link.cookie(), error);
                ui.chat(link.name(), chat.view, this::computers);
                monitor(link, 0);
            } catch (RuntimeException e) { error.run(); }
        }, "Не удалось открыть чат. Проверьте соединение и попробуйте ещё раз.");
    }
}
