import CoreGraphics
import ExpoModulesCore
import UIKit

internal final class PdfReadException: GenericException<String> {
  override var reason: String {
    "Cannot read the PDF: \(param)"
  }
}

/// Renders pages of a local PDF with Core Graphics. One document stays open between calls; access is serialised.
public class RafiqPdfModule: Module {
  private let lock = NSLock()
  private var openPath: String?
  private var document: CGPDFDocument?

  private func filePath(_ uri: String) -> String {
    if let url = URL(string: uri), url.isFileURL {
      return url.path
    }
    return uri
  }

  private func open(_ uri: String) throws -> CGPDFDocument {
    let path = filePath(uri)
    if path == openPath, let doc = document {
      return doc
    }
    guard let doc = CGPDFDocument(URL(fileURLWithPath: path) as CFURL), doc.numberOfPages > 0 else {
      throw PdfReadException(path)
    }
    document = doc
    openPath = path
    return doc
  }

  public func definition() -> ModuleDefinition {
    Name("RafiqPdf")

    AsyncFunction("getInfo") { (uri: String) throws -> [String: Any] in
      self.lock.lock()
      defer { self.lock.unlock() }
      let doc = try self.open(uri)
      guard let page = doc.page(at: 1) else {
        throw PdfReadException(uri)
      }
      let box = page.getBoxRect(.cropBox)
      return ["pageCount": doc.numberOfPages, "width": Double(box.width), "height": Double(box.height)]
    }

    AsyncFunction("renderPage") { (uri: String, index: Int, width: Int, outPath: String) throws -> [String: Any] in
      self.lock.lock()
      defer { self.lock.unlock() }
      let doc = try self.open(uri)
      guard let page = doc.page(at: index + 1) else {
        throw PdfReadException("page \(index)")
      }
      let box = page.getBoxRect(.cropBox)
      let w = CGFloat(min(max(width, 64), 4096))
      let scale = w / box.width
      let h = max(1, (box.height * scale).rounded())
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      format.opaque = true
      let image = UIGraphicsImageRenderer(size: CGSize(width: w, height: h), format: format).image { ctx in
        UIColor.white.setFill()
        ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
        let c = ctx.cgContext
        c.translateBy(x: 0, y: h)
        c.scaleBy(x: scale, y: -scale)
        c.translateBy(x: -box.origin.x, y: -box.origin.y)
        c.drawPDFPage(page)
      }
      guard let data = image.jpegData(compressionQuality: 0.88) else {
        throw PdfReadException("page \(index)")
      }
      let out = URL(fileURLWithPath: self.filePath(outPath))
      try FileManager.default.createDirectory(at: out.deletingLastPathComponent(), withIntermediateDirectories: true)
      try data.write(to: out)
      return ["uri": out.absoluteString, "width": Int(w), "height": Int(h)]
    }

    AsyncFunction("close") {
      self.lock.lock()
      self.document = nil
      self.openPath = nil
      self.lock.unlock()
    }
  }
}
