package com.androsdev.pianomentoria.app;

import android.media.midi.MidiDeviceService;
import android.media.midi.MidiReceiver;
import android.os.Handler;
import android.os.Looper;

/**
 * Solo debug (M-001.6): dispositivo MIDI virtual que emite un Do central
 * (note_on/note_off alternos) cada 700 ms para verificar el plugin NativeMidi
 * en dispositivo real sin teclado USB. No se incluye en release.
 */
public class DebugVirtualMidiService extends MidiDeviceService {

    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean running = false;
    private int step = 0;

    private final MidiReceiver[] inputPorts = new MidiReceiver[] {
        new MidiReceiver() {
            @Override
            public void onSend(byte[] msg, int offset, int count, long timestamp) {
                // El teclado virtual solo emite; lo que llegue del host se ignora.
            }
        }
    };

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            MidiReceiver[] outputs = getOutputPortReceivers();
            if (outputs != null && outputs.length > 0) {
                try {
                    if (step % 2 == 0) {
                        outputs[0].send(new byte[] { (byte) 0x90, (byte) 60, (byte) 88 }, 0, 3);
                    } else {
                        outputs[0].send(new byte[] { (byte) 0x80, (byte) 60, (byte) 0 }, 0, 3);
                    }
                    step++;
                } catch (Exception ignored) {
                }
            }
            handler.postDelayed(this, 700);
        }
    };

    @Override
    public MidiReceiver[] onGetInputPortReceivers() {
        return inputPorts;
    }

    @Override
    public void onCreate() {
        super.onCreate();
    }

    @Override
    public void onDeviceStatusChanged(android.media.midi.MidiDeviceStatus status) {
        super.onDeviceStatusChanged(status);
        boolean open = status != null && status.getOutputPortOpenCount(0) > 0;
        if (open && !running) {
            running = true;
            step = 0;
            handler.post(tick);
        } else if (!open && running) {
            running = false;
            handler.removeCallbacks(tick);
        }
    }

    @Override
    public void onDestroy() {
        running = false;
        handler.removeCallbacks(tick);
        super.onDestroy();
    }
}
