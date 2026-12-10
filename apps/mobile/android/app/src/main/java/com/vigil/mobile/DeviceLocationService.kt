package com.vigil.mobile

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.util.UUID
import java.util.concurrent.Executors
import org.json.JSONObject

/**
 * Foreground location reporter. It is started only by an explicit, authorised
 * in-app action after the user has been shown the location-sharing disclosure.
 * The service does not start itself on boot and does not accept external intents.
 */
class DeviceLocationService : Service() {
    private val networkExecutor = Executors.newSingleThreadExecutor()
    private lateinit var locationManager: LocationManager
    private lateinit var credentialStore: DeviceCredentialStore
    private var listener: LocationListener? = null

    override fun onCreate() {
        super.onCreate()
        locationManager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        credentialStore = DeviceCredentialStore(this)
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf(startId)
            return START_NOT_STICKY
        }
        if (intent?.action != ACTION_START) {
            stopSelf(startId)
            return START_NOT_STICKY
        }

        val credentials = credentialStore.read()
        if (credentials == null || !hasLocationPermission()) {
            stopSelf(startId)
            return START_NOT_STICKY
        }

        startForeground(NOTIFICATION_ID, buildNotification())
        beginUpdates()
        return START_NOT_STICKY
    }

    private fun beginUpdates() {
        if (!hasLocationPermission()) {
            stopSelf()
            return
        }

        val locationListener = object : LocationListener {
            override fun onLocationChanged(location: Location) {
                uploadLocation(location)
            }

            @Deprecated("Deprecated by Android")
            override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit
            override fun onProviderEnabled(provider: String) = Unit
            override fun onProviderDisabled(provider: String) = Unit
        }
        listener = locationListener

        val providers = listOf(
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
        )
        var registered = false
        for (provider in providers) {
            try {
                if (locationManager.isProviderEnabled(provider)) {
                    locationManager.requestLocationUpdates(
                        provider,
                        MIN_UPDATE_INTERVAL_MS,
                        MIN_UPDATE_DISTANCE_METERS,
                        locationListener,
                        Looper.getMainLooper(),
                    )
                    registered = true
                }
            } catch (_: SecurityException) {
                // Permissions can be revoked while the service is running.
            } catch (_: IllegalArgumentException) {
                // Provider is unavailable on this device.
            }
        }
        if (!registered) stopSelf()
    }

    private fun uploadLocation(location: Location) {
        val credentials = credentialStore.read() ?: run {
            stopSelf()
            return
        }

        val payload = JSONObject().apply {
            put("eventId", UUID.randomUUID().toString())
            put("latitude", location.latitude)
            put("longitude", location.longitude)
            if (location.hasAccuracy()) put("accuracyMeters", location.accuracy.toDouble())
            if (location.hasAltitude()) put("altitudeMeters", location.altitude)
            if (location.hasSpeed()) put("speedMps", location.speed.toDouble())
            if (location.hasBearing()) put("headingDegrees", location.bearing.toDouble())
            put(
                "source",
                when (location.provider) {
                    LocationManager.GPS_PROVIDER -> "GNSS"
                    LocationManager.NETWORK_PROVIDER -> "NETWORK"
                    else -> "UNKNOWN"
                },
            )
            put("capturedAt", Instant.ofEpochMilli(location.time).toString())
        }

        networkExecutor.execute {
            var connection: HttpURLConnection? = null
            try {
                val endpoint = URL(
                    "${credentials.apiBaseUrl}/api/devices/${credentials.deviceId}/location",
                )
                connection = (endpoint.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10_000
                    readTimeout = 10_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("X-Vigil-Device-Token", credentials.deviceToken)
                }
                connection.outputStream.use {
                    it.write(payload.toString().toByteArray(Charsets.UTF_8))
                }
                // A non-2xx response is deliberately not logged with credentials or coordinates.
                connection.responseCode
            } catch (_: Exception) {
                // Offline retry queue is a separate milestone; never log sensitive location data.
            } finally {
                connection?.disconnect()
            }
        }
    }

    private fun hasLocationPermission(): Boolean {
        val fine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        val coarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED
        return fine || coarse
    }

    private fun buildNotification(): Notification =
        NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("VIGIL location sharing is active")
            .setContentText("This enrolled device is securely reporting its location.")
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build()

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "VIGIL location service",
                NotificationManager.IMPORTANCE_LOW,
            )
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    override fun onDestroy() {
        listener?.let { locationManager.removeUpdates(it) }
        networkExecutor.shutdownNow()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        const val ACTION_START = "com.vigil.mobile.action.START_LOCATION"
        const val ACTION_STOP = "com.vigil.mobile.action.STOP_LOCATION"
        private const val CHANNEL_ID = "vigil_location"
        private const val NOTIFICATION_ID = 7401
        private const val MIN_UPDATE_INTERVAL_MS = 15_000L
        private const val MIN_UPDATE_DISTANCE_METERS = 10f

        fun start(context: Context) {
            val intent = Intent(context, DeviceLocationService::class.java).apply {
                action = ACTION_START
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            context.startService(
                Intent(context, DeviceLocationService::class.java).apply {
                    action = ACTION_STOP
                },
            )
        }
    }
}
