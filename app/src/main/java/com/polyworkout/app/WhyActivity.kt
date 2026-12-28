package com.polyworkout.app

import android.app.Activity
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.widget.TextView

/** Shown when someone asks Health Connect why this app wants to read activities. */
class WhyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(TextView(this).apply {
            text = getString(R.string.why)
            textSize = 19f
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE); setBackgroundColor(Color.rgb(0x0B, 0x5F, 0xC4))
            val p = (28 * resources.displayMetrics.density).toInt(); setPadding(p, p, p, p)
        })
    }
}
