package com.vigil.mobile

import android.Manifest
import android.content.pm.PackageManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap

class VigilAgentModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
    override fun getName(): String = "VigilAgent"

    @ReactMethod
    fun getApiBaseUrl(promise: Promise) {
        promise.resolve(BuildConfig.VIGIL_API_BASE_URL)
    }

    @ReactMethod
    fun isDeviceOwner(promise: Promise) {
        try {
            promise.resolve(DeviceOwnerLocationController(reactContext).isDeviceOwner())
        } catch (error: Exception) {
            promise.reject("VIGIL_DEVICE_OWNER_CHECK", error)
        }
    }

    @ReactMethod
    fun enableSystemLocation(promise: Promise) {
        try {
            when (DeviceOwnerLocationController(reactContext).enableLocation()) {
                LocationControlResult.Enabled -> promise.resolve("enabled")
                LocationControlResult.NotDeviceOwner -> promise.resolve("not_device_owner")
                LocationControlResult.UnsupportedAndroidVersion -> promise.resolve("unsupported_android")
            }
        } catch (error: SecurityException) {
            promise.reject("VIGIL_DEVICE_POLICY_DENIED", "Android denied the Device Owner location operation.", error)
        } catch (error: Exception) {
            promise.reject("VIGIL_LOCATION_CONTROL", error)
        }
    }

    /**
     * Accepts the one-time enrollment response and immediately encrypts it with
     * Android Keystore. Never return the plaintext token to JavaScript again.
     */
    @ReactMethod
    fun storeEnrolledDevice(credentials: ReadableMap, promise: Promise) {
        try {
            val deviceId = credentials.getString("deviceId") ?: throw IllegalArgumentException("Device ID is required")
            val deviceToken = credentials.getString("deviceToken") ?: throw IllegalArgumentException("Device token is required")
            val apiBaseUrl = credentials.getString("apiBaseUrl") ?: throw IllegalArgumentException("API URL is required")
            DeviceCredentialStore(reactContext).save(
                DeviceCredentialStore.Credentials(deviceId, deviceToken, apiBaseUrl),
            )
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("VIGIL_CREDENTIAL_STORE", "Secure device credential storage failed.", error)
        }
    }

    @ReactMethod
    fun hasEnrolledDevice(promise: Promise) {
        try {
            promise.resolve(DeviceCredentialStore(reactContext).read() != null)
        } catch (error: Exception) {
            promise.reject("VIGIL_CREDENTIAL_STATUS", error)
        }
    }

    @ReactMethod
    fun clearEnrolledDevice(promise: Promise) {
        try {
            DeviceCredentialStore(reactContext).clear()
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("VIGIL_CREDENTIAL_CLEAR", error)
        }
    }

    @ReactMethod
    fun startLocationSharing(promise: Promise) {
        val hasFine = reactContext.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        val hasCoarse = reactContext.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        if (!hasFine && !hasCoarse) {
            promise.reject("VIGIL_LOCATION_PERMISSION", "Location permission has not been granted.")
            return
        }
        if (DeviceCredentialStore(reactContext).read() == null) {
            promise.resolve(false)
            return
        }
        try {
            DeviceLocationService.start(reactContext)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("VIGIL_LOCATION_START", error)
        }
    }

    @ReactMethod
    fun stopLocationSharing(promise: Promise) {
        try {
            DeviceLocationService.stop(reactContext)
            promise.resolve(true)
        } catch (error: Exception) {
            promise.reject("VIGIL_LOCATION_STOP", error)
        }
    }
}
