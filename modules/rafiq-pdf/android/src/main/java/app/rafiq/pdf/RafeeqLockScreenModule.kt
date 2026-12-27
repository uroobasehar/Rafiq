package app.rafiq.pdf

import android.app.WallpaperManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.os.Build
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.util.DisplayMetrics
import android.view.WindowManager
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

class LockScreenException(message: String, cause: Throwable? = null) : CodedException("ERR_RAFEEQ_LOCKSCREEN", message, cause)

/**
 * Puts a verse on the lock screen as its wallpaper: Android lets no app draw on the lock screen itself, but any app
 * may set the lock-screen wallpaper (SET_WALLPAPER, granted at install). The picture is drawn here so it can be
 * renewed from the background task without opening the app. Only the lock screen changes; the home screen keeps its
 * wallpaper, and clearing goes back to it.
 */
class RafeeqLockScreenModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw LockScreenException("No Android context")

  override fun definition() = ModuleDefinition {
    Name("RafeeqLockScreen")

    AsyncFunction("setAyahWallpaper") { arabic: String, translation: String, reference: String, urdu: Boolean, dark: Boolean ->
      try {
        val bitmap = draw(arabic, translation, reference, urdu, dark)
        WallpaperManager.getInstance(context).setBitmap(bitmap, null, true, WallpaperManager.FLAG_LOCK)
        bitmap.recycle()
        true
      } catch (e: Throwable) {
        throw LockScreenException("Could not set the lock-screen picture: ${e.message}", e)
      }
    }

    AsyncFunction("clearAyahWallpaper") {
      try {
        WallpaperManager.getInstance(context).clear(WallpaperManager.FLAG_LOCK)
        true
      } catch (e: Throwable) {
        throw LockScreenException("Could not reset the lock screen: ${e.message}", e)
      }
    }
  }

  private fun font(name: String, fallback: Typeface): Typeface =
    try {
      Typeface.createFromAsset(context.assets, "fonts/$name")
    } catch (e: Throwable) {
      fallback
    }

  private fun screenSize(): Pair<Int, Int> {
    val wm = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val b = wm.maximumWindowMetrics.bounds
      Pair(b.width(), b.height())
    } else {
      val dm = DisplayMetrics()
      @Suppress("DEPRECATION")
      wm.defaultDisplay.getRealMetrics(dm)
      Pair(dm.widthPixels, dm.heightPixels)
    }
  }

  private fun layout(text: String, paint: TextPaint, width: Int, rtl: Boolean, spacing: Float): StaticLayout =
    StaticLayout.Builder.obtain(text, 0, text.length, paint, width)
      .setAlignment(Layout.Alignment.ALIGN_CENTER)
      .setTextDirection(if (rtl) TextDirectionHeuristics.RTL else TextDirectionHeuristics.FIRSTSTRONG_LTR)
      .setLineSpacing(0f, spacing)
      .setIncludePad(true)
      .build()

  private fun draw(arabic: String, translation: String, reference: String, urdu: Boolean, dark: Boolean): Bitmap {
    val (sw, sh) = screenSize()
    // Portrait, at most 1440 wide: the system scales it to the screen.
    val w = min(min(sw, sh), 1440).coerceAtLeast(720)
    val h = (w * max(sw, sh).toFloat() / min(sw, sh)).roundToInt()
    val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)

    val top = if (dark) Color.parseColor("#1A0F33") else Color.parseColor("#4A2A80")
    val bottom = if (dark) Color.parseColor("#0B0614") else Color.parseColor("#22103F")
    canvas.drawPaint(Paint().apply { shader = LinearGradient(0f, 0f, 0f, h.toFloat(), top, bottom, Shader.TileMode.CLAMP) })
    canvas.drawPaint(
      Paint().apply {
        shader = RadialGradient(w / 2f, h * 0.6f, w * 0.75f, Color.argb(70, 242, 199, 106), Color.TRANSPARENT, Shader.TileMode.CLAMP)
      },
    )

    val gold = Color.parseColor("#F2C76A")
    val cream = Color.parseColor("#FFF7E6")
    val lilac = Color.parseColor("#E6DAFA")
    val textWidth = (w * 0.84f).roundToInt()
    // The clock and date sit at the top of most lock screens, shortcuts at the bottom: the verse goes between.
    val areaTop = h * 0.36f
    val areaBottom = h * 0.86f
    val room = areaBottom - areaTop

    val hafs = font("UthmanicHafs.otf", Typeface.SERIF)
    val nastaliq = font("NotoNastaliqUrdu_400Regular.ttf", Typeface.DEFAULT)
    val arPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = hafs; color = cream }
    val trPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = if (urdu) nastaliq else Typeface.create("sans-serif", Typeface.NORMAL); color = lilac }
    val refPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL); color = gold; textSize = w * 0.034f; letterSpacing = 0.04f }

    // Largest sizes at which everything fits the area.
    val ref = layout(reference, refPaint, textWidth, false, 1f)
    fun fit(scale: Float): Pair<StaticLayout, StaticLayout?> {
      arPaint.textSize = w * 0.074f * scale
      trPaint.textSize = w * 0.040f * max(scale, 0.7f)
      val a = layout(arabic, arPaint, textWidth, true, 1.35f)
      val t = if (translation.isNotBlank()) layout(translation, trPaint, textWidth, urdu, if (urdu) 1.25f else 1.2f) else null
      return Pair(a, t)
    }
    var scale = 1f
    var fitted = fit(scale)
    while (scale > 0.45f && fitted.first.height + (fitted.second?.height ?: 0) + ref.height + w * 0.12f > room) {
      scale *= 0.9f
      fitted = fit(scale)
    }
    val ar = fitted.first
    val tr = fitted.second

    val gap = w * 0.04f
    val total = ar.height + gap + (tr?.let { it.height + gap } ?: 0f) + ref.height
    var y = areaTop + max(0f, (room - total) / 2f)
    val x = (w - textWidth) / 2f

    canvas.save(); canvas.translate(x, y); ar.draw(canvas); canvas.restore()
    y += ar.height + gap
    // A short gold rule with a dot between the verse and its translation.
    val rule = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = gold; strokeWidth = w * 0.003f; alpha = 200 }
    canvas.drawLine(w / 2f - w * 0.09f, y - gap / 2f, w / 2f - w * 0.015f, y - gap / 2f, rule)
    canvas.drawLine(w / 2f + w * 0.015f, y - gap / 2f, w / 2f + w * 0.09f, y - gap / 2f, rule)
    canvas.drawCircle(w / 2f, y - gap / 2f, w * 0.006f, rule)
    tr?.let {
      canvas.save(); canvas.translate(x, y); it.draw(canvas); canvas.restore()
      y += it.height + gap
    }
    canvas.save(); canvas.translate(x, y); ref.draw(canvas); canvas.restore()
    return bitmap
  }
}
