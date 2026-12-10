package com.vigil.mobile

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.os.Build

sealed interface LocationControlResult {
    data object Enabled : LocationControlResult
    data object UnsupportedAndroidVersion : LocationControlResult
    data object NotDeviceOwner : LocationControlResult
}

/**
 * Enables the Android system Location setting only when this app is the
 * fully managed Device Owner. Ordinary app installs cannot use this API.
 */
class DeviceOwnerLocationController(context: Context) {
    private val appContext = context.applicationContext
    private val policyManager =
        appContext.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    private val adminComponent =
        ComponentName(appContext, VigilDeviceAdminReceiver::class.java)

    fun enableLocation(): LocationControlResult {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            return LocationControlResult.UnsupportedAndroidVersion
        }
        if (!policyManager.isDeviceOwnerApp(appContext.packageName)) {
            return LocationControlResult.NotDeviceOwner
        }

        policyManager.setLocationEnabled(adminComponent, true)
        return LocationControlResult.Enabled
    }

    fun isDeviceOwner(): Boolean =
        policyManager.isDeviceOwnerApp(appContext.packageName)
}
