package com.androsdev.pianomentoria.app;

import android.content.Context;
import android.media.midi.MidiDevice;
import android.media.midi.MidiDeviceInfo;
import android.media.midi.MidiManager;
import android.media.midi.MidiOutputPort;
import android.media.midi.MidiReceiver;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Plugin Capacitor propio (NativeMidi, M-001.6): expone los teclados MIDI
 * conectados por android.media.midi (USB class-compliant; los dispositivos
 * Bluetooth que el sistema exponga como MidiDevice) a la WebView.
 *
 * El host recibe datos del teclado conectando un MidiReceiver a cada puerto de
 * salida del dispositivo (MidiDevice.openOutputPort -> connect). Los bytes
 * crudos y la marca de tiempo monotónica (ms desde System.nanoTime) viajan por
 * el evento `midiMessage`; el parser de notas (note_on/note_off, canales,
 * velocity 0) vive en JS (parseMidiMessage) para no duplicar reglas.
 *
 * El permiso USB MIDI lo gestiona el servicio MIDI del sistema al abrir el
 * dispositivo; si el usuario lo deniega, onDeviceOpened recibe null y se
 * publica `permission: "denied"` en `devicesChanged`.
 */
@CapacitorPlugin(name = "NativeMidi")
public class NativeMidiPlugin extends Plugin {

    private MidiManager midiManager;
    private Handler mainHandler;
    private final Map<String, OpenedDevice> opened = new LinkedHashMap<>();
    private final Set<String> pending = new HashSet<>();
    private MidiManager.DeviceCallback deviceCallback;
    private boolean started = false;
    private boolean permissionDenied = false;

    @Override
    protected void handleOnDestroy() {
        stopInternal();
        super.handleOnDestroy();
    }

    private boolean ensureManager() {
        if (midiManager != null) return true;
        Context context = getContext();
        if (context == null) return false;
        Object service = context.getSystemService(Context.MIDI_SERVICE);
        if (!(service instanceof MidiManager)) return false;
        midiManager = (MidiManager) service;
        mainHandler = new Handler(Looper.getMainLooper());
        return true;
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (!ensureManager()) {
            JSObject state = new JSObject();
            state.put("supported", false);
            state.put("permission", "unknown");
            state.put("devices", new JSArray());
            call.resolve(state);
            return;
        }
        if (!started) {
            started = true;
            deviceCallback = new MidiManager.DeviceCallback() {
                @Override
                public void onDeviceAdded(MidiDeviceInfo device) {
                    if (device != null && isKeyboardDevice(device)) {
                        openDevice(device);
                    }
                }

                @Override
                public void onDeviceRemoved(MidiDeviceInfo device) {
                    if (device == null) return;
                    String id = deviceId(device);
                    OpenedDevice openedDevice = opened.remove(id);
                    if (openedDevice != null) openedDevice.close();
                    permissionDenied = false;
                    emitDevicesChanged();
                }

                @Override
                public void onDeviceStatusChanged(android.media.midi.MidiDeviceStatus status) {
                    // No se necesita el estado por puerto para el teclado de entrada.
                }
            };
            registerCallback();
            openCurrentDevices();
        }
        call.resolve(currentState());
    }

    @PluginMethod
    public void stop(PluginCall call) {
        stopInternal();
        call.resolve();
    }

    @PluginMethod
    public void list(PluginCall call) {
        call.resolve(currentState());
    }

    @SuppressWarnings("deprecation")
    private void registerCallback() {
        if (midiManager == null || deviceCallback == null) return;
        try {
            midiManager.registerDeviceCallback(deviceCallback, mainHandler);
        } catch (Exception ignored) {
            // Sin callback el plugin sigue pudiendo abrir los dispositivos actuales.
        }
    }

    @SuppressWarnings("deprecation")
    private void openCurrentDevices() {
        if (midiManager == null) return;
        MidiDeviceInfo[] devices;
        try {
            devices = midiManager.getDevices();
        } catch (Exception ignored) {
            return;
        }
        if (devices == null) return;
        for (MidiDeviceInfo info : devices) {
            if (info != null && isKeyboardDevice(info)) {
                openDevice(info);
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void stopInternal() {
        if (started && midiManager != null && deviceCallback != null) {
            try {
                midiManager.unregisterDeviceCallback(deviceCallback);
            } catch (Exception ignored) {
                // El servicio puede haber muerto con la actividad.
            }
        }
        started = false;
        pending.clear();
        closeAll();
    }

    private void closeAll() {
        List<OpenedDevice> all = new ArrayList<>(opened.values());
        opened.clear();
        for (OpenedDevice device : all) {
            device.close();
        }
    }

    private static String deviceId(MidiDeviceInfo info) {
        return String.valueOf(info.getId());
    }

    private static boolean isKeyboardDevice(MidiDeviceInfo info) {
        int type = info.getType();
        // USB class-compliant es el caso real; Bluetooth si el sistema ya lo
        // expone como MidiDevice y Virtual cubre los teclados de otras apps y
        // el dispositivo de prueba de debug.
        boolean isKeyboardType = type == MidiDeviceInfo.TYPE_USB
            || type == MidiDeviceInfo.TYPE_BLUETOOTH
            || type == MidiDeviceInfo.TYPE_VIRTUAL;
        return isKeyboardType && info.getOutputPortCount() > 0;
    }

    private static String deviceName(MidiDeviceInfo info) {
        Bundle properties = null;
        try {
            properties = info.getProperties();
        } catch (Exception ignored) {
            // Algunos servicios MIDI no exponen propiedades.
        }
        if (properties != null) {
            String name = properties.getString(MidiDeviceInfo.PROPERTY_NAME);
            if (name != null && !name.trim().isEmpty()) return name.trim();
            String manufacturer = properties.getString(MidiDeviceInfo.PROPERTY_MANUFACTURER);
            String product = properties.getString(MidiDeviceInfo.PROPERTY_PRODUCT);
            StringBuilder builder = new StringBuilder();
            if (manufacturer != null && !manufacturer.trim().isEmpty()) {
                builder.append(manufacturer.trim());
            }
            if (product != null && !product.trim().isEmpty()) {
                if (builder.length() > 0) builder.append(' ');
                builder.append(product.trim());
            }
            if (builder.length() > 0) return builder.toString();
        }
        return "Teclado MIDI";
    }

    private static String deviceType(MidiDeviceInfo info) {
        int type = info.getType();
        if (type == MidiDeviceInfo.TYPE_USB) return "usb";
        if (type == MidiDeviceInfo.TYPE_BLUETOOTH) return "bluetooth";
        if (type == MidiDeviceInfo.TYPE_VIRTUAL) return "virtual";
        return "unknown";
    }

    private JSObject describeDevice(MidiDeviceInfo info) {
        JSObject device = new JSObject();
        device.put("id", deviceId(info));
        device.put("name", deviceName(info));
        device.put("type", deviceType(info));
        return device;
    }

    private JSObject currentState() {
        JSArray devices = new JSArray();
        for (OpenedDevice device : opened.values()) {
            devices.put(describeDevice(device.info));
        }
        JSObject state = new JSObject();
        state.put("supported", true);
        state.put("permission", permissionDenied && opened.isEmpty() ? "denied" : "granted");
        state.put("devices", devices);
        state.put("nowMs", System.nanoTime() / 1_000_000.0);
        return state;
    }

    private void emitDevicesChanged() {
        notifyListeners("devicesChanged", currentState());
    }

    private void openDevice(final MidiDeviceInfo info) {
        if (midiManager == null) return;
        final String id = deviceId(info);
        if (opened.containsKey(id) || pending.contains(id)) return;
        pending.add(id);
        try {
            midiManager.openDevice(info, device -> {
                pending.remove(id);
                if (device == null) {
                    permissionDenied = true;
                    emitDevicesChanged();
                    return;
                }
                OpenedDevice openedDevice = new OpenedDevice(info, device);
                int outputPorts = info.getOutputPortCount();
                for (int portNumber = 0; portNumber < outputPorts; portNumber++) {
                    MidiOutputPort port = null;
                    try {
                        port = device.openOutputPort(portNumber);
                    } catch (Exception ignored) {
                        port = null;
                    }
                    if (port == null) continue;
                    MidiReceiver receiver = new DeviceReceiver(id);
                    try {
                        port.connect(receiver);
                    } catch (Exception ignored) {
                        try {
                            port.close();
                        } catch (Exception ignoredClose) {
                        }
                        continue;
                    }
                    openedDevice.ports.add(port);
                    openedDevice.receivers.add(receiver);
                }
                if (openedDevice.ports.isEmpty()) {
                    openedDevice.close();
                    emitDevicesChanged();
                    return;
                }
                permissionDenied = false;
                opened.put(id, openedDevice);
                emitDevicesChanged();
            }, mainHandler);
        } catch (Exception error) {
            pending.remove(id);
            permissionDenied = true;
            emitDevicesChanged();
        }
    }

    /** Recibe los bytes crudos de un puerto de salida del teclado y los reenvía a JS. */
    private final class DeviceReceiver extends MidiReceiver {
        private final String deviceId;

        DeviceReceiver(String deviceId) {
            this.deviceId = deviceId;
        }

        @Override
        public void onSend(byte[] msg, int offset, int count, long timestamp) {
            if (msg == null || count <= 0) return;
            int safeOffset = Math.max(0, offset);
            int safeCount = Math.min(count, Math.max(0, msg.length - safeOffset));
            if (safeCount <= 0) return;
            JSArray data = new JSArray();
            for (int i = 0; i < safeCount; i++) {
                data.put(msg[safeOffset + i] & 0xFF);
            }
            JSObject event = new JSObject();
            event.put("deviceId", deviceId);
            event.put("data", data);
            // timestamp de android.media.midi en nanosegundos monotónicos
            // (System.nanoTime); si el dispositivo no lo trae, se usa la llegada.
            long stampMs = timestamp > 0 ? timestamp / 1_000_000L : System.nanoTime() / 1_000_000L;
            event.put("timeStamp", stampMs);
            notifyListeners("midiMessage", event);
        }
    }

    private static final class OpenedDevice {
        final MidiDeviceInfo info;
        final MidiDevice device;
        final List<MidiOutputPort> ports = new ArrayList<>();
        final List<MidiReceiver> receivers = new ArrayList<>();

        OpenedDevice(MidiDeviceInfo info, MidiDevice device) {
            this.info = info;
            this.device = device;
        }

        void close() {
            for (int i = 0; i < ports.size(); i++) {
                MidiOutputPort port = ports.get(i);
                MidiReceiver receiver = i < receivers.size() ? receivers.get(i) : null;
                if (receiver != null) {
                    try {
                        port.disconnect(receiver);
                    } catch (Exception ignored) {
                    }
                }
                try {
                    port.close();
                } catch (Exception ignored) {
                }
            }
            ports.clear();
            receivers.clear();
            try {
                device.close();
            } catch (Exception ignored) {
            }
        }
    }
}
