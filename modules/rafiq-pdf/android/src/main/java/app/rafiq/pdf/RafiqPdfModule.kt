package app.rafiq.pdf

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import kotlin.math.roundToInt

class PdfException(message: String, cause: Throwable? = null) : CodedException("ERR_RAFIQ_PDF", message, cause)

/**
 * Renders pages of a local PDF with the platform's PdfRenderer. One document stays open between calls (reading
 * moves page to page in the same file); PdfRenderer allows one open page at a time, so all access is serialised.
 */
class RafiqPdfModule : Module() {
  private val lock = Any()
  private var openPath: String? = null
  private var descriptor: ParcelFileDescriptor? = null
  private var renderer: PdfRenderer? = null

  private fun toPath(uri: String): String =
    if (uri.startsWith("file:")) Uri.parse(uri).path ?: uri.removePrefix("file://") else uri

  private fun open(uri: String): PdfRenderer {
    val path = toPath(uri)
    val current = renderer
    if (current != null && path == openPath) return current
    closeDocument()
    val file = File(path)
    if (!file.exists()) throw PdfException("File not found: $path")
    val fd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    try {
      val r = PdfRenderer(fd)
      descriptor = fd
      renderer = r
      openPath = path
      return r
    } catch (e: Exception) {
      fd.close()
      throw PdfException("This file is not a readable PDF", e)
    }
  }

  private fun closeDocument() {
    try {
      renderer?.close()
    } catch (_: Exception) {
    }
    try {
      descriptor?.close()
    } catch (_: Exception) {
    }
    renderer = null
    descriptor = null
    openPath = null
  }

  override fun definition() = ModuleDefinition {
    Name("RafiqPdf")

    AsyncFunction("getInfo") { uri: String ->
      synchronized(lock) {
        val r = open(uri)
        if (r.pageCount < 1) throw PdfException("The PDF has no pages")
        val page = r.openPage(0)
        val w = page.width
        val h = page.height
        page.close()
        mapOf("pageCount" to r.pageCount, "width" to w, "height" to h)
      }
    }

    AsyncFunction("renderPage") { uri: String, index: Int, width: Int, outPath: String ->
      synchronized(lock) {
        val r = open(uri)
        if (index < 0 || index >= r.pageCount) throw PdfException("Page $index is outside the document")
        val page = r.openPage(index)
        try {
          val w = width.coerceIn(64, 4096)
          val h = (w.toDouble() * page.height / page.width).roundToInt().coerceAtLeast(1)
          val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
          bitmap.eraseColor(Color.WHITE)
          page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
          val out = File(toPath(outPath))
          out.parentFile?.mkdirs()
          FileOutputStream(out).use { stream -> bitmap.compress(Bitmap.CompressFormat.JPEG, 88, stream) }
          bitmap.recycle()
          mapOf("uri" to Uri.fromFile(out).toString(), "width" to w, "height" to h)
        } finally {
          page.close()
        }
      }
    }

    AsyncFunction("close") { ->
      synchronized(lock) { closeDocument() }
    }

    OnDestroy {
      synchronized(lock) { closeDocument() }
    }
  }
}
