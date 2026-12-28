package com.polyworkout.app

import android.content.Intent
import android.net.Uri
import androidx.activity.ComponentActivity
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.metadata.DataOrigin
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.lifecycle.lifecycleScope
import java.time.Duration
import java.time.Instant
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

private const val STRAVA = "com.strava"
private const val STORE_APP = "com.google.android.apps.healthdata"

/** Reads what Strava has shared with Health Connect. Read only, and nothing here goes online. */
class Runs(private val activity: ComponentActivity, private val answer: (String) -> Unit) {
    private val exercise = HealthPermission.getReadPermission(ExerciseSessionRecord::class)
    private val distance = HealthPermission.getReadPermission(DistanceRecord::class)
    private val history = HealthPermission.PERMISSION_READ_HEALTH_DATA_HISTORY
    private val ask = activity.registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { read(false) }

    private fun fail(why: String) = answer(JSONObject().put("error", why).toString())

    fun read(mayAsk: Boolean) {
        when (HealthConnectClient.getSdkStatus(activity)) {
            HealthConnectClient.SDK_AVAILABLE -> Unit
            else -> {
                if (mayAsk) runCatching { activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$STORE_APP"))) }
                return fail("missing")
            }
        }
        activity.lifecycleScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(activity)
                val granted = client.permissionController.getGrantedPermissions()
                if (exercise !in granted) {
                    if (!mayAsk) return@launch fail("denied")
                    val older = client.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_HISTORY) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE
                    return@launch ask.launch(if (older) setOf(exercise, distance, history) else setOf(exercise, distance))
                }
                // Without the history permission, only the 30 days before access was given can be read.
                val since = Instant.now().minus(Duration.ofDays(if (history in granted) 365 else 30))
                val from = setOf(DataOrigin(STRAVA))
                val list = JSONArray()
                var page: String? = null
                do {
                    val got = client.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class, TimeRangeFilter.after(since), from, pageToken = page))
                    for (r in got.records) {
                        // Added up directly: Health Connect's own totals leave out apps missing from its priority list.
                        val metres = if (distance !in granted) null else
                            client.readRecords(ReadRecordsRequest(DistanceRecord::class, TimeRangeFilter.between(r.startTime, r.endTime), from)).records.sumOf { it.distance.inMeters }
                        list.put(JSONObject().put("id", r.metadata.id).put("start", r.startTime.toEpochMilli()).put("end", r.endTime.toEpochMilli())
                            .put("type", name(r.exerciseType)).put("title", r.title ?: "").put("metres", metres ?: 0.0))
                    }
                    page = got.pageToken
                } while (!page.isNullOrEmpty())
                answer(JSONObject().put("since", since.toEpochMilli()).put("list", list).toString())
            } catch (e: CancellationException) { throw e } catch (e: Exception) { fail("failed") }
        }
    }

    private fun name(type: Int) = when (type) {
        ExerciseSessionRecord.EXERCISE_TYPE_RUNNING, ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL -> "Run"
        ExerciseSessionRecord.EXERCISE_TYPE_WALKING -> "Walk"
        ExerciseSessionRecord.EXERCISE_TYPE_HIKING -> "Hike"
        ExerciseSessionRecord.EXERCISE_TYPE_BIKING, ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY -> "Ride"
        ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL, ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER -> "Swim"
        else -> "Activity"
    }
}
