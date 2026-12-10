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
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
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
 * Foreground location reporter. It runs only after explicit owner action and
 * keeps a visible ongoing notification while location sharing is active.
 * Location events are encrypted in a bounded local outbox until the API accepts
 * them; the outbox is retried on connectivity restoration and new fixes.
 */
class DeviceLocationService : Service() {
    private val networkExecutor = Executors.newSingleThreadExecutor()
    private lateinit var locationManager: LocationManager
    private lateinit var credentialStore: DeviceCredentialStore
    private lateinit var eventQueue: LocationEventQueue
    private lateinit var connectivityManager: ConnectivityManager
    private var listener: LocationListener? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null

    override fun onCreate() {
        super.onCreate()
        locationManager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        connectivityManager = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        credentialStore = DeviceCredentialStore(this)
        eventQueue = LocationEventQueue(this)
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

        if (credentialStore.read() == null || !hasLocationPermission()) {
            stopSelf(startId)
            return START_NOT_STICKY
        }

        startForeground(NOTIFICATION_ID, buildNotification())
        registerConnectivityCallback()
        beginUpdates()
        networkExecutor.execute { flushPendingEvents() }
        return START_NOT_STICKY
    }

    private fun beginUpdates() {
        if (!hasLocationPermission()) {
            stopSelf()
            return
        }

        val locationListener = object : LocationListener {
            override fun onLocationChanged(location: Location) {
                queueLocation(location)
            }

            @Deprecated("Deprecated by Android")
            override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit
            override fun onProviderEnabled(provider: String) = Unit
            override fun onProviderDisabled(provider: String) = Unit
        }
        listener = locationListener

        val providers = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER)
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

    private fun queueLocation(location: Location) {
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

        try {
            eventQueue.enqueue(payload)
            networkExecutor.execute { flushPendingEvents() }
        } catch (_: Exception) {
            // Never log or expose coordinates. A failed local persist is not uploaded.
        }
    }

    /**
     * FIFO delivery with stable event IDs. The API treats retries idempotently.
     * Transient/network/auth errors retain the event for a later retry. Invalid
     * payloads are discarded so one malformed record cannot block the queue.
     */
    private fun flushPendingEvents() {
        val credentials = credentialStore.read() ?: return
        while (true) {
            val batch = try {
                eventQueue.peekBatch()
            } catch (_: Exception) {
                return
            }
            if (batch.isEmpty()) return

            for (event in batch) {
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
                        it.write(event.toString().toByteArray(Charsets.UTF_8))
                    }
                    val status = connection.responseCode
                    when {
                        status in 200..299 -> eventQueue.remove(event.optString("eventId"))
                        status == 400 || status == 409 || status == 422 ->
                            eventQueue.remove(event.optString("eventId"))
                        else -> return // Retry later; do not spin on 401/403, 429, or 5xx.
                    }
                } catch (_: Exception) {
                    return
                } finally {
                    connection?.disconnect()
                }
            }
        }
    }

    private fun registerConnectivityCallback() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || networkCallback != null) return
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                networkExecutor.execute { flushPendingEvents() }
            }
        }
        try {
            connectivityManager.registerDefaultNetworkCallback(callback)
            networkCallback = callback
        } catch (_: Exception) {
            // New location fixes still trigger retries if callback registration is unavailable.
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
        networkCallback?.let {
            runCatching { connectivityManager.unregisterNetworkCallback(it) }
        }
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
