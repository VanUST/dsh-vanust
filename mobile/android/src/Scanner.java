package dev.dsh.phone;

import android.app.Activity;
import android.graphics.ImageFormat;
import android.graphics.Matrix;
import android.graphics.SurfaceTexture;
import android.hardware.Camera;
import android.os.Handler;
import android.os.HandlerThread;
import android.view.TextureView;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.PlanarYUVLuminanceSource;
import com.google.zxing.ReaderException;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import java.util.function.Consumer;

// Platform preview frames keep both the image and the QR text inside this process.
@SuppressWarnings("deprecation")
final class Scanner extends TextureView implements TextureView.SurfaceTextureListener {
    private final HandlerThread thread = new HandlerThread("camera");
    private final Handler worker;
    private final Consumer<String> result;
    private final int rotation;
    private volatile boolean closed;
    private Camera camera;
    private int width, height;

    Scanner(Activity activity, Consumer<String> result) {
        super(activity);
        this.result = result;
        rotation = activity.getDisplay().getRotation() * 90;
        thread.start();
        worker = new Handler(thread.getLooper());
        setSurfaceTextureListener(this);
        setContentDescription("Наведите камеру на QR-код на экране ПК");
    }

    @Override public void onSurfaceTextureAvailable(SurfaceTexture surface, int w, int h) {
        worker.post(() -> {
            if (closed) return;
            try {
                Camera.CameraInfo info = new Camera.CameraInfo();
                int index = 0;
                for (; index < Camera.getNumberOfCameras(); index++) {
                    Camera.getCameraInfo(index, info);
                    if (info.facing == Camera.CameraInfo.CAMERA_FACING_BACK) break;
                }
                camera = Camera.open(index);
                Camera.Parameters parameters = camera.getParameters();
                Camera.Size size = parameters.getSupportedPreviewSizes().stream().min(
                        java.util.Comparator.comparingInt(s -> Math.abs(s.width - 1280))).get();
                parameters.setPreviewSize(size.width, size.height);
                parameters.setPreviewFormat(ImageFormat.NV21);
                String focus = Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE;
                if (parameters.getSupportedFocusModes().contains(focus)) parameters.setFocusMode(focus);
                camera.setParameters(parameters);
                int angle = (info.orientation - rotation + 360) % 360;
                camera.setDisplayOrientation(angle);
                post(() -> {
                    width = angle % 180 == 0 ? size.width : size.height;
                    height = angle % 180 == 0 ? size.height : size.width;
                    fit(getWidth(), getHeight());
                });
                camera.setErrorCallback((error, source) -> finish(null));
                camera.setPreviewTexture(surface);
                camera.startPreview();
                camera.setOneShotPreviewCallback(this::decode);
            } catch (Exception e) {
                finish(null);
            }
        });
    }

    private void decode(byte[] bytes, Camera source) {
        if (closed) return;
        try {
            Camera.Size size = source.getParameters().getPreviewSize();
            PlanarYUVLuminanceSource luminance = new PlanarYUVLuminanceSource(bytes,
                    size.width, size.height, 0, 0, size.width, size.height, false);
            BinaryBitmap frame = new BinaryBitmap(new HybridBinarizer(luminance));
            finish(new QRCodeReader().decode(frame).getText());
        } catch (ReaderException notYet) {
            worker.postDelayed(() -> {
                if (closed) return;
                try { source.setOneShotPreviewCallback(this::decode); }
                catch (RuntimeException unavailable) { finish(null); }
            }, 100);
        } catch (RuntimeException e) {
            finish(null);
        }
    }

    private void fit(int w, int h) {
        if (width == 0 || w == 0 || h == 0) return;
        float scale = Math.max(w / (float) width, h / (float) height);
        Matrix transform = new Matrix();
        transform.setScale(width * scale / w, height * scale / h, w / 2f, h / 2f);
        setTransform(transform);
    }

    private void finish(String text) {
        post(() -> { if (!closed) result.accept(text); });
    }

    void close() {
        if (closed) return;
        closed = true;
        worker.post(() -> {
            if (camera != null) camera.release();
            thread.quitSafely();
        });
    }

    @Override public void onSurfaceTextureSizeChanged(SurfaceTexture s, int w, int h) { fit(w, h); }
    @Override public boolean onSurfaceTextureDestroyed(SurfaceTexture s) { close(); return true; }
    @Override public void onSurfaceTextureUpdated(SurfaceTexture s) {}
}
