package com.vigil.mobile

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONArray
import org.json.JSONObject

/**
 * Small bounded encrypted outbox for location events. Coordinates are encrypted
 * at rest with an app-specific Android Keystore AES-GCM key. Oldest records are
 * evicted only when the hard queue limit is reached; expired records are pruned.
 */
class LocationEventQueue(context: Context) {
    private val preferences = context.applicationContext.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

    @Synchronized
    fun enqueue(event: JSONObject) {
        val events = readEvents()
        val eventId = event.optString("eventId")
        if (eventId.isBlank() || events.any { it.optString("eventId") == eventId }) return
        pruneExpired(events)
        events.put(event)
        while (events.length() > MAX_EVENTS) events.remove(0)
        writeEvents(events)
    }

    @Synchronized
    fun peekBatch(limit: Int = BATCH_SIZE): List<JSONObject> {
        val events = readEvents()
        pruneExpired(events)
        writeEvents(events)
        return (0 until minOf(events.length(), limit)).map { events.getJSONObject(it) }
    }

    @Synchronized
    fun remove(eventId: String) {
        val events = readEvents()
        val retained = JSONArray()
        for (index in 0 until events.length()) {
            val item = events.getJSONObject(index)
            if (item.optString("eventId") != eventId) retained.put(item)
        }
        writeEvents(retained)
    }

    @Synchronized
    fun size(): Int = readEvents().length()

    private fun pruneExpired(events: JSONArray) {
        val cutoff = System.currentTimeMillis() - MAX_AGE_MS
        val retained = JSONArray()
        for (index in 0 until events.length()) {
            val item = events.optJSONObject(index) ?: continue
            val capturedAt = item.optString("capturedAt")
            val timestamp = runCatching { java.time.Instant.parse(capturedAt).toEpochMilli() }.getOrNull()
            if (timestamp != null && timestamp >= cutoff) retained.put(item)
        }
        while (events.length() > 0) events.remove(0)
        for (index in 0 until retained.length()) events.put(retained.getJSONObject(index))
    }

    private fun readEvents(): JSONArray {
        val ivText = preferences.getString(KEY_IV, null) ?: return JSONArray()
        val dataText = preferences.getString(KEY_DATA, null) ?: return JSONArray()
        return try {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, Base64.decode(ivText, Base64.NO_WRAP)))
            JSONArray(cipher.doFinal(Base64.decode(dataText, Base64.NO_WRAP)).toString(Charsets.UTF_8))
        } catch (_: Exception) {
            // A corrupt/unreadable outbox must never crash the foreground service.
            JSONArray()
        }
    }

    private fun writeEvents(events: JSONArray) {
        if (events.length() == 0) {
            preferences.edit().remove(KEY_IV).remove(KEY_DATA).commit()
            return
        }
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val ciphertext = cipher.doFinal(events.toString().toByteArray(Charsets.UTF_8))
        val iv = Base64.encodeToString(cipher.iv, Base64.NO_WRAP)
        val data = Base64.encodeToString(ciphertext, Base64.NO_WRAP)
        check(preferences.edit().putString(KEY_IV, iv).putString(KEY_DATA, data).commit()) {
            "Unable to persist VIGIL location outbox"
        }
    }

    private fun getOrCreateKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEY_STORE).apply { load(null) }
        (keyStore.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEY_STORE)
        generator.init(
            KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
            )
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setRandomizedEncryptionRequired(true)
                .build(),
        )
        return generator.generateKey()
    }

    private companion object {
        const val PREFERENCES = "vigil_location_outbox"
        const val KEY_ALIAS = "vigil_location_outbox_v1"
        const val KEY_IV = "events_iv"
        const val KEY_DATA = "events_ciphertext"
        const val ANDROID_KEY_STORE = "AndroidKeyStore"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
        const val MAX_EVENTS = 500
        const val BATCH_SIZE = 25
        const val MAX_AGE_MS = 48L * 60L * 60L * 1000L
    }
}
