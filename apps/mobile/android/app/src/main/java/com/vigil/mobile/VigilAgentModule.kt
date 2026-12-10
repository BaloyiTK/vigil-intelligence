package com.vigil.mobile

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class VigilAgentModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {
    override fun getName(): String = "VigilAgent"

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
