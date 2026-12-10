package com.vigil.mobile

import android.app.admin.DeviceAdminReceiver

/**
 * Receives Android Enterprise device-admin lifecycle callbacks.
 *
 * This receiver does not silently enrol a device. Device Owner provisioning
 * must be performed through Android's supported, user-visible provisioning flow.
 */
class VigilDeviceAdminReceiver : DeviceAdminReceiver()
