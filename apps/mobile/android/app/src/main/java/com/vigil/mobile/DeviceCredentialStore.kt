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

/**
 * Stores the per-device API credential encrypted with an Android Keystore key.
 * Plaintext credentials are returned only to the caller that needs to make
 * the authenticated HTTPS request. Never log this data.
 */
class DeviceCredentialStore(context: Context) {
    data class Credentials(
        val deviceId: String,
        val deviceToken: String,
        val apiBaseUrl: String,
    )

    private val preferences =
        context.applicationContext.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

    fun save(credentials: Credentials) {
        require(credentials.deviceId.isNotBlank())
        require(credentials.deviceToken.length >= 32)
        require(credentials.apiBaseUrl.startsWith("https://")) {
            "VIGIL device API must use HTTPS"
        }

        val plain = listOf(
            credentials.deviceId,
            credentials.deviceToken,
            credentials.apiBaseUrl.trimEnd('/'),
        ).joinToString("\n").toByteArray(Charsets.UTF_8)

        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val encrypted = cipher.doFinal(plain)
        val iv = Base64.encodeToString(cipher.iv, Base64.NO_WRAP)
        val payload = Base64.encodeToString(encrypted, Base64.NO_WRAP)

        check(preferences.edit().putString(KEY_IV, iv).putString(KEY_DATA, payload).commit()) {
            "Unable to persist VIGIL device credentials"
        }
    }

    fun read(): Credentials? {
        val ivValue = preferences.getString(KEY_IV, null) ?: return null
        val dataValue = preferences.getString(KEY_DATA, null) ?: return null
        return try {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(
                Cipher.DECRYPT_MODE,
                getOrCreateKey(),
                GCMParameterSpec(128, Base64.decode(ivValue, Base64.NO_WRAP)),
            )
            val plain = cipher.doFinal(Base64.decode(dataValue, Base64.NO_WRAP))
                .toString(Charsets.UTF_8)
            val fields = plain.split("\n", limit = 3)
            if (fields.size != 3) null else Credentials(fields[0], fields[1], fields[2])
        } catch (_: Exception) {
            null
        }
    }

    fun clear() {
        preferences.edit().remove(KEY_IV).remove(KEY_DATA).apply()
        val keyStore = KeyStore.getInstance(ANDROID_KEY_STORE).apply { load(null) }
        keyStore.deleteEntry(KEY_ALIAS)
    }

    private fun getOrCreateKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEY_STORE).apply { load(null) }
        (keyStore.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }

        val generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            ANDROID_KEY_STORE,
        )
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
        const val PREFERENCES = "vigil_device_credentials"
        const val KEY_ALIAS = "vigil_device_credentials_v1"
        const val KEY_IV = "credential_iv"
        const val KEY_DATA = "credential_ciphertext"
        const val ANDROID_KEY_STORE = "AndroidKeyStore"
        const val TRANSFORMATION = "AES/GCM/NoPadding"
    }
}
