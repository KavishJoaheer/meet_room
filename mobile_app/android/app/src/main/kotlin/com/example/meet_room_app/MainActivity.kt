package com.example.meet_room_app

import android.content.Intent
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.os.Build
import android.os.Bundle
import androidx.annotation.NonNull
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.nio.charset.Charset

/**
 * When user scans an NFC tag, Android shows "Open with". If they choose
 * "Meeting Room Booking", we receive the intent here and pass the tag ID to Flutter.
 */
class MainActivity : FlutterActivity() {

    companion object {
        private const val CHANNEL = "com.example.meet_room_app/nfc"
    }

    private var pendingNfcTag: String? = null
    private var pendingNfcResult: MethodChannel.Result? = null

    override fun configureFlutterEngine(@NonNull flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, CHANNEL).setMethodCallHandler { call, result ->
            when (call.method) {
                "getPendingNfcTag" -> {
                    val tag = pendingNfcTag
                    pendingNfcTag = null
                    result.success(tag)
                }
                "waitForNfcTag" -> {
                    if (pendingNfcTag != null) {
                        val tag = pendingNfcTag
                        pendingNfcTag = null
                        result.success(tag)
                    } else {
                        pendingNfcResult = result
                    }
                }
                else -> result.notImplemented()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleNfcIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleNfcIntent(intent)
    }

    private fun handleNfcIntent(intent: Intent?) {
        if (intent == null) return
        if (NfcAdapter.ACTION_TAG_DISCOVERED != intent.action &&
            NfcAdapter.ACTION_NDEF_DISCOVERED != intent.action &&
            NfcAdapter.ACTION_TECH_DISCOVERED != intent.action) return

        val tag = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(NfcAdapter.EXTRA_TAG, Tag::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(NfcAdapter.EXTRA_TAG)
        } ?: return

        val tagStr = readNdefTextFromIntent(intent)?.trim()
            ?: readNdefTextFromTag(tag)?.trim()
            ?: return
        // Always store the tag so Flutter can get it via getPendingNfcTag() when
        // the app returns from "Open With" (method channel result may not be delivered while in background).
        pendingNfcTag = tagStr
        pendingNfcResult?.let { result ->
            pendingNfcResult = null
            result.success(tagStr)
            // Do NOT clear pendingNfcTag here - keep it for getPendingNfcTag() when app resumes
        }
    }

    private fun readNdefTextFromIntent(intent: Intent): String? {
        @Suppress("DEPRECATION")
        val raw = intent.getParcelableArrayExtra(NfcAdapter.EXTRA_NDEF_MESSAGES) ?: return null
        if (raw.isEmpty()) return null
        val msg = raw[0] as? NdefMessage ?: return null
        return firstTextFromNdefMessage(msg)
    }

    private fun firstTextFromNdefMessage(msg: NdefMessage): String? {
        for (record in msg.records) {
            if (record.tnf != NdefRecord.TNF_WELL_KNOWN) continue
            if (record.type == null || record.type!!.isEmpty() || record.type!![0] != 0x54.toByte()) continue
            val payload = record.payload ?: continue
            if (payload.size < 2) continue
            val langLen = payload[0].toInt() and 0x3F
            if (payload.size <= 1 + langLen) continue
            val encoding = if ((payload[0].toInt() and 0x80) != 0) Charset.forName("UTF-16") else Charset.forName("UTF-8")
            val text = String(payload, 1 + langLen, payload.size - 1 - langLen, encoding)
            return text.trim().ifBlank { null } ?: continue
        }
        return null
    }

    private fun readNdefTextFromTag(tag: Tag): String? {
        val ndef = android.nfc.tech.Ndef.get(tag) ?: return null
        try {
            ndef.connect()
            val msg: NdefMessage? = ndef.cachedNdefMessage
            ndef.close()
            msg ?: return null
            return firstTextFromNdefMessage(msg)
        } catch (_: Exception) { }
        return null
    }
}
