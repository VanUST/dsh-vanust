package dev.dsh.phone;

import android.app.Activity;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import java.io.IOException;
import java.net.Socket;

/** Start only Tailscale's official connect action, never replace another VPN. */
final class Tailnet {
    enum State { READY, OTHER_VPN, WAITING, MISSING }
    private final ConnectivityManager manager;
    private long nextRequest;

    Tailnet(Activity activity) {
        manager = activity.getApplicationContext().getSystemService(ConnectivityManager.class);
    }

    static boolean address(String ip) {
        if (!ip.matches("100[.][0-9]{2,3}[.][0-9]{1,3}[.][0-9]{1,3}")) return false;
        String[] parts = ip.split("[.]");
        for (String part : parts) {
            int n = Integer.parseInt(part);
            if (n > 255 || !part.equals(Integer.toString(n))) return false;
        }
        int n = Integer.parseInt(parts[1]);
        return n >= 64 && n <= 127;
    }

    private boolean vpn(Network n) {
        NetworkCapabilities caps = n == null ? null : manager.getNetworkCapabilities(n);
        return caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN);
    }

    private boolean tailAddress(Network n) {
        LinkProperties properties = manager.getLinkProperties(n);
        if (properties == null) return false;
        for (LinkAddress local : properties.getLinkAddresses())
            if (address(local.getAddress().getHostAddress())) return true;
        return false;
    }

    State ensure(Activity activity) {
        Network current = manager.getActiveNetwork();
        if (vpn(current)) return tailAddress(current) ? State.READY : State.OTHER_VPN;
        if (current != null && android.os.SystemClock.elapsedRealtime() >= nextRequest) {
            nextRequest = android.os.SystemClock.elapsedRealtime() + 60000;
            try {
                activity.startActivity(new Intent("com.tailscale.ipn.CONNECT_VPN")
                    .setPackage("com.tailscale.ipn").addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION));
            } catch (android.content.ActivityNotFoundException | SecurityException e) {
                nextRequest = 0;
                return State.MISSING;
            }
        }
        return State.WAITING;
    }

    // Re-evaluate the network for every WebSocket and HTTP connection, including
    // after a Wi-Fi/cellular handover. The pinned certificate still identifies the PC.
    Socket socket() throws IOException {
        Network current = manager.getActiveNetwork();
        if (!vpn(current) || !tailAddress(current)) throw new IOException("Нет подключения Tailscale");
        return current.getSocketFactory().createSocket();
    }
}
