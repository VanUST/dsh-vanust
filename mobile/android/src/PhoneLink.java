package dev.dsh.phone;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.security.spec.ECGenParameterSpec;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import javax.net.ssl.*;

/** A device has its own client key, server pin, and WebView origin. No DSH token travels here. */
public final class PhoneLink {
    private static final SecureRandom RNG = new SecureRandom();
    private final String label, host, route, pin, alias;
    private final int port, version;
    private Tailnet network;
    private String ticket;
    private final Set<Socket> sockets = ConcurrentHashMap.newKeySet();
    private ServerSocket listener;
    private volatile long generation;
    private String access;

    private static String hex(byte[] bytes) {
        StringBuilder text = new StringBuilder();
        for (byte b : bytes) text.append(Integer.toHexString((b & 255) + 256).substring(1));
        return text.toString();
    }
    private static String random() {
        byte[] bytes = new byte[32]; RNG.nextBytes(bytes); return hex(bytes);
    }
    private static String field(JSONObject obj, String key) throws Exception {
        String value = obj.getString(key);
        if (!value.matches("[0-9a-f]{64}")) throw new IOException("Неверные данные устройства");
        return value;
    }
    private PhoneLink(String text, boolean fresh) throws Exception {
        if (text == null || text.length() > 1600) throw new IOException("Неверный QR-код");
        JSONObject obj = new JSONObject(text);
        label = obj.getString("name"); host = obj.getString("host"); port = obj.getInt("port");
        route = field(obj,"id"); pin = field(obj,"pin");
        version = obj.getInt("v");
        if (version == 2 && (!Tailnet.address(host) || port < 1024)) throw new IOException("Неверный адрес Tailscale");
        if ((version != 1 && version != 2) || label.isEmpty() || label.length() > 60 || label.matches("(?s).*[\\p{Cc}\\p{Cf}].*")
                || !host.matches("[a-zA-Z0-9][a-zA-Z0-9.-]{0,251}") || port < 1 || port > 65535)
            throw new IOException("Неверный адрес или имя ПК");
        ticket = fresh ? field(obj,"ticket") : null;
        alias = "dsh-" + (fresh ? random() : field(obj,"key"));
    }
    public static PhoneLink parse(String qr) throws Exception { return new PhoneLink(qr,true); }
    public static PhoneLink restore(String saved) throws Exception { return new PhoneLink(saved,false); }
    public String id() { return route; }
    public String name() { return label; }
    boolean privateMode() { return version == 2; }
    void attach(Tailnet network) { this.network = network; }
    public String save() {
        if (ticket != null) throw new IllegalStateException("ПК не подтвердил привязку");
        try {
            return new JSONObject().put("v",version).put("name",label).put("host",host).put("port",port)
                .put("id",route).put("pin",pin).put("key",alias.substring(4)).toString();
        } catch (Exception e) { throw new IllegalStateException(e); }
    }
    private static KeyStore keys() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null); return ks;
    }
    public synchronized String code() throws Exception {
        KeyStore ks = keys();
        if (!ks.containsAlias(alias)) {
            if (ticket == null) throw new IOException("Добавьте ПК заново");
            KeyPairGenerator gen = KeyPairGenerator.getInstance("EC","AndroidKeyStore");
            gen.initialize(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_SIGN)
                .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                // Conscrypt hashes the TLS transcript itself, then asks Keystore to sign that digest.
                .setDigests(KeyProperties.DIGEST_SHA256, KeyProperties.DIGEST_NONE).build());
            gen.generateKeyPair();
        }
        return hex(MessageDigest.getInstance("SHA-256").digest(ks.getCertificate(alias).getEncoded()))
            .substring(0,8).toUpperCase(Locale.ROOT);
    }
    private SSLSocketFactory innerTLS() throws Exception {
        KeyStore ks = keys();
        PrivateKey key = (PrivateKey)ks.getKey(alias,null);
        X509Certificate cert = (X509Certificate)ks.getCertificate(alias);
        if (cert == null || key == null) throw new IOException("Нет ключа телефона");
        X509KeyManager client = new X509KeyManager() {
            public String chooseClientAlias(String[] t,Principal[] p,Socket s) { return alias; }
            public String[] getClientAliases(String t,Principal[] p) { return new String[]{alias}; }
            public X509Certificate[] getCertificateChain(String a) { return new X509Certificate[]{cert}; }
            public PrivateKey getPrivateKey(String a) { return key; }
            public String[] getServerAliases(String t,Principal[] p) { return null; }
            public String chooseServerAlias(String t,Principal[] p,Socket s) { return null; }
        };
        X509TrustManager server = new X509TrustManager() {
            public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
            public void checkClientTrusted(X509Certificate[] c,String a) throws CertificateException { throw new CertificateException(); }
            public void checkServerTrusted(X509Certificate[] chain,String auth) throws CertificateException {
                if (chain == null || chain.length == 0) throw new CertificateException();
                chain[0].checkValidity();
                try {
                    if (!pin.equals(hex(MessageDigest.getInstance("SHA-256").digest(chain[0].getEncoded()))))
                        throw new CertificateException("Изменился ключ ПК");
                } catch (NoSuchAlgorithmException e) { throw new CertificateException(e); }
            }
        };
        SSLContext ctx = SSLContext.getInstance("TLS");
        ctx.init(new KeyManager[]{client}, new TrustManager[]{server}, RNG);
        return ctx.getSocketFactory();
    }
    private synchronized void track(Socket s, long epoch) throws IOException {
        if (epoch != generation) { s.close(); throw new IOException("Соединение закрыто"); }
        sockets.add(s);
    }
    private void drop(Socket s) {
        if (s == null) return;
        sockets.remove(s);
        try { s.close(); } catch (IOException ignored) {}
    }
    private static void send(Socket s,String line) throws IOException {
        s.getOutputStream().write((line+"\n").getBytes(StandardCharsets.US_ASCII)); s.getOutputStream().flush();
    }
    private static String reply(Socket s) throws IOException {
        StringBuilder text = new StringBuilder();
        while (text.length() < 32) {
            int c = s.getInputStream().read();
            if (c == '\n') return text.toString();
            if (c < 32 || c > 126) break;
            text.append((char)c);
        }
        throw new IOException("ПК не отвечает");
    }
    private Socket connect(long epoch) throws Exception {
        Socket raw = privateMode() ? network.socket() : new Socket();
        track(raw,epoch);
        try {
            raw.connect(new InetSocketAddress(host,port),8000); raw.setSoTimeout(12000); raw.setTcpNoDelay(true);
            Socket transport = raw;
            if (!privateMode()) {
                // Plain rendezvous is restricted to the ADB loopback test. Inner TLS is always mandatory.
                if (!host.equals("127.0.0.1")) {
                    SSLSocket outer = (SSLSocket)((SSLSocketFactory)SSLSocketFactory.getDefault()).createSocket(raw,host,port,true);
                    SSLParameters params = outer.getSSLParameters(); params.setEndpointIdentificationAlgorithm("HTTPS");
                    outer.setSSLParameters(params); outer.startHandshake(); transport = outer;
                }
                send(transport,"DSH1 JOIN " + route);
                if (!reply(transport).equals("READY")) throw new IOException("ПК не отвечает");
            }
            SSLSocket tls = (SSLSocket)innerTLS().createSocket(transport,"dsh.invalid",port,true);
            tls.setEnabledProtocols(new String[]{"TLSv1.3"}); tls.setSoTimeout(12000); tls.startHandshake();
            track(tls,epoch); sockets.remove(raw); return tls;
        } catch (Exception e) { drop(raw); throw e; }
    }
    private String request(String command,int timeout) throws Exception {
        Socket s = connect(generation);
        try { s.setSoTimeout(timeout); send(s,command); return reply(s); } finally { drop(s); }
    }
    public void pair() throws Exception {
        if (ticket == null || !request("PAIR "+ticket,95000).equals("PAIRED")) throw new IOException("Привязка отклонена");
        ticket = null;
    }
    public String status() throws Exception {
        String state = request("STATUS",10000);
        if (!Arrays.asList("running","stopped","unmanaged","DENIED").contains(state)) throw new IOException("Непонятный ответ ПК");
        return state;
    }
    public void start() throws Exception {
        if (!request("START",10000).equals("STARTED")) throw new IOException("Запуск недоступен");
    }
    public String cookie() { return "dshphone=" + access + "; Path=/; HttpOnly; SameSite=Strict"; }
    public synchronized String open() throws Exception {
        close();
        final long epoch = generation;
        final String secret = access = random();
        ServerSocket server = new ServerSocket();
        server.setReuseAddress(false);
        server.bind(new InetSocketAddress("127.0.0.1",0),12);
        final int localPort = server.getLocalPort();
        listener = server;
        // A healthy STATUS cannot prove that the first web socket upgraded.
        reconnectAt = android.os.SystemClock.elapsedRealtime() + 60000;
        new Thread(() -> {
            while (epoch == generation) {
                try {
                    Socket local = server.accept();
                    if (sockets.size() >= 32) { local.close(); continue; }
                    track(local,epoch);
                    new Thread(() -> forward(local,epoch,secret,localPort),"dsh-web").start();
                } catch (IOException e) { break; }
            }
        },"dsh-listen").start();
        return "http://127.0.0.1:"+localPort+"/";
    }
    private int webSockets;
    private volatile long reconnectAt;
    private synchronized void webSocketChanged(long epoch, int change) {
        if (epoch != generation) return;
        webSockets += change;
        reconnectAt = webSockets == 0 ? android.os.SystemClock.elapsedRealtime() + 12000 : 0;
    }
    boolean chatStalled() {
        long deadline = reconnectAt;
        return deadline != 0 && android.os.SystemClock.elapsedRealtime() >= deadline;
    }
    private void copy(Socket from, Socket to, long epoch, boolean downstream) {
        boolean upgraded = false;
        try {
            byte[] buf = new byte[16384]; int n;
            InputStream in = from.getInputStream(); OutputStream out = to.getOutputStream();
            // Only observe the gateway's fixed upgrade prefix, never log or replay frames.
            if (downstream) {
                byte[] prefix = "HTTP/1.1 101 ".getBytes(StandardCharsets.US_ASCII);
                in = new BufferedInputStream(in);
                in.mark(prefix.length);
                int matched = 0;
                while (matched < prefix.length && in.read() == prefix[matched]) matched++;
                in.reset();
                upgraded = matched == prefix.length;
                if (upgraded) webSocketChanged(epoch, 1);
            }
            while ((n = in.read(buf)) >= 0) { out.write(buf,0,n); out.flush(); }
        } catch (IOException ignored) {} finally {
            if (upgraded) webSocketChanged(epoch, -1);
            drop(from); drop(to);
        }
    }
    private void forward(Socket local,long epoch,String secret,int localPort) {
        Socket remote = null;
        try {
            local.setSoTimeout(12000);
            // Do not open a remote connection for a speculative browser socket.
            int first = local.getInputStream().read(); if (first < 0) return;
            remote = connect(epoch); send(remote,"OPEN "+localPort+" "+secret);
            if (!reply(remote).equals("OK")) return;
            local.setSoTimeout(0); remote.setSoTimeout(0);
            remote.getOutputStream().write(first);
            Socket peer = remote;
            new Thread(() -> copy(local,peer,epoch,false),"dsh-upload").start();
            copy(remote,local,epoch,true);
        } catch (Exception ignored) {} finally { drop(local); drop(remote); }
    }
    public synchronized void close() {
        generation++;
        webSockets = 0;
        reconnectAt = 0;
        if (listener != null) try { listener.close(); } catch (IOException ignored) {}
        for (Socket s : sockets) drop(s);
        access = null;
    }
}
